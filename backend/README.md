# Backend

Node.js + Express API, tested with Jest and Supertest, linted with ESLint.

## Setup

Requires Node.js LTS (22 or newer) and PostgreSQL 18.

Create the database once. In PowerShell, using the `postgres` password chosen when PostgreSQL was installed:

```
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -c "CREATE ROLE clinic LOGIN PASSWORD 'clinic'" -c "CREATE DATABASE clinic OWNER clinic"
```

The `clinic` password is for local development only.

Then install and start the API:

```
cd backend
npm install
cp .env.example .env
npm run migrate
npm run dev
```

Check http://localhost:3000/api/health returns `{"status":"ok"}`.

## Scripts

- `npm run dev` - start with auto-restart on file changes
- `npm start` - start without auto-restart
- `npm run migrate` - create or update the tables; run it after every `git pull`
- `npm test` - run Jest tests (PostgreSQL must be running and migrated)
- `npm run lint` - run ESLint

`src/app.js` builds the Express app (tests import it); `src/server.js` starts it; `src/db.js` is the shared database pool.

Tables are defined in `migrations/`. To change them, add a new numbered `.sql` file; never edit one that is already on `main`.
