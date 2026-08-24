const express = require('express');
const router = express.Router();
const {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} = require('../controllers/eventController');
const { protect, authorize } = require('../middleware/auth');

router.route('/')
  .get(getEvents)
  .post(protect, authorize('ORGANISER', 'ADMIN'), createEvent);

router.route('/:id')
  .get(getEventById)
  .put(protect, authorize('ORGANISER', 'ADMIN'), updateEvent)
  .delete(protect, authorize('ORGANISER', 'ADMIN'), deleteEvent);

module.exports = router;
