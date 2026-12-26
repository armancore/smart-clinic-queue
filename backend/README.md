# Backend

Node.js + Express API, linted with ESLint.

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
- `npm run make-admin someone@example.com` - make a signed-up patient an admin
- `npm run lint` - run ESLint

`src/app.js` builds the Express app; `src/server.js` starts it; `src/db.js` is the shared database pool.

Tables are defined in `migrations/`. To change them, add a new numbered `.sql` file; never edit one that is already on `main`.

## Login

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/auth/signup` | `name`, `phone`, `email`, `password` | the new patient, logged in |
| `POST /api/auth/login` | `email`, `password` | the user |
| `POST /api/auth/logout` | none | nothing (204) |
| `GET /api/auth/me` | none | the logged-in user, or 401 |

Send bodies as JSON. Errors look like `{"error":"Wrong email or password"}`. Login is kept for 7 days in an HTTP-only `session` cookie, which the browser sends by itself; set `NODE_ENV=production` when deployed so the cookie only travels over HTTPS.

To protect a route, use `requireLogin` or `requireRole` from `src/auth.js`; both set `req.user`:

```js
router.get('/desk', requireRole('receptionist', 'admin'), handler);
```

## Doctors

| Endpoint | Who | Returns |
|---|---|---|
| `GET /api/doctors` | anyone | a list of `id`, `name`, `speciality`, `fee_npr`, `work_start`, `work_end` |
| `POST /api/doctors` | admin only | the new doctor's `id` |

To add a doctor, send:

```json
{
  "name": "Dr. Hari Karki",
  "phone": "9800000001",
  "email": "hari@example.com",
  "password": "at-least-8",
  "speciality": "Dentist",
  "fee_npr": 500,
  "work_start": "09:00",
  "work_end": "17:00"
}
```

`fee_npr` is a number, not text. The doctor can then log in with that email and password.

To create the first admin, sign up normally, then run `npm run make-admin` with that email.
