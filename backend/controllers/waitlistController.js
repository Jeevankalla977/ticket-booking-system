const Waitlist = require('../models/Waitlist');
const Seat = require('../models/Seat');
const Event = require('../models/Event');
const { processSeatReassignment } = require('../services/holdManager');

// @desc    Join waitlist for a sold-out seat category
// @route   POST /api/waitlist/join
// @access  Private
const joinWaitlist = async (req, res) => {
  try {
    const { eventId, category } = req.body;
    const userId = req.user._id;

    if (!eventId || !category || !['PREMIUM', 'STANDARD'].includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid eventId and category (PREMIUM or STANDARD)',
      });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Check if seats are actually sold out in this category
    const now = new Date();
    const availableSeatsCount = await Seat.countDocuments({
      eventId: event._id,
      category,
      $or: [{ status: 'AVAILABLE' }, { status: 'HELD', holdExpiresAt: { $lte: now } }],
    });

    if (availableSeatsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `There are still ${availableSeatsCount} ${category} seats available! You can book them directly.`,
      });
    }

    // Check if user already has an active waitlist entry for this event & category
    const existingEntry = await Waitlist.findOne({
      eventId,
      userId,
      category,
      status: { $in: ['WAITING', 'OFFERED'] },
    });

    if (existingEntry) {
      return res.status(400).json({
        success: false,
        message: `You are already on the waitlist for ${category} seats for this event (Position #${existingEntry.position}).`,
      });
    }

    // Calculate FIFO queue position
    const currentQueueCount = await Waitlist.countDocuments({
      eventId,
      category,
      status: 'WAITING',
    });

    const position = currentQueueCount + 1;

    const waitlistEntry = await Waitlist.create({
      eventId,
      userId,
      category,
      position,
      status: 'WAITING',
    });

    res.status(201).json({
      success: true,
      message: `Successfully joined waitlist for ${category} seats. Your queue position is #${position}.`,
      data: waitlistEntry,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get current user's waitlist entries
// @route   GET /api/waitlist/my-waitlist
// @access  Private
const getMyWaitlists = async (req, res) => {
  try {
    const entries = await Waitlist.find({ userId: req.user._id })
      .populate('eventId')
      .populate('offeredSeat')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: entries.length,
      data: entries,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Leave/Cancel waitlist entry
// @route   POST /api/waitlist/:id/leave
// @access  Private
const leaveWaitlist = async (req, res) => {
  try {
    const entry = await Waitlist.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Waitlist entry not found' });
    }

    if (String(entry.userId) !== String(req.user._id) && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this waitlist entry',
      });
    }

    const wasOffered = entry.status === 'OFFERED';
    const offeredSeatId = entry.offeredSeat;
    const eventId = entry.eventId;

    entry.status = 'CANCELLED';
    await entry.save();

    // If an offered seat was abandoned, immediately cascade to next waiting user
    if (wasOffered && offeredSeatId) {
      const seat = await Seat.findById(offeredSeatId);
      if (seat) {
        await processSeatReassignment(eventId, seat);
        const io = req.app.get('io');
        if (io) {
          io.to(`event:${eventId}`).emit('seatsUpdated', {
            eventId,
            action: 'OFFER_CANCELLED',
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'Waitlist entry cancelled successfully',
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  joinWaitlist,
  getMyWaitlists,
  leaveWaitlist,
};
