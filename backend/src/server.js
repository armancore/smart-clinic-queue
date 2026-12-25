const app = require('./app');
const db = require('./db');

const port = process.env.PORT || 3000;

async function start() {
  try {
    // Check that the database is working before starting the server
    await db.query('SELECT 1');
  } catch (err) {
    console.error('Could not connect to the database. Is it running?', err);
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

start();
