# System Design Document: Concurrency, Seat Holds & Waitlist Architecture

## 1. Seat Hold and TTL (Time-To-Live)

In high-demand ticket sales environments, customers require a brief reservation window to review their cart, select payment methods, and complete booking without losing their selected seats to competitors. 

Our system implements a backend-authoritative hold mechanism with configurable TTL (defaulting to `SEAT_HOLD_TTL_MINUTES=10`):

1. **State Mutation**: When a customer initiates a hold, the seat document transitions from `AVAILABLE` to `HELD`, capturing `heldBy` (user reference) and `holdExpiresAt` (computed as `Date.now() + TTL`).
2. **Authoritative Expiration Evaluation**:
   - **Lazy In-Flight Evaluation**: Any read or write operation evaluates `holdExpiresAt <= Date.now()`. If a hold is past its expiration, the database queries treat the seat as `AVAILABLE` immediately, preventing stale read artifacts.
   - **Proactive Background Worker**: A dedicated cleanup worker runs every 10 seconds via `holdManager.js`, scanning for expired holds, resetting them to `AVAILABLE`, clearing the hold metadata, and broadcasting the change over WebSocket (`Socket.IO`) to all connected clients.
3. **Client-Side Synchronization**: The frontend renders a synchronised countdown timer. Upon expiry, user checkout is blocked and the interactive seat map refreshes automatically.

---

## 2. Concurrency Prevention & Race-Condition Mitigation

A critical requirement in ticketing platforms is guaranteeing that two concurrent users can never successfully reserve or book the same seat. 

To achieve mathematical concurrency safety without slow global table locks, our system leverages **MongoDB Atomic Conditional Operations**:

```javascript
const heldSeat = await Seat.findOneAndUpdate(
  {
    _id: seatId,
    eventId: eventId,
    $or: [
      { status: 'AVAILABLE' },
      { status: 'HELD', heldBy: userId },
      { status: 'HELD', holdExpiresAt: { $lte: new Date() } }
    ]
  },
  {
    $set: {
      status: 'HELD',
      heldBy: userId,
      holdExpiresAt: holdExpiresAt
    }
  },
  { new: true }
);
```

### Key Guarantees:
- **No Unsafe `find -> check -> update`**: The query condition and mutation execute as a single atomic CPU operation inside the database engine.
- **Rollback on Batch Conflicts**: If a customer attempts to hold seats `[A1, A2]` and another user secures `A2` simultaneously, the backend detects the failure (`heldSeat === null`), initiates an immediate rollback releasing `A1`, and returns `409 Conflict`.
- **Double-Booking & Idempotency Safeguards**: The booking endpoint requires all seats to match `{ status: 'HELD', heldBy: req.user._id, holdExpiresAt: { $gt: now } }`. Conversion to `BOOKED` and assignment of `bookingReference` happen atomically.

---

## 3. FIFO Waitlist Auto-Assignment

When an event category (`PREMIUM` or `STANDARD`) is sold out, users can join a dedicated FIFO (First-In, First-Out) waitlist:

1. **Queue Positioning**: Each waitlist entry stores `(eventId, userId, category, position, status: 'WAITING')`. Positions are strictly ordered by ascending sequence and timestamp.
2. **Duplicate Prevention**: Compound database indexing on `(eventId, userId, category, status)` prevents duplicate active registrations for the same category.
3. **Automatic Cancellation Reassignment**: When an existing customer cancels their booking:
   - The booking status updates to `CANCELLED`.
   - For each released seat, the system executes `processSeatReassignment()`.
   - The system executes an atomic FIFO query selecting the top `WAITING` candidate sorted by `{ position: 1, createdAt: 1 }`.
   - If a waiting candidate exists, the seat is held exclusively for that user, and their status transitions to `OFFERED`.
   - If no waitlist candidate exists, the seat transitions directly to `AVAILABLE`.

---

## 4. Time-Limited Waitlist Offers

To ensure high seat occupancy without stall bottlenecks, waitlist seat offers are strictly time-limited (`WAITLIST_OFFER_MINUTES=5`):

1. **Reservation Window**: The offered user receives a 5-minute window (`offerExpiresAt = Date.now() + 5m`) during which the seat is locked exclusively under their user ID.
2. **Instant Notification**: Nodemailer dispatches an automated notification email containing a direct claim URL (`/waitlist?claim=id`).
3. **Offer Acceptance Flow**: If the customer accepts within the 5-minute window, the booking completes atomically, generating the digital entry QR code and marking the waitlist entry `COMPLETED`.
4. **Offer Expiration & Cascading**: If the timer elapses without booking confirmation:
   - The background worker marks the entry `EXPIRED`.
   - The seat is immediately and automatically offered to the **next** `WAITING` candidate in the FIFO queue.
   - If the queue is empty, the seat is safely released back to public `AVAILABLE` status.
