const express = require('express');
const router = express.Router();
const {
  createBooking,
  getMyBookings,
  getBookingByReference,
  cancelBooking,
} = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');

router.post('/', protect, createBooking);
router.get('/my-bookings', protect, getMyBookings);
router.get('/reference/:reference', protect, getBookingByReference);
router.post('/:id/cancel', protect, cancelBooking);

module.exports = router;
