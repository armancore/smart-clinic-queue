const app = require('./app');
const db = require('./db');
const { startJobs } = require('./jobs');
const { io } = require('./live');

const port = process.env.PORT || 3000;

async function start() {
  try {
    // Check that the database is working before starting the server
    await db.query('SELECT 1');
  } catch (err) {
    console.error('Could not connect to the database. Is it running?', err);
    process.exit(1);
  }

  const server = app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });

  // Socket.IO uses the same port as the API
  io.attach(server);

  // If the jobs cannot start, the rest of the app still works
  startJobs().catch((err) => console.error('Could not start background jobs:', err));
}

start();
