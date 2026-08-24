const Seat = require('../models/Seat');
const Waitlist = require('../models/Waitlist');
const User = require('../models/User');
const Event = require('../models/Event');
const { sendWaitlistOfferEmail } = require('./emailService');

let ioInstance = null;

const setHoldManagerIO = (io) => {
  ioInstance = io;
};

// Process waitlist offer reassignment when a seat opens up
const processSeatReassignment = async (eventId, seat) => {
  const offerMinutes = Number(process.env.WAITLIST_OFFER_MINUTES) || 5;
  const now = new Date();
  const offerExpiresAt = new Date(now.getTime() + offerMinutes * 60 * 1000);

  // Find next WAITING user in FIFO queue (sorted by position ascending, then createdAt ascending)
  const nextCandidate = await Waitlist.findOneAndUpdate(
    {
      eventId: eventId,
      category: seat.category,
      status: 'WAITING',
    },
    {
      $set: {
        status: 'OFFERED',
        offeredSeat: seat._id,
        offerExpiresAt: offerExpiresAt,
      },
    },
    {
      sort: { position: 1, createdAt: 1 },
      new: true,
    }
  );

  if (nextCandidate) {
    // Atomically set seat to HELD for this candidate
    await Seat.findByIdAndUpdate(seat._id, {
      status: 'HELD',
      heldBy: nextCandidate.userId,
      holdExpiresAt: offerExpiresAt,
      bookingId: null,
    });

    // Notify user via email asynchronously
    (async () => {
      try {
        const [candidateUser, event] = await Promise.all([
          User.findById(nextCandidate.userId),
          Event.findById(eventId),
        ]);
        if (candidateUser && event) {
          const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
          const claimUrl = `${frontendUrl}/waitlist?claim=${nextCandidate._id}`;
          await sendWaitlistOfferEmail({
            waitlistEntry: nextCandidate,
            user: candidateUser,
            event,
            seat,
            claimUrl,
          });
        }
      } catch (err) {
        console.warn('Error sending waitlist offer notification:', err.message);
      }
    })();

    console.log(
      `[Waitlist] Seat ${seat.row}${seat.number} offered to User ${nextCandidate.userId} (expires ${offerExpiresAt.toISOString()})`
    );
    return { reassigned: true, userId: nextCandidate.userId };
  } else {
    // No waitlist candidates; seat becomes freely AVAILABLE
    await Seat.findByIdAndUpdate(seat._id, {
      status: 'AVAILABLE',
      heldBy: null,
      holdExpiresAt: null,
      bookingId: null,
    });
    console.log(`[HoldManager] Seat ${seat.row}${seat.number} marked AVAILABLE (No waitlist).`);
    return { reassigned: false };
  }
};

// Periodic background worker to cleanup expired regular holds and expired waitlist offers
const checkExpiredHolds = async () => {
  try {
    const now = new Date();

    // 1. Process expired waitlist offers
    const expiredOffers = await Waitlist.find({
      status: 'OFFERED',
      offerExpiresAt: { $lte: now },
    });

    for (const offer of expiredOffers) {
      offer.status = 'EXPIRED';
      await offer.save();

      const seat = await Seat.findById(offer.offeredSeat);
      if (seat && seat.status === 'HELD' && String(seat.heldBy) === String(offer.userId)) {
        await processSeatReassignment(offer.eventId, seat);
        if (ioInstance) {
          ioInstance.to(`event:${offer.eventId}`).emit('seatsUpdated', {
            eventId: offer.eventId,
            reason: 'waitlist_offer_expired',
          });
        }
      }
    }

    // 2. Process regular expired holds (not tied to an active waitlist offer)
    const activeOfferedSeatIds = (
      await Waitlist.find({ status: 'OFFERED' }).select('offeredSeat')
    ).map((w) => String(w.offeredSeat));

    const expiredSeats = await Seat.find({
      status: 'HELD',
      holdExpiresAt: { $lte: now },
      _id: { $nin: activeOfferedSeatIds },
    });

    if (expiredSeats.length > 0) {
      const eventIdsToNotify = new Set();

      for (const seat of expiredSeats) {
        await processSeatReassignment(seat.eventId, seat);
        eventIdsToNotify.add(String(seat.eventId));
      }

      if (ioInstance) {
        for (const eventId of eventIdsToNotify) {
          ioInstance.to(`event:${eventId}`).emit('seatsUpdated', {
            eventId,
            reason: 'hold_expired',
          });
        }
      }
    }
  } catch (err) {
    console.error('Error during hold expiration check:', err);
  }
};

// Start background interval (runs every 10 seconds)
let intervalId = null;
const startHoldCleanupWorker = (intervalMs = 10000) => {
  if (intervalId) clearInterval(intervalId);
  intervalId = setInterval(checkExpiredHolds, intervalMs);
  console.log(`Hold & Waitlist expiration cleanup worker started (interval: ${intervalMs / 1000}s).`);
};

const stopHoldCleanupWorker = () => {
  if (intervalId) clearInterval(intervalId);
  intervalId = null;
};

module.exports = {
  setHoldManagerIO,
  processSeatReassignment,
  checkExpiredHolds,
  startHoldCleanupWorker,
  stopHoldCleanupWorker,
};
