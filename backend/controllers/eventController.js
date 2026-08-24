const Event = require('../models/Event');
const Venue = require('../models/Venue');
const Seat = require('../models/Seat');

// @desc    Get all events with filtering and search
// @route   GET /api/events
// @access  Public
const getEvents = async (req, res) => {
  try {
    const { type, search, city, date } = req.query;
    const filter = { status: 'UPCOMING' };

    if (type && ['MOVIE', 'CONCERT'].includes(type.toUpperCase())) {
      filter.type = type.toUpperCase();
    }

    if (city) {
      filter.venueCity = { $regex: city, $options: 'i' };
    }

    if (date) {
      filter.date = date;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { venueName: { $regex: search, $options: 'i' } },
      ];
    }

    const events = await Event.find(filter).sort({ date: 1, time: 1 });

    // Attach real-time availability summary for each event
    const eventsWithAvailability = await Promise.all(
      events.map(async (ev) => {
        const now = new Date();
        const availablePremium = await Seat.countDocuments({
          eventId: ev._id,
          category: 'PREMIUM',
          $or: [
            { status: 'AVAILABLE' },
            { status: 'HELD', holdExpiresAt: { $lte: now } },
          ],
        });
        const availableStandard = await Seat.countDocuments({
          eventId: ev._id,
          category: 'STANDARD',
          $or: [
            { status: 'AVAILABLE' },
            { status: 'HELD', holdExpiresAt: { $lte: now } },
          ],
        });
        const totalSeats = await Seat.countDocuments({ eventId: ev._id });

        return {
          ...ev.toObject(),
          availableSeats: {
            premium: availablePremium,
            standard: availableStandard,
            total: availablePremium + availableStandard,
          },
          totalCapacity: totalSeats,
        };
      })
    );

    res.status(200).json({
      success: true,
      count: eventsWithAvailability.length,
      data: eventsWithAvailability,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get single event with seat category statistics
// @route   GET /api/events/:id
// @access  Public
const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('venue');
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const now = new Date();
    const [premAvail, premBooked, stdAvail, stdBooked] = await Promise.all([
      Seat.countDocuments({
        eventId: event._id,
        category: 'PREMIUM',
        $or: [{ status: 'AVAILABLE' }, { status: 'HELD', holdExpiresAt: { $lte: now } }],
      }),
      Seat.countDocuments({ eventId: event._id, category: 'PREMIUM', status: 'BOOKED' }),
      Seat.countDocuments({
        eventId: event._id,
        category: 'STANDARD',
        $or: [{ status: 'AVAILABLE' }, { status: 'HELD', holdExpiresAt: { $lte: now } }],
      }),
      Seat.countDocuments({ eventId: event._id, category: 'STANDARD', status: 'BOOKED' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...event.toObject(),
        availability: {
          premium: { available: premAvail, booked: premBooked },
          standard: { available: stdAvail, booked: stdBooked },
          isSoldOut: premAvail === 0 && stdAvail === 0,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Create new event and generate seats from venue template
// @route   POST /api/events
// @access  Private/Organiser or Admin
const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      type,
      venueId,
      date,
      time,
      premiumPrice,
      standardPrice,
      posterUrl,
    } = req.body;

    if (!title || !description || !type || !venueId || !date || !time || premiumPrice == null || standardPrice == null) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required event details (title, description, type, venueId, date, time, prices)',
      });
    }

    const venue = await Venue.findById(venueId);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Specified venue not found' });
    }

    const event = await Event.create({
      title,
      description,
      type,
      venue: venue._id,
      venueName: venue.name,
      venueCity: venue.city,
      date,
      time,
      premiumPrice: Number(premiumPrice),
      standardPrice: Number(standardPrice),
      posterUrl: posterUrl || '',
      createdBy: req.user._id,
    });

    // Generate seats for this event based on the venue's seatLayout
    const seatDocs = [];
    venue.seatLayout.forEach((rowConfig) => {
      for (let i = 1; i <= rowConfig.seatCount; i++) {
        seatDocs.push({
          eventId: event._id,
          row: rowConfig.row.toUpperCase(),
          number: i,
          category: rowConfig.category || 'STANDARD',
          status: 'AVAILABLE',
          heldBy: null,
          holdExpiresAt: null,
          bookingId: null,
        });
      }
    });

    if (seatDocs.length > 0) {
      await Seat.insertMany(seatDocs);
    }

    console.log(`Created Event "${event.title}" with ${seatDocs.length} generated seats.`);

    res.status(201).json({
      success: true,
      data: event,
      seatCount: seatDocs.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private/Organiser (own) or Admin
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Authorization: only event creator or admin can update
    if (req.user.role !== 'ADMIN' && String(event.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to modify this event',
      });
    }

    const { title, description, type, date, time, premiumPrice, standardPrice, posterUrl, status } = req.body;

    const updated = await Event.findByIdAndUpdate(
      req.params.id,
      {
        title: title || event.title,
        description: description || event.description,
        type: type || event.type,
        date: date || event.date,
        time: time || event.time,
        premiumPrice: premiumPrice != null ? Number(premiumPrice) : event.premiumPrice,
        standardPrice: standardPrice != null ? Number(standardPrice) : event.standardPrice,
        posterUrl: posterUrl != null ? posterUrl : event.posterUrl,
        status: status || event.status,
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete event & its seats
// @route   DELETE /api/events/:id
// @access  Private/Organiser (own) or Admin
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (req.user.role !== 'ADMIN' && String(event.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this event',
      });
    }

    await Promise.all([
      event.deleteOne(),
      Seat.deleteMany({ eventId: event._id }),
    ]);

    res.status(200).json({ success: true, message: 'Event and associated seats deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};
