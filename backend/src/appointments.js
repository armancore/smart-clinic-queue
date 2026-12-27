const express = require('express');
const db = require('./db');
const { requireRole } = require('./auth');

const router = express.Router();

// Only patients can use these routes
router.use(requireRole('patient'));

// Ids come as text, like "15". PostgreSQL gives an error for other text
function isId(value) {
  return typeof value === 'string' && /^\d{1,18}$/.test(value);
}

// The token is the last token of that doctor on that day + 1.
// Cancelled bookings are counted too, so a token is never used twice
function saveBooking(patientId, slotId) {
  return db.query(
    `INSERT INTO appointments (patient_id, doctor_id, slot_id, queue_date, token)
     SELECT $1, slot.doctor_id, slot.id, slot.date,
            (SELECT coalesce(max(token), 0) + 1
             FROM appointments
             WHERE doctor_id = slot.doctor_id AND queue_date = slot.date)
     FROM (
       SELECT id, doctor_id, (starts_at AT TIME ZONE 'Asia/Kathmandu')::date AS date
       FROM slots
       WHERE id = $2 AND starts_at > now()
     ) AS slot
     RETURNING id, token`,
    [patientId, slotId],
  );
}

// ---------- Routes ----------

// My appointments, newest date first
router.get('/', async (req, res) => {
  const result = await db.query(
    `SELECT appointments.id,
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

// Book a slot
router.post('/', async (req, res) => {
  const { slot_id } = req.body || {};

  if (!isId(slot_id)) {
    return res.status(404).json({ error: 'This time is not available' });
  }

  while (true) {
    try {
      const result = await saveBooking(req.user.id, slot_id);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'This time is not available' });
      }
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      if (err.constraint === 'appointments_slot_key') {
        return res.status(409).json({ error: 'This time is already booked' });
      }
      // Another patient got the same token at the same moment, so try again with the next one
      if (err.constraint !== 'appointments_token_key') {
        throw err;
      }
    }
  }
});

// Cancel my booking. The slot becomes free again
router.post('/:id/cancel', async (req, res) => {
  const { id } = req.params;
  let cancelled = 0;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'cancelled'
       FROM slots
       WHERE slots.id = appointments.slot_id
         AND appointments.id = $1
         AND appointments.patient_id = $2
         AND appointments.status = 'booked'
         AND slots.starts_at > now()`,
      [id, req.user.id],
    );
    cancelled = result.rowCount;
  }

  if (cancelled === 0) {
    return res.status(409).json({ error: 'This appointment cannot be cancelled' });
  }
  res.status(204).end();
});

module.exports = router;
