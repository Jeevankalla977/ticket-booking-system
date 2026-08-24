require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const {
  setHoldManagerIO,
  startHoldCleanupWorker,
} = require('./services/holdManager');
const { autoSeedIfEmpty } = require('./seed/autoSeed');

// Route imports
const authRoutes = require('./routes/authRoutes');
const venueRoutes = require('./routes/venueRoutes');
const eventRoutes = require('./routes/eventRoutes');
const seatRoutes = require('./routes/seatRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const waitlistRoutes = require('./routes/waitlistRoutes');
const organiserRoutes = require('./routes/organiserRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const server = http.createServer(app);

// Configure Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// Pass IO instance to app and background hold manager
app.set('io', io);
setHoldManagerIO(io);

// Socket.io room management
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('joinEvent', (eventId) => {
    socket.join(`event:${eventId}`);
    console.log(`Socket ${socket.id} joined room event:${eventId}`);
  });

  socket.on('leaveEvent', (eventId) => {
    socket.leave(`event:${eventId}`);
    console.log(`Socket ${socket.id} left room event:${eventId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());

// Base Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    timestamp: new Date().toISOString(),
    service: 'Ticket Booking API',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/seats', seatRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/waitlist', waitlistRoutes);
app.use('/api/organiser', organiserRoutes);
app.use('/api/admin', adminRoutes);

// Centralized error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  await autoSeedIfEmpty();

  // Start background TTL and waitlist expiration manager
  startHoldCleanupWorker(10000);

  server.listen(PORT, () => {
    console.log(`Server listening in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

// Start if run directly
if (require.main === module) {
  startServer();
}

module.exports = { app, server, startServer };
