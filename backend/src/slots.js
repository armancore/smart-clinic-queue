const express = require('express');
const db = require('./db');
const { requireRole } = require('./auth');

const router = express.Router();

// ---------- Validation ----------

// Date must look like 2026-12-28 and be a real date (not 2026-02-31)
function isDate(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) {
    return false;
  }
  const date = new Date(value);
  return !isNaN(date) && date.toISOString().startsWith(value);
}

// Today's date in Nepal. The sv-SE format gives 2026-12-28
function getToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kathmandu' });
}

// ---------- Middleware ----------

async function findDoctor(req, res, next) {
  const { id } = req.params;

  // Check for a normal number first, because PostgreSQL gives an error for other text
  if (/^\d{1,18}$/.test(id)) {
    const result = await db.query('SELECT 1 FROM doctors WHERE user_id = $1', [id]);
    if (result.rows.length > 0) {
      return next();
    }
  }

  res.status(404).json({ error: 'Doctor not found' });
}

// ---------- Routes ----------

// Free slots of one doctor, like /api/doctors/5/slots?date=2026-12-28
router.get('/:id/slots', findDoctor, async (req, res) => {
  const { date } = req.query;

  if (!isDate(date)) {
    return res.status(400).json({ error: 'Date must look like 2026-12-28' });
  }

  // Leave out slots that already started or are booked
  const result = await db.query(
    `SELECT id,
            to_char(starts_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS start_time,
            to_char(ends_at AT TIME ZONE 'Asia/Kathmandu', 'HH24:MI') AS end_time
     FROM slots
     WHERE doctor_id = $1
       AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = $2
       AND starts_at > now()
       AND NOT EXISTS (
         SELECT 1 FROM appointments
         WHERE appointments.slot_id = slots.id AND appointments.status <> 'cancelled'
       )
     ORDER BY starts_at`,
    [req.params.id, date],
  );
  res.json(result.rows);
});

// Splits the doctor's working hours on one date into slots
router.post('/:id/slots', requireRole('admin'), findDoctor, async (req, res) => {
  const { date, minutes } = req.body || {};

  if (!isDate(date)) {
    return res.status(400).json({ error: 'Date must look like 2026-12-28' });
  }
  if (date < getToday()) {
    return res.status(400).json({ error: 'Date cannot be in the past' });
  }
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120) {
    return res.status(400).json({ error: 'Minutes must be a whole number from 5 to 120' });
  }

  try {
    // generate_series gives every start time: 09:00, 09:15, 09:30 ...
    // The last slot must end before the doctor stops working
    const result = await db.query(
      `INSERT INTO slots (doctor_id, starts_at, ends_at)
       SELECT user_id,
              start_time AT TIME ZONE 'Asia/Kathmandu',
              (start_time + make_interval(mins => $3)) AT TIME ZONE 'Asia/Kathmandu'
       FROM doctors, generate_series(
         $2::date + work_start,
         $2::date + work_end - make_interval(mins => $3),
         make_interval(mins => $3)
       ) AS start_time
       WHERE user_id = $1`,
      [req.params.id, date, minutes],
    );

    if (result.rowCount === 0) {
      return res.status(400).json({ error: 'Slot is longer than the working hours' });
    }
    res.status(201).json({ created: result.rowCount });
  } catch (err) {
    if (err.constraint === 'slots_no_overlap') {
      return res.status(409).json({ error: 'This doctor already has slots on this date' });
    }
    throw err;
  }
});

module.exports = router;
