const express = require('express');
const db = require('./db');
const { requireRole, isId } = require('./auth');
const { queueChanged } = require('./live');

const router = express.Router();

// Only doctors can use these routes. req.user.id is the doctor's id
router.use(requireRole('doctor'));

// Today's date in Nepal, used inside the queries
const TODAY = "(now() AT TIME ZONE 'Asia/Kathmandu')::date";

// My patients for today, in token order
router.get('/patients', async (req, res) => {
  // LEFT JOIN keeps walk-ins, because they have no slot
  const result = await db.query(
    `SELECT appointments.id,
            appointments.token,
            users.name AS patient_name,
            to_char(slots.starts_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS start_time,
            appointments.status
     FROM appointments
     JOIN users ON users.id = appointments.patient_id
     LEFT JOIN slots ON slots.id = appointments.slot_id
     WHERE appointments.doctor_id = $1
       AND appointments.queue_date = ${TODAY}
       AND appointments.status <> 'cancelled'
     ORDER BY appointments.token`,
    [req.user.id],
  );
  res.json(result.rows);
});

// The called patient is now with the doctor
router.post('/appointments/:id/start', async (req, res) => {
  const { id } = req.params;
  let started = false;

  if (isId(id)) {
    // NOT EXISTS: the doctor must finish the current patient first
    const result = await db.query(
      `UPDATE appointments SET status = 'in_consultation', started_at = now()
       WHERE id = $1 AND doctor_id = $2 AND status = 'called' AND queue_date = ${TODAY}
         AND NOT EXISTS (
           SELECT 1 FROM appointments
           WHERE doctor_id = $2 AND status = 'in_consultation' AND queue_date = ${TODAY}
         )`,
      [id, req.user.id],
    );
    started = result.rowCount > 0;
  }

  if (!started) {
    return res.status(409).json({
      error: 'Cannot start. The patient must be called, and your current patient must be finished',
    });
  }
  queueChanged(req.user.id);
  res.status(204).end();
});

// The visit is over
router.post('/appointments/:id/finish', async (req, res) => {
  const { id } = req.params;
  let finished = false;

  if (isId(id)) {
    const result = await db.query(
      `UPDATE appointments SET status = 'completed', finished_at = now()
       WHERE id = $1 AND doctor_id = $2 AND status = 'in_consultation'`,
      [id, req.user.id],
    );
    finished = result.rowCount > 0;
  }

  if (!finished) {
    return res.status(409).json({ error: 'This patient is not in consultation' });
  }
  queueChanged(req.user.id);
  res.status(204).end();
});

module.exports = router;
