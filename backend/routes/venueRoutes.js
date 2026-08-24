const express = require('express');
const router = express.Router();
const {
  getVenues,
  getVenueById,
  createVenue,
  updateVenue,
  deleteVenue,
} = require('../controllers/venueController');
const { protect, authorize } = require('../middleware/auth');

router.route('/')
  .get(getVenues)
  .post(protect, authorize('ADMIN'), createVenue);

router.route('/:id')
  .get(getVenueById)
  .put(protect, authorize('ADMIN'), updateVenue)
  .delete(protect, authorize('ADMIN'), deleteVenue);

module.exports = router;
