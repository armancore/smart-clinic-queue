const express = require('express');
const db = require('./db');
const { requireRole, isText, checkUserDetails, hashPassword } = require('./auth');

const router = express.Router();

// ---------- Validation ----------

// Time must look like 09:00 or 17:30
function isTime(value) {
  return isText(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Returns an error message, or null if everything is fine
function checkDoctorDetails(body) {
  const { speciality, fee_npr, work_start, work_end } = body;

  if (!isText(speciality) || speciality.trim() === '' || speciality.length > 100) {
    return 'Speciality is required (up to 100 characters)';
  }
  if (!Number.isInteger(fee_npr) || fee_npr < 0 || fee_npr > 100000) {
    return 'Fee must be a whole number from 0 to 100000';
  }
  if (!isTime(work_start) || !isTime(work_end)) {
    return 'Working hours must look like 09:00';
  }
  if (work_end <= work_start) {
    return 'End time must be after start time';
  }
  return null;
}

// ---------- Routes ----------

// Anyone can see the doctors, so we do not send their phone or email
router.get('/', async (req, res) => {
  const result = await db.query(
    `SELECT users.id, users.name, doctors.speciality, doctors.fee_npr,
            to_char(doctors.work_start, 'HH24:MI') AS work_start,
            to_char(doctors.work_end, 'HH24:MI') AS work_end
     FROM doctors
     JOIN users ON users.id = doctors.user_id
     ORDER BY users.name`,
  );
  res.json(result.rows);
});

router.post('/', requireRole('admin'), async (req, res) => {
  const body = req.body || {};

  const error = checkUserDetails(body) || checkDoctorDetails(body);
  if (error) {
    return res.status(400).json({ error });
  }

  const passwordHash = await hashPassword(body.password);

  try {
    // One query adds to both tables, so we never save half a doctor
    const result = await db.query(
      `WITH new_user AS (
         INSERT INTO users (role, name, phone, email, password_hash)
         VALUES ('doctor', $1, $2, $3, $4)
         RETURNING id
       )
       INSERT INTO doctors (user_id, speciality, fee_npr, work_start, work_end)
       SELECT id, $5, $6, $7, $8 FROM new_user
       RETURNING user_id AS id`,
      [
        body.name.trim(),
        body.phone,
        body.email,
        passwordHash,
        body.speciality.trim(),
        body.fee_npr,
        body.work_start,
        body.work_end,
      ],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.constraint === 'users_email_key') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    throw err;
  }
});

module.exports = router;
