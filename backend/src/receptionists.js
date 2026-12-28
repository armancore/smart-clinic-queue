const express = require('express');
const db = require('./db');
const { requireRole, checkUserDetails, hashPassword } = require('./auth');

const router = express.Router();

// Only an admin can add a receptionist
router.post('/', requireRole('admin'), async (req, res) => {
  const body = req.body || {};

  const error = checkUserDetails(body);
  if (error) {
    return res.status(400).json({ error });
  }

  const passwordHash = await hashPassword(body.password);

  try {
    const result = await db.query(
      `INSERT INTO users (role, name, phone, email, password_hash)
       VALUES ('receptionist', $1, $2, $3, $4)
       RETURNING id`,
      [body.name.trim(), body.phone, body.email, passwordHash],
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
