const crypto = require('crypto');
const Booking = require('../models/Booking');
const Seat = require('../models/Seat');
const Event = require('../models/Event');
const Waitlist = require('../models/Waitlist');
const { generateQRCode } = require('../services/qrService');
const { sendBookingConfirmation } = require('../services/emailService');
const { processSeatReassignment } = require('../services/holdManager');

// Helper to generate unique human-readable booking reference
const generateBookingReference = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BK-${timestamp}-${randomHex}`;
};

// @desc    Create and confirm booking for held seats
// @route   POST /api/bookings
// @access  Private
const createBooking = async (req, res) => {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user._id;
    const now = new Date();

    if (!eventId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide eventId and seatIds for booking',
      });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Verify all seats are HELD by this user and NOT expired
    const seats = await Seat.find({
      _id: { $in: seatIds },
      eventId: eventId,
      status: 'HELD',
      heldBy: userId,
      holdExpiresAt: { $gt: now },
    });

    if (seats.length !== seatIds.length) {
      return res.status(400).json({
        success: false,
        message: 'Your seat hold has expired or some seats are no longer reserved by you. Please select and hold your seats again.',
      });
    }

    // Backend-authoritative price computation
    const bookedSeatsData = [];
    let totalAmount = 0;

    seats.forEach((seat) => {
      const price = seat.category === 'PREMIUM' ? event.premiumPrice : event.standardPrice;
      totalAmount += price;
      bookedSeatsData.push({
        seatId: seat._id,
        row: seat.row,
        number: seat.number,
        category: seat.category,
        price,
      });
    });

    const bookingReference = generateBookingReference();

    // Generate QR code representing the booking reference
    const qrCode = await generateQRCode(
      JSON.stringify({
        ref: bookingReference,
        event: event.title,
        user: req.user.name,
        date: event.date,
        time: event.time,
        seats: bookedSeatsData.map((s) => `${s.row}${s.number}`).join(','),
      })
    );

    // Create the booking document
    const booking = await Booking.create({
      bookingReference,
      user: userId,
      event: event._id,
      seats: bookedSeatsData,
      totalAmount,
      status: 'CONFIRMED',
      qrCode,
    });

    // Atomically transition seats from HELD -> BOOKED and assign bookingId
    await Seat.updateMany(
      {
        _id: { $in: seatIds },
        eventId: eventId,
        status: 'HELD',
        heldBy: userId,
      },
      {
        $set: {
          status: 'BOOKED',
          bookingId: booking._id,
          heldBy: null,
          holdExpiresAt: null,
        },
      }
    );

    // If this booking completed an active waitlist offer for this user, mark it COMPLETED
    await Waitlist.updateMany(
      {
        eventId: event._id,
        userId: userId,
        status: 'OFFERED',
        offeredSeat: { $in: seatIds },
      },
      {
        $set: { status: 'COMPLETED' },
      }
    );

    // Send confirmation email asynchronously (does not block or fail the booking response)
    (async () => {
      try {
        await sendBookingConfirmation({
          booking,
          user: req.user,
          event,
          seats: bookedSeatsData,
        });
      } catch (mailErr) {
        console.warn('Booking email dispatch error (ignored):', mailErr.message);
      }
    })();

    // Emit real-time Socket.IO update
    const io = req.app.get('io');
    if (io) {
      io.to(`event:${eventId}`).emit('seatsUpdated', {
        eventId,
        seatIds,
        action: 'BOOKED',
      });
    }

    res.status(201).json({
      success: true,
      message: 'Booking confirmed successfully',
      data: booking,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get bookings of current logged-in user
// @route   GET /api/bookings/my-bookings
// @access  Private
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate('event')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get booking details by reference
// @route   GET /api/bookings/reference/:reference
// @access  Private
const getBookingByReference = async (req, res) => {
  try {
    const booking = await Booking.findOne({
      bookingReference: req.params.reference.toUpperCase(),
    })
      .populate('event')
      .populate('user', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking reference not found' });
    }

    // Check authorization: customer owns booking, or user is admin, or user is event organiser
    const isOwner = String(booking.user._id) === String(req.user._id);
    const isAdmin = req.user.role === 'ADMIN';
    const isOrganiser =
      req.user.role === 'ORGANISER' &&
      booking.event &&
      String(booking.event.createdBy) === String(req.user._id);

    if (!isOwner && !isAdmin && !isOrganiser) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this booking',
      });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Cancel a confirmed booking and trigger waitlist reassignment
// @route   POST /api/bookings/:id/cancel
// @access  Private
const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('event');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Verify ownership or Admin
    if (req.user.role !== 'ADMIN' && String(booking.user) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this booking',
      });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: 'This booking is already cancelled',
      });
    }

    booking.status = 'CANCELLED';
    await booking.save();

    // Release each seat and trigger FIFO waitlist auto-assignment
    const io = req.app.get('io');
    for (const seatItem of booking.seats) {
      const seat = await Seat.findById(seatItem.seatId);
      if (seat) {
        await processSeatReassignment(booking.event._id, seat);
      }
    }

    if (io) {
      io.to(`event:${booking.event._id}`).emit('seatsUpdated', {
        eventId: booking.event._id,
        action: 'CANCELLED',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully. Seats have been processed.',
      data: booking,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingByReference,
  cancelBooking,
};
