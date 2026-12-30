const { PgBoss } = require('pg-boss');
const { markNoShows } = require('./no-shows');

// Background jobs run by themselves. pg-boss saves them in PostgreSQL, in its own "pgboss" schema
async function startJobs() {
  const boss = new PgBoss({ connectionString: process.env.DATABASE_URL, max: 2 });
  boss.on('error', (err) => console.error('Background job error:', err));

  await boss.start();
  await boss.createQueue('no-shows');
  await boss.work('no-shows', runNoShows);
  await boss.schedule('no-shows', '* * * * *'); // every minute
}

async function runNoShows() {
  try {
    await markNoShows();
  } catch (err) {
    // pg-boss saves the error but does not print it
    console.error('Could not mark no-shows:', err);
    throw err;
  }
}

module.exports = { startJobs };
