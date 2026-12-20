# Backend

Node.js + Express API, tested with Jest and Supertest, linted with ESLint.

## Setup

Requires Node.js LTS (22 or newer).

```
cd backend
npm install
cp .env.example .env
npm run dev
```

Check http://localhost:3000/api/health returns `{"status":"ok"}`.

## Scripts

- `npm run dev` - start with auto-restart on file changes
- `npm start` - start without auto-restart
- `npm test` - run Jest tests
- `npm run lint` - run ESLint

`src/app.js` builds the Express app (tests import it); `src/server.js` starts it.
