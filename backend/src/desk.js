const express = require('express');
const db = require('./db');
const { requireRole, isId } = require('./auth');
const { queueChanged } = require('./live');
const { findDoctor } = require('./slots');

const router = express.Router();

// Only the clinic staff can use the desk
router.use(requireRole('receptionist', 'admin'));

// Today's date in Nepal, used inside the queries
const TODAY = "(now() AT TIME ZONE 'Asia/Kathmandu')::date";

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

// Call the checked-in patient with the lowest token
router.post('/doctors/:id/call-next', findDoctor, async (req, res) => {
  // SKIP LOCKED: if two receptionists click together, they get different patients
  const result = await db.query(
    `UPDATE appointments SET status = 'called', called_at = now()
     FROM users
     WHERE users.id = appointments.patient_id
       AND appointments.id = (
         SELECT id FROM appointments
         WHERE doctor_id = $1 AND queue_date = ${TODAY} AND status = 'checked_in'
         ORDER BY token
         LIMIT 1
         FOR UPDATE SKIP LOCKED
       )
     RETURNING appointments.id, appointments.token, users.name AS patient_name`,
    [req.params.id],
  );

  if (result.rows.length === 0) {
    return res.status(409).json({ error: 'No checked-in patients are waiting' });
  }
  queueChanged(req.params.id);
  res.json(result.rows[0]);
});

module.exports = router;
