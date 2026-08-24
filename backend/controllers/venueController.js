const Venue = require('../models/Venue');
const Event = require('../models/Event');

// @desc    Get all venues
// @route   GET /api/venues
// @access  Public
const getVenues = async (req, res) => {
  try {
    const venues = await Venue.find().sort({ name: 1 });
    res.status(200).json({ success: true, count: venues.length, data: venues });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get single venue
// @route   GET /api/venues/:id
// @access  Public
const getVenueById = async (req, res) => {
  try {
    const venue = await Venue.findById(req.params.id);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Venue not found' });
    }
    res.status(200).json({ success: true, data: venue });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Create new venue
// @route   POST /api/venues
// @access  Private/Admin
const createVenue = async (req, res) => {
  try {
    const { name, city, address, seatLayout } = req.body;

    if (!name || !city || !address || !seatLayout || !Array.isArray(seatLayout) || seatLayout.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide venue name, city, address, and valid seat layout',
      });
    }

    // Calculate total capacity from layout
    const capacity = seatLayout.reduce((acc, row) => acc + (Number(row.seatCount) || 0), 0);

    const venue = await Venue.create({
      name,
      city,
      address,
      capacity,
      seatLayout,
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, data: venue });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update venue
// @route   PUT /api/venues/:id
// @access  Private/Admin
const updateVenue = async (req, res) => {
  try {
    let venue = await Venue.findById(req.params.id);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Venue not found' });
    }

    const { name, city, address, seatLayout } = req.body;
    let capacity = venue.capacity;
    if (seatLayout && Array.isArray(seatLayout)) {
      capacity = seatLayout.reduce((acc, row) => acc + (Number(row.seatCount) || 0), 0);
    }

    venue = await Venue.findByIdAndUpdate(
      req.params.id,
      {
        name: name || venue.name,
        city: city || venue.city,
        address: address || venue.address,
        seatLayout: seatLayout || venue.seatLayout,
        capacity,
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: venue });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete venue
// @route   DELETE /api/venues/:id
// @access  Private/Admin
const deleteVenue = async (req, res) => {
  try {
    const venue = await Venue.findById(req.params.id);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Venue not found' });
    }

    // Check if venue is linked to upcoming events
    const activeEvents = await Event.countDocuments({
      venue: req.params.id,
      status: 'UPCOMING',
    });

    if (activeEvents > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete venue. It is currently assigned to ${activeEvents} upcoming event(s).`,
      });
    }

    await venue.deleteOne();
    res.status(200).json({ success: true, message: 'Venue deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getVenues,
  getVenueById,
  createVenue,
  updateVenue,
  deleteVenue,
};
