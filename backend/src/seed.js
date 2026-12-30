const db = require('./db');
const { hashPassword } = require('./auth');

// Adds demo data for testing on your own computer: npm run seed
// It only adds rows, so it is safe to run again. Run it each day to get a queue for that day

const TODAY = "(now() AT TIME ZONE 'Asia/Kathmandu')::date";

// Every demo account has this password
const PASSWORD = 'demo-pass-1';

const users = [
  { role: 'admin', name: 'Demo Admin', phone: '9800000100', email: 'admin@example.com' },
  { role: 'receptionist', name: 'Rita Thapa', phone: '9800000101', email: 'reception@example.com' },
  { role: 'doctor', name: 'Dr. Asha Karki', phone: '9800000102', email: 'asha@example.com' },
  { role: 'doctor', name: 'Dr. Bikash Shrestha', phone: '9800000103', email: 'bikash@example.com' },
  { role: 'patient', name: 'Sita Rai', phone: '9800000111', email: 'patient1@example.com' },
  { role: 'patient', name: 'Ram Gurung', phone: '9800000112', email: 'patient2@example.com' },
  { role: 'patient', name: 'Maya Tamang', phone: '9800000113', email: 'patient3@example.com' },
  { role: 'patient', name: 'Kiran Magar', phone: '9800000114', email: 'patient4@example.com' },
  { role: 'patient', name: 'Nisha Lama', phone: '9800000115', email: 'patient5@example.com' },
];

// They work until 23:00, so there are free times in the evening too
const doctors = [
  { email: 'asha@example.com', speciality: 'General Physician', fee: 500 },
  { email: 'bikash@example.com', speciality: 'Dentist', fee: 800 },
];

// Today's queue for Dr. Asha. Patient 1 has token 1, patient 2 has token 2 ...
const statuses = ['completed', 'called', 'checked_in', 'checked_in', 'booked'];

async function addUsers() {
  const passwordHash = await hashPassword(PASSWORD);

  for (const user of users) {
    await db.query(
      `INSERT INTO users (role, name, phone, email, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING`,
      [user.role, user.name, user.phone, user.email, passwordHash],
    );
  }
}

async function addDoctors() {
  for (const doctor of doctors) {
    await db.query(
      `INSERT INTO doctors (user_id, speciality, fee_npr, work_start, work_end)
       SELECT id, $2, $3, '09:00', '23:00' FROM users WHERE email = $1 AND role = 'doctor'
       ON CONFLICT DO NOTHING`,
      [doctor.email, doctor.speciality, doctor.fee],
    );
  }
}

// 15-minute slots for today
async function addSlots() {
  await db.query(
    `INSERT INTO slots (doctor_id, starts_at, ends_at)
     SELECT users.id,
            start_time AT TIME ZONE 'Asia/Kathmandu',
            (start_time + interval '15 minutes') AT TIME ZONE 'Asia/Kathmandu'
     FROM users, generate_series(
       ${TODAY} + time '09:00', ${TODAY} + time '22:45', interval '15 minutes'
     ) AS start_time
     WHERE users.email = ANY($1) AND users.role = 'doctor'
     ON CONFLICT DO NOTHING`,
    [doctors.map((doctor) => doctor.email)],
  );
}

async function addQueue() {
  const result = await db.query(
    `SELECT id FROM users
     WHERE email = 'asha@example.com' AND role = 'doctor'
       AND NOT EXISTS (
         SELECT 1 FROM appointments WHERE doctor_id = users.id AND queue_date = ${TODAY}
       )`,
  );
  if (result.rows.length === 0) {
    return; // today's queue is already there
  }
  const doctorId = result.rows[0].id;

  for (let i = 0; i < statuses.length; i++) {
    const token = i + 1;
    const status = statuses[i];
    const arrived = status !== 'booked';
    const called = status === 'called' || status === 'completed';
    const completed = status === 'completed';

    // Token 1 gets the 09:00 slot, token 2 gets 09:15 ...
    await db.query(
      `INSERT INTO appointments (patient_id, doctor_id, slot_id, queue_date, token, status,
                                 checked_in_at, called_at, started_at, finished_at)
       SELECT users.id, $1, slots.id, ${TODAY}, $2::integer, $3,
              CASE WHEN $4 THEN now() - interval '40 minutes' END,
              CASE WHEN $5 THEN now() - interval '30 minutes' + $2::integer * interval '1 minute' END,
              CASE WHEN $6 THEN now() - interval '25 minutes' END,
              CASE WHEN $6 THEN now() - interval '15 minutes' END
       FROM users, slots
       WHERE users.email = $7
         AND slots.doctor_id = $1
         AND slots.starts_at =
             (${TODAY} + time '09:00' + ($2::integer - 1) * interval '15 minutes') AT TIME ZONE 'Asia/Kathmandu'`,
      [doctorId, token, status, arrived, called, completed, `patient${token}@example.com`],
    );
  }
}

async function seed() {
  // The password is public, so these accounts must never be on the real website
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo data is only for your own computer');
  }

  await addUsers();
  await addDoctors();
  await addSlots();
  await addQueue();
  console.log('Demo data is ready. The accounts and password are in src/seed.js');
}

seed()
  .catch((err) => {
    console.error('Could not add demo data:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
