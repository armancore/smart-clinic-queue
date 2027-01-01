const express = require('express');
const db = require('./db');
const { requireRole, isId } = require('./auth');
const { queueChanged } = require('./live');
const { makeSlip } = require('./slip');

const router = express.Router();

// Only patients can use these routes
router.use(requireRole('patient'));

// The token is the last token of that doctor on that day + 1.
// used_tokens has cancelled and moved bookings too, so a token is never used twice
function saveBooking(patientId, slotId) {
  return db.query(
    `INSERT INTO appointments (patient_id, doctor_id, slot_id, queue_date, token)
     SELECT $1, slot.doctor_id, slot.id, slot.date,
            (SELECT coalesce(max(token), 0) + 1
             FROM used_tokens
             WHERE doctor_id = slot.doctor_id AND queue_date = slot.date)
     FROM (
       SELECT id, doctor_id, (starts_at AT TIME ZONE 'Asia/Kathmandu')::date AS date
       FROM slots
       WHERE id = $2 AND starts_at > now()
     ) AS slot
     RETURNING id, token, doctor_id`,
    [patientId, slotId],
  );
}

// Moves a booking to another free slot of the same doctor.
// It gets the next token of the new day, like a new booking.
// The old token is saved in moved_tokens, so nobody else gets it
function moveBooking(patientId, appointmentId, slotId) {
  return db.query(
    `WITH moved AS (
       UPDATE appointments
       SET slot_id = new_slot.id,
           queue_date = new_slot.date,
           token = (SELECT coalesce(max(token), 0) + 1
                    FROM used_tokens
                    WHERE doctor_id = new_slot.doctor_id AND queue_date = new_slot.date)
       FROM slots AS old_slot,
            (SELECT id, doctor_id, (starts_at AT TIME ZONE 'Asia/Kathmandu')::date AS date
             FROM slots
             WHERE id = $3 AND starts_at > now()) AS new_slot
       WHERE appointments.id = $2
         AND appointments.patient_id = $1
         AND appointments.status = 'booked'
         AND old_slot.id = appointments.slot_id
         AND old_slot.starts_at > now()
         AND new_slot.doctor_id = appointments.doctor_id
         AND new_slot.id <> old_slot.id
       -- "old" is the row before the change
       RETURNING appointments.token, appointments.doctor_id,
                 old.token AS old_token, old.queue_date AS old_date
     ), saved AS (
       INSERT INTO moved_tokens (doctor_id, queue_date, token)
       SELECT doctor_id, old_date, old_token FROM moved
     )
     SELECT token, doctor_id FROM moved`,
    [patientId, appointmentId, slotId],
  );
}

// Another patient can get the same token at the same moment, so try again with the next one
async function retryToken(save) {
  while (true) {
    try {
      return await save();
    } catch (err) {
      if (err.constraint !== 'appointments_token_key') {
        throw err;
      }
    }
  }
}

// ---------- Routes ----------

// My appointments, newest date first
router.get('/', async (req, res) => {
  const result = await db.query(
    `SELECT appointments.id,
            appointments.doctor_id,
            users.name AS doctor_name,
            doctors.speciality,
            to_char(appointments.queue_date, 'YYYY-MM-DD') AS date,
            to_char(slots.starts_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS start_time,
            to_char(slots.ends_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS end_time,
            appointments.token,
            appointments.status,
            (appointments.status = 'booked' AND slots.starts_at > now()) AS can_cancel
     FROM appointments
     JOIN slots ON slots.id = appointments.slot_id
     JOIN doctors ON doctors.user_id = appointments.doctor_id
     JOIN users ON users.id = appointments.doctor_id
     WHERE appointments.patient_id = $1
     ORDER BY slots.starts_at DESC, appointments.id DESC`,
    [req.user.id],
  );
  res.json(result.rows);
});

