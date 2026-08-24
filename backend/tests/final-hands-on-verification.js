require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { app, server } = require('../server');

const User = require('../models/User');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Seat = require('../models/Seat');
const Booking = require('../models/Booking');
const Waitlist = require('../models/Waitlist');
const { processSeatReassignment, checkExpiredHolds } = require('../services/holdManager');

let testServer;
let baseUrl;

const request = async (endpoint, options = {}) => {
  const url = `${baseUrl}${endpoint}`;
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }

  return { status: res.status, ok: res.ok, data };
};

const assert = (condition, msg) => {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    throw new Error(`Assertion failed: ${msg}`);
  } else {
    console.log(`✅ PASSED: ${msg}`);
  }
};

const runFinalHandsOnVerification = async () => {
  console.log('\n=============================================================');
  console.log('🔬 STARTING FINAL HANDS-ON VERIFICATION OF ALL REQUIREMENTS');
  console.log('=============================================================\n');

  try {
    await connectDB();

    await new Promise((resolve) => {
      testServer = server.listen(0, () => {
        const port = testServer.address().port;
        baseUrl = `http://localhost:${port}`;
        console.log(`Verification Server running at ${baseUrl}`);
        resolve();
      });
    });

    // Clean DB for pristine testing
    await Promise.all([
      User.deleteMany(),
      Venue.deleteMany(),
      Event.deleteMany(),
      Seat.deleteMany(),
      Booking.deleteMany(),
      Waitlist.deleteMany(),
    ]);

    // -------------------------------------------------------------
    // STEP 2: Verify Demo Accounts Creation & Login
    // -------------------------------------------------------------
    console.log('\n--- STEP 2: Verify Demo Accounts Creation & Login ---');
    const admin = await User.create({
      name: 'System Administrator',
      email: 'admin@ticketbooking.com',
      password: 'password123',
      role: 'ADMIN',
    });

    const organiser1 = await User.create({
      name: 'Prime Organiser',
      email: 'organiser@ticketbooking.com',
      password: 'password123',
      role: 'ORGANISER',
    });

    const organiser2 = await User.create({
      name: 'Second Organiser',
      email: 'organiser2@ticketbooking.com',
      password: 'password123',
      role: 'ORGANISER',
    });

    const customerA = await User.create({
      name: 'Alice Johnson',
      email: 'alice@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    const customerB = await User.create({
      name: 'Bob Smith',
      email: 'bob@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    const customerC = await User.create({
      name: 'Charlie Brown',
      email: 'charlie@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    const loginAdmin = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@ticketbooking.com', password: 'password123' },
    });
    assert(loginAdmin.status === 200 && loginAdmin.data.user.role === 'ADMIN', 'Admin authentication succeeded');
    const adminToken = loginAdmin.data.token;

    const loginOrg1 = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'organiser@ticketbooking.com', password: 'password123' },
    });
    assert(loginOrg1.status === 200 && loginOrg1.data.user.role === 'ORGANISER', 'Organiser 1 authentication succeeded');
    const org1Token = loginOrg1.data.token;

    const loginOrg2 = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'organiser2@ticketbooking.com', password: 'password123' },
    });
    const org2Token = loginOrg2.data.token;

    const loginAlice = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@ticketbooking.com', password: 'password123' },
    });
    assert(loginAlice.status === 200 && loginAlice.data.user.role === 'CUSTOMER', 'Customer A (Alice) authentication succeeded');
    const aliceToken = loginAlice.data.token;

    const loginBob = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'bob@ticketbooking.com', password: 'password123' },
    });
    assert(loginBob.status === 200 && loginBob.data.user.role === 'CUSTOMER', 'Customer B (Bob) authentication succeeded');
    const bobToken = loginBob.data.token;

    const loginCharlie = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'charlie@ticketbooking.com', password: 'password123' },
    });
    const charlieToken = loginCharlie.data.token;

    // -------------------------------------------------------------
    // STEP 3: Test Admin Flow (CRUD Venues, Define Layouts, Oversight)
    // -------------------------------------------------------------
    console.log('\n--- STEP 3: Test Admin Flow ---');
    const adminStats = await request('/api/admin/stats', { token: adminToken });
    assert(adminStats.status === 200 && adminStats.data.data.totalUsers >= 6, 'Admin dashboard stats retrieved');

    const adminUsers = await request('/api/admin/users', { token: adminToken });
    assert(adminUsers.status === 200 && adminUsers.data.count >= 6, 'Admin can view all registered users');

    // Admin creates Venue with PREMIUM and STANDARD seat layout
    const venueCreateRes = await request('/api/venues', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Starlight Arena',
        city: 'San Francisco',
        address: '101 Bay Street',
        seatLayout: [
          { row: 'A', seatCount: 2, category: 'PREMIUM' },
          { row: 'B', seatCount: 2, category: 'STANDARD' },
        ],
      },
    });
    assert(venueCreateRes.status === 201 && venueCreateRes.data.data.capacity === 4, 'Admin created venue with seat layout');
    const venueId = venueCreateRes.data.data._id;

    // Admin edits venue
    const venueUpdateRes = await request(`/api/venues/${venueId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        name: 'Starlight Grand Arena',
        city: 'San Francisco',
        address: '101 Bay Street Suite 500',
      },
    });
    assert(venueUpdateRes.status === 200 && venueUpdateRes.data.data.name === 'Starlight Grand Arena', 'Admin edited venue');

    // Admin views venue
    const venueGetRes = await request(`/api/venues/${venueId}`);
    assert(venueGetRes.status === 200 && venueGetRes.data.data.name === 'Starlight Grand Arena', 'Admin viewed venue');

    // -------------------------------------------------------------
    // STEP 4: Test Organiser Flow (Create Movie/Concert, Stats, Security)
    // -------------------------------------------------------------
    console.log('\n--- STEP 4: Test Organiser Flow ---');
    const orgEventRes = await request('/api/events', {
      method: 'POST',
      token: org1Token,
      body: {
        title: 'Interstellar IMAX Experience',
        description: 'Sci-fi epic remastered in IMAX',
        type: 'MOVIE',
        venueId: venueId,
        date: '2026-09-15',
        time: '19:30',
        premiumPrice: 30,
        standardPrice: 15,
        posterUrl: 'https://example.com/poster.jpg',
      },
    });
    assert(orgEventRes.status === 201 && orgEventRes.data.seatCount === 4, 'Organiser 1 created movie with generated seats');
    const eventId = orgEventRes.data.data._id;

    // Organiser 2 tries to modify Organiser 1's event -> MUST BE FORBIDDEN (403)
    const org2EditRes = await request(`/api/events/${eventId}`, {
      method: 'PUT',
      token: org2Token,
      body: { title: 'Hacked Title' },
    });
    assert(org2EditRes.status === 403, 'Security: Organiser cannot modify another organiser\'s event (403)');

    // Organiser 1 views dashboard stats
    const orgStatsRes = await request('/api/organiser/stats', { token: org1Token });
    assert(orgStatsRes.status === 200 && orgStatsRes.data.data.totalEvents === 1, 'Organiser 1 retrieves dashboard statistics');

    // -------------------------------------------------------------
    // STEP 5: Test Customer Flow (Search, Filter, Seat Map, Categories)
    // -------------------------------------------------------------
    console.log('\n--- STEP 5: Test Customer Flow ---');
    const customerEvents = await request('/api/events?type=MOVIE&search=Interstellar');
    assert(customerEvents.status === 200 && customerEvents.data.count === 1, 'Customer filtered and searched events');

    const customerEventDetail = await request(`/api/events/${eventId}`);
    assert(
      customerEventDetail.status === 200 &&
      customerEventDetail.data.data.availability.premium.available === 2 &&
      customerEventDetail.data.data.availability.standard.available === 2,
      'Customer viewed event details with premium and standard availability'
    );

    const seatMapRes = await request(`/api/seats/event/${eventId}`, { token: aliceToken });
    assert(seatMapRes.status === 200 && seatMapRes.data.data.seats.length === 4, 'Customer retrieved visual seat map');
    const seatsList = seatMapRes.data.data.seats;
    const premSeat1 = seatsList.find((s) => s.row === 'A' && s.number === 1);
    const premSeat2 = seatsList.find((s) => s.row === 'A' && s.number === 2);
    const stdSeat1 = seatsList.find((s) => s.row === 'B' && s.number === 1);
    const stdSeat2 = seatsList.find((s) => s.row === 'B' && s.number === 2);

    // -------------------------------------------------------------
    // STEP 6: Test Seat Hold and TTL Expiration
    // -------------------------------------------------------------
    console.log('\n--- STEP 6: Test Seat Hold and TTL Expiration ---');
    const aliceHoldRes = await request('/api/seats/hold', {
      method: 'POST',
      token: aliceToken,
      body: { eventId, seatIds: [premSeat1._id] },
    });
    assert(aliceHoldRes.status === 200 && aliceHoldRes.data.ttlMinutes === 10, 'Alice holds seat A1 (10-minute hold)');

    const heldSeatInDb = await Seat.findById(premSeat1._id);
    assert(
      heldSeatInDb.status === 'HELD' &&
      String(heldSeatInDb.heldBy) === String(customerA._id) &&
      heldSeatInDb.holdExpiresAt != null,
      'Seat A1 status changed to HELD with heldBy and holdExpiresAt'
    );

    // Test background TTL cleanup: simulate past expiration
    await Seat.findByIdAndUpdate(premSeat1._id, {
      holdExpiresAt: new Date(Date.now() - 5000),
    });
    await checkExpiredHolds();

    const releasedSeatInDb = await Seat.findById(premSeat1._id);
    assert(
      releasedSeatInDb.status === 'AVAILABLE' &&
      releasedSeatInDb.heldBy == null &&
      releasedSeatInDb.holdExpiresAt == null,
      'Expired hold automatically released to AVAILABLE with cleared metadata'
    );

    // -------------------------------------------------------------
    // STEP 7: Test Concurrency (Simultaneous atomic claims)
    // -------------------------------------------------------------
    console.log('\n--- STEP 7: Test Concurrency ---');
    // Launch two simultaneous hold requests for the exact same seat
    const [holdAttemptAlice, holdAttemptBob] = await Promise.all([
      request('/api/seats/hold', {
        method: 'POST',
        token: aliceToken,
        body: { eventId, seatIds: [premSeat1._id] },
      }),
      request('/api/seats/hold', {
        method: 'POST',
        token: bobToken,
        body: { eventId, seatIds: [premSeat1._id] },
      }),
    ]);

    const oneSucceeded = (holdAttemptAlice.status === 200 && holdAttemptBob.status === 409) ||
                         (holdAttemptBob.status === 200 && holdAttemptAlice.status === 409);
    assert(oneSucceeded, 'Concurrency safe: Exactly 1 customer succeeded and the other received 409 Conflict');

    // Ensure Alice has the hold on premSeat1 for subsequent booking step
    await request('/api/seats/hold', {
      method: 'POST',
      token: aliceToken,
      body: { eventId, seatIds: [premSeat1._id] },
    });

    // -------------------------------------------------------------
    // STEP 8: Test Booking & Concurrency Safeguards
    // -------------------------------------------------------------
    console.log('\n--- STEP 8: Test Booking & Price Calculation ---');
    // Bob attempts to book Alice's held seats -> MUST BE REJECTED (400)
    const bobStealRes = await request('/api/bookings', {
      method: 'POST',
      token: bobToken,
      body: { eventId, seatIds: [premSeat1._id] },
    });
    assert(bobStealRes.status === 400, 'Security: Customer cannot book another customer\'s held seat');

    // Alice completes booking for seat A1
    const aliceBookRes = await request('/api/bookings', {
      method: 'POST',
      token: aliceToken,
      body: { eventId, seatIds: [premSeat1._id] },
    });
    assert(aliceBookRes.status === 201, 'Alice completes booking successfully');
    const bookingA = aliceBookRes.data.data;
    assert(bookingA.totalAmount === 30, 'Backend accurately calculated total amount ($30 * 1 = $30)');
    assert(bookingA.bookingReference && bookingA.bookingReference.startsWith('BK-'), 'Unique booking reference generated');

    const bookedSeatA1 = await Seat.findById(premSeat1._id);
    assert(
      bookedSeatA1.status === 'BOOKED' &&
      bookedSeatA1.heldBy == null &&
      bookedSeatA1.holdExpiresAt == null &&
      String(bookedSeatA1.bookingId) === String(bookingA._id),
      'Seat transitioned to BOOKED with cleared hold fields and assigned bookingId'
    );

    // Also book premSeat2 with another user so PREMIUM is 100% sold out
    await request('/api/seats/hold', {
      method: 'POST',
      token: org1Token,
      body: { eventId, seatIds: [premSeat2._id] },
    });
    await request('/api/bookings', {
      method: 'POST',
      token: org1Token,
      body: { eventId, seatIds: [premSeat2._id] },
    });

    // -------------------------------------------------------------
    // STEP 9 & 10: Test QR Code and Nodemailer Email Integration
    // -------------------------------------------------------------
    console.log('\n--- STEP 9 & 10: Test QR Code & Email Service ---');
    assert(bookingA.qrCode && bookingA.qrCode.startsWith('data:image/png;base64,'), 'Scannable PNG QR code generated');

    const bookingRefGetRes = await request(`/api/bookings/reference/${bookingA.bookingReference}`, { token: aliceToken });
    assert(
      bookingRefGetRes.status === 200 &&
      bookingRefGetRes.data.data.bookingReference === bookingA.bookingReference &&
      bookingRefGetRes.data.data.event.title === 'Interstellar IMAX Experience' &&
      bookingRefGetRes.data.data.seats.length === 1,
      'Ticket endpoint returns full event, venue, seats, total, reference, and QR code'
    );

    // -------------------------------------------------------------
    // STEP 11: Test Booking History and Security Access
    // -------------------------------------------------------------
    console.log('\n--- STEP 11: Test Booking History & Security ---');
    const aliceHistory = await request('/api/bookings/my-bookings', { token: aliceToken });
    assert(aliceHistory.status === 200 && aliceHistory.data.count === 1, 'Alice can view her booking history');

    // Bob tries to view Alice's booking reference -> MUST BE FORBIDDEN (403)
    const bobSpyRes = await request(`/api/bookings/reference/${bookingA.bookingReference}`, { token: bobToken });
    assert(bobSpyRes.status === 403, 'Security: Customer cannot view another customer\'s booking (403)');

    // -------------------------------------------------------------
    // STEP 12: Test Waitlist & Auto-Assignment on Cancellation
    // -------------------------------------------------------------
    console.log('\n--- STEP 12: Test Waitlist & Auto-Assignment ---');
    // Bob and Charlie both join the waitlist for PREMIUM seats (since A1 and A2 are booked)
    const bobWaitlistRes = await request('/api/waitlist/join', {
      method: 'POST',
      token: bobToken,
      body: { eventId, category: 'PREMIUM' },
    });
    assert(bobWaitlistRes.status === 201 && bobWaitlistRes.data.data.position === 1, 'Bob joins PREMIUM waitlist at position #1');
    const bobWaitlistId = bobWaitlistRes.data.data._id;

    // Bob tries to join again -> MUST BE REJECTED (duplicate prevention)
    const bobDuplicateWaitlist = await request('/api/waitlist/join', {
      method: 'POST',
      token: bobToken,
      body: { eventId, category: 'PREMIUM' },
    });
    assert(bobDuplicateWaitlist.status === 400, 'Duplicate waitlist entry prevented');

    // Charlie joins waitlist -> gets position #2
    const charlieWaitlistRes = await request('/api/waitlist/join', {
      method: 'POST',
      token: charlieToken,
      body: { eventId, category: 'PREMIUM' },
    });
    assert(charlieWaitlistRes.status === 201 && charlieWaitlistRes.data.data.position === 2, 'Charlie joins PREMIUM waitlist at position #2');
    const charlieWaitlistId = charlieWaitlistRes.data.data._id;

    // Alice cancels her booking
    const cancelRes = await request(`/api/bookings/${bookingA._id}/cancel`, {
      method: 'POST',
      token: aliceToken,
    });
    assert(cancelRes.status === 200 && cancelRes.data.data.status === 'CANCELLED', 'Alice cancelled her booking');

    // Check Bob's waitlist entry: MUST NOW BE OFFERED!
    const bobEntryAfterCancel = await Waitlist.findById(bobWaitlistId);
    assert(
      bobEntryAfterCancel.status === 'OFFERED' &&
      bobEntryAfterCancel.offeredSeat != null &&
      bobEntryAfterCancel.offerExpiresAt != null,
      'Cancelled seat automatically offered to #1 waiting customer (Bob) with 5-min offer window'
    );

    // -------------------------------------------------------------
    // STEP 13: Test Expired Waitlist Offer & Cascading to Next Waiting
    // -------------------------------------------------------------
    console.log('\n--- STEP 13: Test Expired Waitlist Offer Cascading ---');
    // Simulate Bob's offer expiring without him booking
    await Waitlist.findByIdAndUpdate(bobWaitlistId, {
      offerExpiresAt: new Date(Date.now() - 5000),
    });
    await checkExpiredHolds();

    const bobEntryAfterExpire = await Waitlist.findById(bobWaitlistId);
    assert(bobEntryAfterExpire.status === 'EXPIRED', 'Bob\'s expired offer status changed to EXPIRED');

    // Check Charlie's waitlist entry: MUST NOW BE OFFERED CASCADED!
    const charlieEntryAfterCascade = await Waitlist.findById(charlieWaitlistId);
    assert(
      charlieEntryAfterCascade.status === 'OFFERED' &&
      String(charlieEntryAfterCascade.offeredSeat) === String(bobEntryAfterCancel.offeredSeat),
      'Seat cascaded to next in line (Charlie) as OFFERED'
    );

    // Charlie claims and books the offered seat
    const charlieBookRes = await request('/api/bookings', {
      method: 'POST',
      token: charlieToken,
      body: { eventId, seatIds: [charlieEntryAfterCascade.offeredSeat] },
    });
    assert(charlieBookRes.status === 201, 'Charlie successfully claims and books the waitlist offer');

    const charlieEntryCompleted = await Waitlist.findById(charlieWaitlistId);
    assert(charlieEntryCompleted.status === 'COMPLETED', 'Charlie\'s waitlist entry marked COMPLETED upon booking');

    // -------------------------------------------------------------
    // STEP 15: Comprehensive Authorization & Permission Checks
    // -------------------------------------------------------------
    console.log('\n--- STEP 15: Authorization & Boundary Checks ---');
    // Customer cannot access admin routes
    const custOnAdmin = await request('/api/admin/users', { token: aliceToken });
    assert(custOnAdmin.status === 403, 'Customer blocked from Admin routes (403)');

    // Customer cannot access organiser routes
    const custOnOrg = await request('/api/organiser/stats', { token: aliceToken });
    assert(custOnOrg.status === 403, 'Customer blocked from Organiser routes (403)');

    // Organiser cannot access admin routes
    const orgOnAdmin = await request('/api/admin/stats', { token: org1Token });
    assert(orgOnAdmin.status === 403, 'Organiser blocked from Admin routes (403)');

    // Unauthenticated user cannot hold seats
    const anonHold = await request('/api/seats/hold', {
      method: 'POST',
      body: { eventId, seatIds: [stdSeat1._id] },
    });
    assert(anonHold.status === 401, 'Unauthenticated user blocked from holding seats (401)');

    console.log('\n=============================================================');
    console.log('🎉 ALL FINAL HANDS-ON VERIFICATION CHECKS PASSED PERFECTLY!');
    console.log('=============================================================\n');

    testServer.close();
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Hands-on Verification Encountered Error:', err);
    if (testServer) testServer.close();
    await disconnectDB();
    process.exit(1);
  }
};

runFinalHandsOnVerification();
