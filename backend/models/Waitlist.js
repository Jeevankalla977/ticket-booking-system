const mongoose = require('mongoose');

const waitlistSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['PREMIUM', 'STANDARD'],
      required: true,
    },
    position: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['WAITING', 'OFFERED', 'COMPLETED', 'EXPIRED', 'CANCELLED'],
      default: 'WAITING',
      index: true,
    },
    offeredSeat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      default: null,
    },
    offerExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent active duplicate waitlist entries for the same customer/event/category
waitlistSchema.index({ eventId: 1, userId: 1, category: 1, status: 1 });
waitlistSchema.index({ eventId: 1, category: 1, position: 1 });

module.exports = mongoose.model('Waitlist', waitlistSchema);
