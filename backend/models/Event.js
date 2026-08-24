const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide event title'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Please provide event description'],
    },
    type: {
      type: String,
      enum: ['MOVIE', 'CONCERT'],
      required: [true, 'Please specify event type (MOVIE or CONCERT)'],
    },
    venue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: [true, 'Please select a venue'],
    },
    venueName: {
      type: String,
      required: true,
    },
    venueCity: {
      type: String,
      required: true,
    },
    date: {
      type: String, // YYYY-MM-DD format
      required: [true, 'Please provide event date'],
    },
    time: {
      type: String, // HH:mm format
      required: [true, 'Please provide event time'],
    },
    premiumPrice: {
      type: Number,
      required: [true, 'Please set Premium ticket price'],
      min: 0,
    },
    standardPrice: {
      type: Number,
      required: [true, 'Please set Standard ticket price'],
      min: 0,
    },
    posterUrl: {
      type: String,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'COMPLETED', 'CANCELLED'],
      default: 'UPCOMING',
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.index({ date: 1, type: 1 });
eventSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Event', eventSchema);
