const express = require('express');
const appointments = require('./appointments');
const auth = require('./auth');
const desk = require('./desk');
const doctorDay = require('./doctor-day');
const doctors = require('./doctors');
const receptionists = require('./receptionists');
const slots = require('./slots');

const app = express();

// Read JSON from the request body
app.use(express.json());

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', auth.router);
app.use('/api/doctors', doctors);
app.use('/api/doctors', slots.router);
app.use('/api/appointments', appointments);
app.use('/api/receptionists', receptionists);
app.use('/api/desk', desk);
app.use('/api/doctor', doctorDay);

// If no route matched
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// All errors come here. Express needs all 4 parameters to know this is the error handler.
app.use((err, req, res, _next) => {
  console.error(err);

  if (err.status) {
    res.status(err.status).json({ error: err.message });
  } else {
    // Do not show the real error to the user
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = app;
