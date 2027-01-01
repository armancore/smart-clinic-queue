const crypto = require('crypto');
const util = require('util');
const express = require('express');
const db = require('./db');

const router = express.Router();
const scrypt = util.promisify(crypto.scrypt);

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read the cookie
  sameSite: 'lax', // other websites cannot send POST requests with it
  secure: process.env.NODE_ENV === 'production', // only HTTPS when deployed
};

// ---------- Passwords ----------

// A new password gets a new random salt
async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 5 });
  return salt + ':' + hash.toString('hex');
}

async function checkPassword(password, savedHash) {
  // The salt is saved in front of the hash, like "salt:hash"
  const salt = savedHash.split(':')[0];
  const newHash = await hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(newHash), Buffer.from(savedHash));
}

// ---------- Sessions ----------

// We save only the hash of the token, so a leaked table cannot be used to log in
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getToken(req) {
  const cookies = (req.headers.cookie || '').split('; ');
  for (const cookie of cookies) {
    if (cookie.startsWith('session=')) {
      return cookie.replace('session=', '');
    }
  }
  return '';
}

async function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SEVEN_DAYS);

  // Remove old sessions so the table does not keep growing
  await db.query('DELETE FROM sessions WHERE expires_at <= now()');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
    hashToken(token),
    userId,
    expiresAt,
  ]);

  res.cookie('session', token, { ...cookieOptions, maxAge: SEVEN_DAYS });
}

// ---------- Middleware ----------

// Finds the logged-in user from the session cookie, or undefined
async function findUser(req) {
  const result = await db.query(
    `SELECT users.id, users.role, users.name, users.phone, users.email
     FROM users
     JOIN sessions ON sessions.user_id = users.id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > now()`,
    [hashToken(getToken(req))],
  );
  return result.rows[0];
}

async function requireLogin(req, res, next) {
  const user = await findUser(req);

  if (!user) {
    return res.status(401).json({ error: 'Please log in' });
  }

  req.user = user;
  next();
}

// Example: router.get('/desk', requireRole('receptionist', 'admin'), handler)
function requireRole(...roles) {
  function checkRole(req, res, next) {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Not allowed' });
    }
    next();
  }

  return [requireLogin, checkRole];
}

// ---------- Validation ----------

// PostgreSQL gives an error if text has a \0 character, so we do not allow it
function isText(value) {
  return typeof value === 'string' && !value.includes('\0');
}

function isEmail(value) {
  return isText(value) && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isPhone(value) {
  return isText(value) && /^9[78]\d{8}$/.test(value);
}

// Ids come as text, like "15". PostgreSQL gives an error for other text
function isId(value) {
  return typeof value === 'string' && /^\d{1,18}$/.test(value);
}

// These checks return an error message, or null if everything is fine

// Walk-in patients have only a name and phone
function checkNameAndPhone({ name, phone }) {
  if (!isText(name) || name.trim() === '' || name.length > 100) {
    return 'Name is required (up to 100 characters)';
  }
  if (!isPhone(phone)) {
    return 'Phone must be a 10-digit mobile number starting with 97 or 98';
  }
  return null;
}

// Used for patients, doctors and receptionists
function checkUserDetails(body) {
  const { email, password } = body;

  const error = checkNameAndPhone(body);
  if (error) {
    return error;
  }
  if (!isEmail(email)) {
    return 'Email is not valid';
  }
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  return null;
}

// ---------- Routes ----------

router.post('/signup', async (req, res) => {
  const body = req.body || {};

  const error = checkUserDetails(body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { name, phone, email, password } = body;
  const passwordHash = await hashPassword(password);

  try {
    // The role is always patient, even if the request sends another role
    const result = await db.query(
      `INSERT INTO users (role, name, phone, email, password_hash)
       VALUES ('patient', $1, $2, $3, $4)
       RETURNING id, role, name, phone, email`,
      [name.trim(), phone, email, passwordHash],
    );
    const user = result.rows[0];

    await createSession(res, user.id);
    res.status(201).json(user);
  } catch (err) {
    if (err.constraint === 'users_email_key') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    throw err;
  }
});

// TODO: limit repeated login attempts before the app goes online
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!isEmail(email) || typeof password !== 'string') {
    return res.status(400).json({ error: 'Enter a valid email and password' });
  }

  const result = await db.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
  const user = result.rows[0];

  // Same message for both cases, so it does not say which one was wrong
  if (!user || !(await checkPassword(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }

  await createSession(res, user.id);

  // Do not send password_hash to the client
  res.json({
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    email: user.email,
  });
});

router.post('/logout', async (req, res) => {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(getToken(req))]);
  res.clearCookie('session', cookieOptions);
  res.status(204).end();
});

router.get('/me', requireLogin, (req, res) => {
  res.json(req.user);
});

// Every user can change their own name and phone, but not their email or role
router.patch('/me', requireLogin, async (req, res) => {
  const body = req.body || {};

  const error = checkNameAndPhone(body);
  if (error) {
    return res.status(400).json({ error });
  }

  const result = await db.query(
    `UPDATE users SET name = $1, phone = $2
     WHERE id = $3
     RETURNING id, role, name, phone, email`,
    [body.name.trim(), body.phone, req.user.id],
  );
  res.json(result.rows[0]);
});

module.exports = {
  router,
  findUser,
  requireLogin,
  requireRole,
  isText,
  isId,
  checkNameAndPhone,
  checkUserDetails,
  hashPassword,
};
