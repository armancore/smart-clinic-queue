const { Server } = require('socket.io');
const { findUser } = require('./auth');

const io = new Server({
  path: '/api/socket.io',
  serveClient: false,
  allowRequest: checkOrigin,
});

// Other websites cannot connect. The browser sends the page's address as "origin"
function checkOrigin(req, callback) {
  const { origin, host } = req.headers;
  const allowed = !origin || origin.split('://')[1] === host;
  callback(null, allowed);
}

// Only logged-in users can connect. It uses the same session cookie as the API
io.use(async (socket, next) => {
  try {
    const user = await findUser(socket.request);
    next(user ? undefined : new Error('Please log in'));
  } catch (err) {
    console.error(err);
    next(new Error('Internal server error'));
  }
});

// Tells every open page that this doctor's queue changed.
// It has no patient details. Pages get the new data from the normal API
function queueChanged(doctorId) {
  io.emit('queue_changed', { doctor_id: doctorId });
}

module.exports = { io, queueChanged };
