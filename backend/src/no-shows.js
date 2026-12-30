const db = require('./db');
const { queueChanged } = require('./live');

// A patient who has not checked in 15 minutes after the slot started is a no-show
async function markNoShows(client = db) {
  const result = await client.query(
    `UPDATE appointments SET status = 'no_show'
     FROM slots
     WHERE slots.id = appointments.slot_id
       AND appointments.status = 'booked'
       AND slots.starts_at <= now() - interval '15 minutes'
     RETURNING appointments.doctor_id`,
  );

  // A Set keeps each doctor once, even if two of their patients did not come
  const doctorIds = new Set(result.rows.map((row) => row.doctor_id));
  for (const doctorId of doctorIds) {
    queueChanged(doctorId);
  }
}

module.exports = { markNoShows };
