const mongoose = require('mongoose');

const seatRowSchema = new mongoose.Schema(
  {
    row: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    seatCount: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
    },
    category: {
      type: String,
      enum: ['PREMIUM', 'STANDARD'],
      default: 'STANDARD',
    },
  },
  { _id: false }
);

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide venue name'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'Please provide city'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Please provide address'],
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
    },
    seatLayout: {
      type: [seatRowSchema],
      required: true,
      validate: {
        validator: function (val) {
          return val && val.length > 0;
        },
        message: 'Venue must have at least one row in its seat layout',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Venue', venueSchema);
