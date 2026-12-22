const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

const dir = path.join(__dirname, '..', 'migrations');

// Runs each new .sql file once, in name order. Any failure undoes the whole run.
async function migrate() {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
    await client.query('LOCK TABLE schema_migrations');
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((row) => row.name));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql') && !done.has(f)).sort();
    for (const file of files) {
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    }
    await client.query('COMMIT');
    console.log(files.length ? `Applied: ${files.join(', ')}` : 'Database is up to date');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

migrate()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exitCode = 1;
  })
  .finally(() => db.end());
