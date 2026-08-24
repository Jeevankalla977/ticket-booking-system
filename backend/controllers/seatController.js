const Seat = require('../models/Seat');
const Event = require('../models/Event');

// @desc    Get all seats for an event with fresh status
// @route   GET /api/seats/event/:eventId
// @access  Public
const getSeatsForEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const now = new Date();

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const seats = await Seat.find({ eventId }).sort({ row: 1, number: 1 });

    // Format seats and sanitize heldBy for privacy (frontend only needs to know if held by current user)
    const currentUserId = req.user ? String(req.user._id) : null;

    const formattedSeats = seats.map((seat) => {
      let isHeld = seat.status === 'HELD';
      let isExpired = isHeld && seat.holdExpiresAt && new Date(seat.holdExpiresAt) <= now;

      let effectiveStatus = seat.status;
      if (isExpired) {
        effectiveStatus = 'AVAILABLE';
      }

      return {
        _id: seat._id,
        row: seat.row,
        number: seat.number,
        category: seat.category,
        status: effectiveStatus,
        isHeldByMe: currentUserId && String(seat.heldBy) === currentUserId && !isExpired,
        holdExpiresAt: isHeld && !isExpired ? seat.holdExpiresAt : null,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        eventId: event._id,
        eventTitle: event.title,
        premiumPrice: event.premiumPrice,
        standardPrice: event.standardPrice,
        seats: formattedSeats,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Atomically hold selected seats with TTL
// @route   POST /api/seats/hold
// @access  Private
const holdSeats = async (req, res) => {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user._id;

    if (!eventId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide eventId and an array of seatIds to hold',
      });
    }

    const ttlMinutes = Number(process.env.SEAT_HOLD_TTL_MINUTES) || 10;
    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    const successfullyHeldSeats = [];
    let conflictOccurred = false;
    let conflictSeat = null;

    // Atomically attempt to acquire each seat
    for (const seatId of seatIds) {
      const heldSeat = await Seat.findOneAndUpdate(
        {
          _id: seatId,
          eventId: eventId,
          $or: [
            { status: 'AVAILABLE' },
            // If already held by this user, refresh their hold
            { status: 'HELD', heldBy: userId },
            // If previous hold expired, treat as available to acquire
            { status: 'HELD', holdExpiresAt: { $lte: now } },
          ],
        },
        {
          $set: {
            status: 'HELD',
            heldBy: userId,
            holdExpiresAt: holdExpiresAt,
          },
        },
        { new: true }
      );

      if (!heldSeat) {
        conflictOccurred = true;
        conflictSeat = seatId;
        break;
      } else {
        successfullyHeldSeats.push(heldSeat);
      }
    }

    // If any seat failed, rollback all seats acquired in this request batch
    if (conflictOccurred) {
      if (successfullyHeldSeats.length > 0) {
        const heldIds = successfullyHeldSeats.map((s) => s._id);
        await Seat.updateMany(
          { _id: { $in: heldIds }, heldBy: userId },
          {
            $set: {
              status: 'AVAILABLE',
              heldBy: null,
              holdExpiresAt: null,
            },
          }
        );
      }

      return res.status(409).json({
        success: false,
        message: 'One or more selected seats are no longer available or currently held by another user. Please choose different seats.',
        conflictSeatId: conflictSeat,
      });
    }

    // Emit real-time Socket.IO notification to all users viewing this event
    const io = req.app.get('io');
    if (io) {
      io.to(`event:${eventId}`).emit('seatsUpdated', {
        eventId,
        seatIds: successfullyHeldSeats.map((s) => s._id),
        action: 'HELD',
      });
    }

    res.status(200).json({
      success: true,
      message: `Seats held successfully for ${ttlMinutes} minutes`,
      holdExpiresAt,
      ttlMinutes,
      seats: successfullyHeldSeats,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Explicitly release held seats
// @route   POST /api/seats/release
// @access  Private
const releaseSeats = async (req, res) => {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user._id;

    if (!eventId) {
      return res.status(400).json({ success: false, message: 'Please provide eventId' });
    }

    const query = {
      eventId,
      status: 'HELD',
      heldBy: userId,
    };

    if (seatIds && Array.isArray(seatIds) && seatIds.length > 0) {
      query._id = { $in: seatIds };
    }

    const result = await Seat.updateMany(query, {
      $set: {
        status: 'AVAILABLE',
        heldBy: null,
        holdExpiresAt: null,
      },
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`event:${eventId}`).emit('seatsUpdated', {
        eventId,
        action: 'RELEASED',
      });
    }

    res.status(200).json({
      success: true,
      message: `${result.modifiedCount} seat(s) released successfully`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getSeatsForEvent,
  holdSeats,
  releaseSeats,
};