// The live queue for one of my appointments
router.get('/:id/queue', async (req, res) => {
  const { id } = req.params;
  let queue;

  if (isId(id)) {
    // called_token: the last token called for this doctor on that day
    // ahead: patients who checked in and have a lower token than me
    const result = await db.query(
      `SELECT mine.doctor_id,
              mine.token,
              mine.status,
              (SELECT token FROM appointments
               WHERE doctor_id = mine.doctor_id
                 AND queue_date = mine.queue_date
                 AND called_at IS NOT NULL
               ORDER BY called_at DESC
               LIMIT 1) AS called_token,
              (SELECT count(*)::integer FROM appointments
               WHERE doctor_id = mine.doctor_id
                 AND queue_date = mine.queue_date
                 AND status = 'checked_in'
                 AND token < mine.token
                 AND mine.status IN ('booked', 'checked_in')) AS ahead
       FROM appointments AS mine
       WHERE mine.id = $1 AND mine.patient_id = $2`,
      [id, req.user.id],
    );
    queue = result.rows[0];
  }

  // Same answer for a bad id and for another patient's appointment
  if (!queue) {
    return res.status(404).json({ error: 'Appointment not found' });
  }
  res.json(queue);
});

// Download the PDF slip of my appointment. A cancelled appointment has no slip
router.get('/:id/slip', async (req, res) => {
  const { id } = req.params;
  let appointment;

  if (isId(id)) {
    const result = await db.query(
      `SELECT patients.name AS patient_name,
              doctor_users.name AS doctor_name,
              doctors.speciality,
              to_char(appointments.queue_date, 'YYYY-MM-DD') AS date,
              to_char(slots.starts_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS start_time,
              to_char(slots.ends_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS end_time,
              appointments.token
       FROM appointments
       JOIN slots ON slots.id = appointments.slot_id
       JOIN doctors ON doctors.user_id = appointments.doctor_id
       JOIN users AS doctor_users ON doctor_users.id = appointments.doctor_id
       JOIN users AS patients ON patients.id = appointments.patient_id
       WHERE appointments.id = $1
         AND appointments.patient_id = $2
         AND appointments.status <> 'cancelled'`,
      [id, req.user.id],
    );
    appointment = result.rows[0];
  }

  if (!appointment) {
    return res.status(404).json({ error: 'Appointment not found' });
  }

  const fileName = `slip-${appointment.date}-token-${appointment.token}.pdf`;
  res.set('Content-Type', 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${fileName}"`);
  makeSlip(appointment).pipe(res);
});

// Book a slot
router.post('/', async (req, res) => {
  const { slot_id } = req.body || {};

  if (!isId(slot_id)) {
    return res.status(404).json({ error: 'This time is not available' });
  }

  try {
    const result = await retryToken(() => saveBooking(req.user.id, slot_id));

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'This time is not available' });
    }

    const { id, token, doctor_id } = result.rows[0];
    queueChanged(doctor_id);
    res.status(201).json({ id, token });
  } catch (err) {
    if (err.constraint === 'appointments_slot_key') {
      return res.status(409).json({ error: 'This time is already booked' });
    }
    throw err;
  }
});

// Move my booking to another time. The old slot becomes free again
router.post('/:id/reschedule', async (req, res) => {
  const { id } = req.params;
  const { slot_id } = req.body || {};
  let moved;

  try {
    if (isId(id) && isId(slot_id)) {
      const result = await retryToken(() => moveBooking(req.user.id, id, slot_id));
      moved = result.rows[0];
    }
  } catch (err) {
    if (err.constraint === 'appointments_slot_key') {
      return res.status(409).json({ error: 'This time is already booked' });
    }
    throw err;
  }

  if (!moved) {
    return res.status(409).json({ error: 'This appointment cannot be moved to this time' });
  }
  queueChanged(moved.doctor_id);
  res.json({ token: moved.token });
});

// Cancel my booking. The slot becomes free again
router.post('/:id/cancel', async (req, res) => {
  const { id } = req.params;
  let cancelled;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'cancelled'
       FROM slots
       WHERE slots.id = appointments.slot_id
         AND appointments.id = $1
         AND appointments.patient_id = $2
         AND appointments.status = 'booked'
         AND slots.starts_at > now()
       RETURNING appointments.doctor_id`,
      [id, req.user.id],
    );
    cancelled = result.rows[0];
  }

  if (!cancelled) {
    return res.status(409).json({ error: 'This appointment cannot be cancelled' });
  }
  queueChanged(cancelled.doctor_id);
  res.status(204).end();
});

module.exports = router;
