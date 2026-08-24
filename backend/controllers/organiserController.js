const Event = require('../models/Event');
const Booking = require('../models/Booking');
const Seat = require('../models/Seat');

// @desc    Get organiser statistics and revenue summary
// @route   GET /api/organiser/stats
// @access  Private/Organiser or Admin
const getOrganiserStats = async (req, res) => {
  try {
    const organiserId = req.user._id;

    // Get events created by this organiser
    const myEvents = await Event.find({ createdBy: organiserId }).sort({ createdAt: -1 });
    const eventIds = myEvents.map((e) => e._id);

    // Get all bookings for these events
    const bookings = await Booking.find({
      event: { $in: eventIds },
      status: 'CONFIRMED',
    }).populate('event', 'title type date time venueName');

    const totalRevenue = bookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    const totalTicketsSold = bookings.reduce((sum, b) => sum + (b.seats ? b.seats.length : 0), 0);

    // Event-level breakdown
    const eventBreakdown = await Promise.all(
      myEvents.map(async (ev) => {
        const evBookings = bookings.filter((b) => String(b.event._id) === String(ev._id));
        const evRevenue = evBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
        const evTicketsSold = evBookings.reduce((sum, b) => sum + (b.seats ? b.seats.length : 0), 0);
        const totalSeats = await Seat.countDocuments({ eventId: ev._id });
        const availableSeats = await Seat.countDocuments({ eventId: ev._id, status: 'AVAILABLE' });

        return {
          eventId: ev._id,
          title: ev.title,
          type: ev.type,
          date: ev.date,
          time: ev.time,
          venueName: ev.venueName,
          status: ev.status,
          totalSeats,
          availableSeats,
          ticketsSold: evTicketsSold,
          revenue: evRevenue,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        totalEvents: myEvents.length,
        totalTicketsSold,
        totalRevenue,
        events: eventBreakdown,
        recentBookings: bookings.slice(0, 10),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get all bookings for organiser's events
// @route   GET /api/organiser/bookings
// @access  Private/Organiser or Admin
const getOrganiserBookings = async (req, res) => {
  try {
    const myEvents = await Event.find({ createdBy: req.user._id });
    const eventIds = myEvents.map((e) => e._id);

    const bookings = await Booking.find({ event: { $in: eventIds } })
      .populate('event', 'title type date time venueName')
      .populate('user', 'name email')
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

module.exports = {
  getOrganiserStats,
  getOrganiserBookings,
};
