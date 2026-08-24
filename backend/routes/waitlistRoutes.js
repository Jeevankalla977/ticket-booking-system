const express = require('express');
const router = express.Router();
const {
  joinWaitlist,
  getMyWaitlists,
  leaveWaitlist,
} = require('../controllers/waitlistController');
const { protect } = require('../middleware/auth');

router.post('/join', protect, joinWaitlist);
router.get('/my-waitlist', protect, getMyWaitlists);
router.post('/:id/leave', protect, leaveWaitlist);

module.exports = router;
