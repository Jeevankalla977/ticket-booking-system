const express = require('express');
const router = express.Router();
const {
  getOrganiserStats,
  getOrganiserBookings,
} = require('../controllers/organiserController');
const { protect, authorize } = require('../middleware/auth');

router.get('/stats', protect, authorize('ORGANISER', 'ADMIN'), getOrganiserStats);
router.get('/bookings', protect, authorize('ORGANISER', 'ADMIN'), getOrganiserBookings);

module.exports = router;
