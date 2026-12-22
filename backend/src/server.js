const app = require('./app');
const db = require('./db');

const port = process.env.PORT || 3000;

async function start() {
  await db.query('SELECT 1');
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Could not connect to the database. Is it running?', err);
  process.exit(1);
});
