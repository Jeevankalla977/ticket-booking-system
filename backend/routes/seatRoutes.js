const express = require('express');
const router = express.Router();
const {
  getSeatsForEvent,
  holdSeats,
  releaseSeats,
} = require('../controllers/seatController');
const { protect } = require('../middleware/auth');

router.get('/event/:eventId', getSeatsForEvent);
router.post('/hold', protect, holdSeats);
router.post('/release', protect, releaseSeats);

module.exports = router;
