const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});

// Without this listener, a dropped idle connection would crash the server.
pool.on('error', (err) => console.error('Database connection lost:', err.message));

module.exports = pool;
