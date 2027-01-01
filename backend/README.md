# Backend

Node.js + Express API, linted with ESLint.

## Setup

Requires Node.js LTS (22.12 or newer) and PostgreSQL 18.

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
- `npm run seed` - add demo accounts, today's time slots and a queue for testing. It only adds data; run it each day for a new queue. The accounts and password are in `src/seed.js`
- `npm run lint` - run ESLint

`src/app.js` builds the Express app; `src/server.js` starts it; `src/live.js` sends the live queue events; `src/jobs.js` runs the background jobs; `src/db.js` is the shared database pool.

Tables are defined in `migrations/`. To change them, add a new numbered `.sql` file; never edit one that is already on `main`.

## Login

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/auth/signup` | `name`, `phone`, `email`, `password` | the new patient, logged in |
| `POST /api/auth/login` | `email`, `password` | the user |
| `POST /api/auth/logout` | none | nothing (204) |
| `GET /api/auth/me` | none | the logged-in user, or 401 |
| `PATCH /api/auth/me` | `name`, `phone` | the user with the new details. The email and role cannot be changed |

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

## Time slots

| Endpoint | Who | Returns |
|---|---|---|
| `GET /api/doctors/:id/slots?date=2026-12-28` | anyone | the free slots: `id`, `start_time`, `end_time` |
| `POST /api/doctors/:id/slots` | admin only | how many slots were made, like `{"created":32}` |

`:id` is the doctor's `id` from `GET /api/doctors`. To create slots, send `{"date":"2026-12-28","minutes":15}`. The doctor's working hours on that date are split into slots of that length (5 to 120 minutes).

All times are Nepal time. Booked slots and slots that already started are not in the list.

## Appointments

Only a logged-in patient can use these.

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/appointments` | `slot_id` | the new appointment's `id` and `token` |
| `GET /api/appointments` | none | my appointments: `id`, `doctor_id`, `doctor_name`, `speciality`, `date`, `start_time`, `end_time`, `token`, `status`, `can_cancel` |
| `GET /api/appointments/:id/slip` | none | the PDF slip with the token, patient, doctor, date and time. 404 for a cancelled appointment |
| `POST /api/appointments/:id/reschedule` | `slot_id` | the new `token` |
| `POST /api/appointments/:id/cancel` | none | nothing (204) |

`slot_id` is the `id` from the free slots list, sent as text like `"15"`. Tokens start at 1 for each doctor each day, in booking order. A booking can be cancelled until the slot starts, and then the slot is free again.

Reschedule moves a booking to another free slot of the same doctor, on any date. It works as long as the booking can be cancelled. The appointment keeps its `id` and gets the next token of the new day. Its old token is saved in `moved_tokens`, so nobody else gets it.

## Live queue

| Endpoint | Who | Returns |
|---|---|---|
| `GET /api/appointments/:id/queue` | the patient who owns the appointment | `doctor_id`, `token`, `status`, `called_token`, `ahead` |

- `called_token` - the token called last for that doctor on that day, or `null` if nobody was called yet
- `ahead` - how many checked-in patients have a lower token. It is 0 once the patient is called
- It works for any date, but it is only useful on the day of the appointment

Any other id gives 404 `Appointment not found`.

After a booking, reschedule, cancel, walk-in, check-in, no-show, undo, did not come, call next, start or finish, the server sends the Socket.IO event `queue_changed` with `{"doctor_id":"5"}` to every logged-in page. It has no patient details, so the page must fetch its data again:

```js
import { io } from 'socket.io-client'

const socket = io({ path: '/api/socket.io' })

socket.on('connect', loadQueue) // also runs after the internet comes back
socket.on('queue_changed', (event) => {
  if (event.doctor_id === queue.doctor_id) {
    loadQueue()
  }
})

// When the page closes
socket.disconnect()
```

The login cookie is sent by itself. Without a login, the `connect_error` event says `Please log in`. Pages from another website are refused.

The frontend needs `npm install socket.io-client`, and `ws: true` in `frontend/vite.config.js`:

```js
proxy: {
  '/api': { target: 'http://localhost:3000', ws: true },
},
```

Do not add `changeOrigin: true`, because the server checks that the page and the API have the same address.

The code is in `src/live.js`. `src/server.js` connects it to the HTTP server.

## Receptionist desk

`POST /api/receptionists` (admin only) adds a receptionist. Send `name`, `phone`, `email` and `password`. It returns the new `id`.

A receptionist or admin can use these:

| Endpoint | Returns |
|---|---|
| `GET /api/desk/doctors/:id` | today's patients of that doctor: `id`, `token`, `patient_name`, `phone`, `start_time`, `end_time`, `status` |
| `POST /api/desk/doctors/:id/walk-ins` | the new appointment's `id` and `token` |
| `POST /api/desk/appointments/:id/check-in` | nothing (204) |
| `POST /api/desk/appointments/:id/undo-no-show` | nothing (204) |
| `POST /api/desk/appointments/:id/did-not-come` | nothing (204) |
| `POST /api/desk/doctors/:id/call-next` | the called patient: `id`, `token`, `patient_name` |

The status goes from `booked` to `checked_in` to `called`. Call next takes the checked-in patient with the lowest token. It gives 409 until the doctor starts with the patient who was called before. If that patient is not there, did not come changes `called` to `no_show`, so the next one can be called. Cancelled bookings are not in the list.

A walk-in is a patient without a booking. Send `name` and `phone`. The patient gets the next token, is already checked in, and has no login. Their `start_time` and `end_time` are `null`.

### No-shows

A booked patient who has not checked in 15 minutes after the slot starts gets the status `no_show`. A background job checks this every minute while the server is running. Walk-ins have no slot, so they are never marked.

If the patient comes late on the same day, undo changes the status to `checked_in` and they keep their token.

The job uses pg-boss, which creates its own `pgboss` schema in the database the first time the server starts. The rule is in `src/no-shows.js` and the schedule is in `src/jobs.js`.

## Doctor's day

Only a logged-in doctor can use these, and only for their own patients.

| Endpoint | Returns |
|---|---|
| `GET /api/doctor/patients` | today's patients: `id`, `token`, `patient_name`, `start_time`, `status` |
| `POST /api/doctor/appointments/:id/start` | nothing (204) |
| `POST /api/doctor/appointments/:id/finish` | nothing (204) |

Start changes the status from `called` to `in_consultation`, and finish changes it to `completed`. A doctor must finish the current patient before starting the next one, or start gives 409. The start and finish times are saved.
