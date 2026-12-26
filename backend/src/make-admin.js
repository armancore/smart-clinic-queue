const db = require('./db');

// Makes a signed-up patient an admin: npm run make-admin someone@example.com
async function makeAdmin() {
  const email = process.argv[2];

  if (!email) {
    console.error('Write the email: npm run make-admin someone@example.com');
    process.exitCode = 1;
    return;
  }

  const result = await db.query(
    "UPDATE users SET role = 'admin' WHERE lower(email) = lower($1) AND role = 'patient'",
    [email],
  );

  if (result.rowCount === 0) {
    console.error('No patient account found with this email. Sign up first.');
    process.exitCode = 1;
  } else {
    console.log(email, 'is now an admin');
  }
}

makeAdmin()
  .catch((err) => {
    console.error('Could not make admin:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
