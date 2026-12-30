const express = require('express');
const db = require('./db');
const { requireRole, isId, checkNameAndPhone } = require('./auth');
const { queueChanged } = require('./live');
const { findDoctor } = require('./slots');

const router = express.Router();

// Only the clinic staff can use the desk
router.use(requireRole('receptionist', 'admin'));

// Today's date in Nepal, used inside the queries
const TODAY = "(now() AT TIME ZONE 'Asia/Kathmandu')::date";

// Saves the patient and the appointment in one query, so we never save only half.
// The token is the last token of that doctor today + 1
function saveWalkIn(doctorId, name, phone) {
  return db.query(
    `WITH new_patient AS (
       INSERT INTO users (role, name, phone) VALUES ('patient', $2, $3)
       RETURNING id
     )
     INSERT INTO appointments (patient_id, doctor_id, queue_date, token, status, checked_in_at)
     SELECT id, $1, ${TODAY},
            (SELECT coalesce(max(token), 0) + 1
             FROM appointments
             WHERE doctor_id = $1 AND queue_date = ${TODAY}),
            'checked_in', now()
     FROM new_patient
     RETURNING id, token`,
    [doctorId, name, phone],
  );
}

// ---------- Routes ----------

// Today's patients of one doctor, in token order
router.get('/doctors/:id', findDoctor, async (req, res) => {
  // LEFT JOIN keeps patients without a slot, like walk-ins
  const result = await db.query(
    `SELECT appointments.id,
            appointments.token,
            users.name AS patient_name,
            users.phone,
            to_char(slots.starts_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS start_time,
            to_char(slots.ends_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS end_time,
            appointments.status
     FROM appointments
     JOIN users ON users.id = appointments.patient_id
     LEFT JOIN slots ON slots.id = appointments.slot_id
     WHERE appointments.doctor_id = $1
       AND appointments.queue_date = ${TODAY}
       AND appointments.status <> 'cancelled'
     ORDER BY appointments.token`,
    [req.params.id],
  );
  res.json(result.rows);
});

// Add a patient who came without a booking. They are already here, so they are checked in
router.post('/doctors/:id/walk-ins', findDoctor, async (req, res) => {
  const body = req.body || {};

  const error = checkNameAndPhone(body);
  if (error) {
    return res.status(400).json({ error });
  }

  while (true) {
    try {
      const result = await saveWalkIn(req.params.id, body.name.trim(), body.phone);
      queueChanged(req.params.id);
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      // Another patient got the same token at the same moment, so try again with the next one
      if (err.constraint !== 'appointments_token_key') {
        throw err;
      }
    }
  }
});

// The patient has arrived at the clinic
router.post('/appointments/:id/check-in', async (req, res) => {
  const { id } = req.params;
  let checkedIn;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'checked_in', checked_in_at = now()
       WHERE id = $1 AND status = 'booked' AND queue_date = ${TODAY}
       RETURNING doctor_id`,
      [id],
    );
    checkedIn = result.rows[0];
  }

  if (!checkedIn) {
    return res.status(409).json({ error: 'This patient cannot be checked in' });
  }
  queueChanged(checkedIn.doctor_id);
  res.status(204).end();
});

// The patient came late. They are here now, so they go back to the queue as checked in.
// If we made them booked again, the no-show job would mark them again
router.post('/appointments/:id/undo-no-show', async (req, res) => {
  const { id } = req.params;
  let undone;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'checked_in', checked_in_at = now()
       WHERE id = $1 AND status = 'no_show' AND queue_date = ${TODAY}
       RETURNING doctor_id`,
      [id],
    );
    undone = result.rows[0];
  }

  if (!undone) {
    return res.status(409).json({ error: 'This no-show cannot be undone' });
  }
  queueChanged(undone.doctor_id);
  res.status(204).end();
});

// The patient was called but is not here, so the next one can be called
router.post('/appointments/:id/did-not-come', async (req, res) => {
  const { id } = req.params;
  let missed;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'no_show'
       WHERE id = $1 AND status = 'called' AND queue_date = ${TODAY}
       RETURNING doctor_id`,
      [id],
    );
    missed = result.rows[0];
  }

  if (!missed) {
    return res.status(409).json({ error: 'This patient is not waiting for the doctor' });
  }
  queueChanged(missed.doctor_id);
  res.status(204).end();
});

// Call the checked-in patient with the lowest token.
// Only one patient can be called at a time, until the doctor starts with them
router.post('/doctors/:id/call-next', findDoctor, async (req, res) => {
  // If two receptionists click together, both find the same patient.
  // The second one sees that the status already changed, so nobody is called twice
  const result = await db.query(
    `UPDATE appointments SET status = 'called', called_at = now()
     FROM users
     WHERE users.id = appointments.patient_id
       AND appointments.status = 'checked_in'
       AND appointments.id = (
         SELECT id FROM appointments
         WHERE doctor_id = $1 AND queue_date = ${TODAY} AND status = 'checked_in'
         ORDER BY token
         LIMIT 1
       )
       AND NOT EXISTS (
         SELECT 1 FROM appointments
         WHERE doctor_id = $1 AND queue_date = ${TODAY} AND status = 'called'
       )
     RETURNING appointments.id, appointments.token, users.name AS patient_name`,
    [req.params.id],
  );

  if (result.rows.length === 0) {
    // Find out why nobody was called
    const called = await db.query(
      `SELECT token FROM appointments
       WHERE doctor_id = $1 AND queue_date = ${TODAY} AND status = 'called'
       ORDER BY token
       LIMIT 1`,
      [req.params.id],
    );
    if (called.rows.length > 0) {
      const { token } = called.rows[0];
      return res.status(409).json({ error: `The doctor has not started with token ${token} yet` });
    }
    return res.status(409).json({ error: 'No checked-in patients are waiting' });
  }
  queueChanged(req.params.id);
  res.json(result.rows[0]);
});

module.exports = router;
