const db = require('../src/db');

let client;
let patient;
let doctor;
let otherDoctor;
let slot;

const insert = async (sql, params) => (await client.query(`${sql} RETURNING *`, params)).rows[0];

async function addDoctor(email) {
  const user = await insert(
    "INSERT INTO users (role, name, phone, email, password_hash) VALUES ('doctor', 'Test', '0', $1, 'x')",
    [email],
  );
  await client.query("INSERT INTO doctors VALUES ($1, 'General', 500, '09:00', '17:00')", [user.id]);
  return user.id;
}

const addSlot = (doctorId, start, end) =>
  insert('INSERT INTO slots (doctor_id, starts_at, ends_at) VALUES ($1, $2, $3)', [
    doctorId, `2030-01-01T${start}+05:45`, `2030-01-01T${end}+05:45`,
  ]);

const book = (doctorId, slotId, token) =>
  insert(
    "INSERT INTO appointments (patient_id, doctor_id, slot_id, queue_date, token) VALUES ($1, $2, $3, '2030-01-01', $4)",
    [patient, doctorId, slotId, token],
  );

// Everything runs in a transaction that is rolled back, so no test data is kept.
beforeEach(async () => {
  client = await db.connect();
  await client.query('BEGIN');
  patient = (await insert("INSERT INTO users (role, name, phone) VALUES ('patient', 'Walk-in', '0')")).id;
  doctor = await addDoctor('one@schema.test');
  otherDoctor = await addDoctor('two@schema.test');
  slot = (await addSlot(doctor, '10:00', '10:15')).id;
});

afterEach(async () => {
  await client.query('ROLLBACK');
  client.release();
});

afterAll(() => db.end());

test('a slot cannot be booked twice', async () => {
  await book(doctor, slot, 1);
  await expect(book(doctor, slot, 2)).rejects.toMatchObject({ constraint: 'appointments_slot_key' });
});

test('a cancelled slot can be booked again', async () => {
  const first = await book(doctor, slot, 1);
  await client.query("UPDATE appointments SET status = 'cancelled' WHERE id = $1", [first.id]);
  await expect(book(doctor, slot, 2)).resolves.toMatchObject({ status: 'booked' });
});

test('walk-ins need no slot, but tokens are unique per doctor and day', async () => {
  await book(doctor, null, 1);
  await book(otherDoctor, null, 1);
  await expect(book(doctor, null, 1)).rejects.toMatchObject({ constraint: 'appointments_token_key' });
});

test('a slot cannot be booked under another doctor', async () => {
  await expect(book(otherDoctor, slot, 1)).rejects.toMatchObject({ code: '23503' });
});

test('one doctor cannot have overlapping slots', async () => {
  await addSlot(doctor, '10:15', '10:30');
  await addSlot(otherDoctor, '10:00', '10:15');
  await expect(addSlot(doctor, '10:10', '10:20')).rejects.toMatchObject({ constraint: 'slots_no_overlap' });
});

test('emails are unique whatever the letter case', async () => {
  await expect(addDoctor('ONE@schema.test')).rejects.toMatchObject({ constraint: 'users_email_key' });
});
