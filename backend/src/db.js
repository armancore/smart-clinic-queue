const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000, // stop trying after 5 seconds
});

// Without this, the server would crash if the database connection is lost
pool.on('error', (err) => {
  console.error('Database connection lost:', err.message);
});

module.exports = pool;
