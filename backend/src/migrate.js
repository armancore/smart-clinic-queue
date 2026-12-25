const fs = require('fs');
const path = require('path');
const db = require('./db');

const folder = path.join(__dirname, '..', 'migrations');

// Runs every new .sql file in the migrations folder, in order
async function runNewFiles(client) {
  // This table remembers which files were already run
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
  // Stop two people from running migrations at the same time
  await client.query('LOCK TABLE schema_migrations');

  const result = await client.query('SELECT name FROM schema_migrations');
  const doneFiles = result.rows.map((row) => row.name);

  const files = fs.readdirSync(folder).sort();
  let count = 0;

  for (const file of files) {
    if (!file.endsWith('.sql') || doneFiles.includes(file)) {
      continue;
    }

    console.log('Running:', file);
    const sql = fs.readFileSync(path.join(folder, file), 'utf8');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    count++;
  }

  return count;
}

async function migrate() {
  let client;

  try {
    client = await db.connect();

    // If one file fails, nothing is saved because COMMIT never runs
    await client.query('BEGIN');
    const count = await runNewFiles(client);
    await client.query('COMMIT');

    if (count === 0) {
      console.log('Database is up to date');
    } else {
      console.log(`Done. Applied ${count} file(s)`);
    }
  } catch (err) {
    console.error('Migration failed, no changes were saved:', err);
    process.exitCode = 1;
  }

  // Closing the connection also cancels a transaction that did not finish
  if (client) {
    client.release(true);
  }
  await db.end();
}

migrate();
