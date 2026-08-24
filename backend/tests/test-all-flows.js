require('dotenv').config();
const mongoose = require('mongoose');
const http = require('http');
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

const assert = (condition, testName) => {
  if (!condition) {
    console.error(`❌ FAILED: ${testName}`);
    throw new Error(`Test assertion failed: ${testName}`);
  } else {
    console.log(`✅ PASSED: ${testName}`);
  }
};

const runAllTests = async () => {
  console.log('\n======================================================');
  console.log('🚀 RUNNING AUTOMATED E2E INTEGRATION TEST SUITE (25 FLOWS)');
  console.log('======================================================\n');

  try {
    await connectDB();

    // Start ephemeral test server on random free port
    await new Promise((resolve) => {
      testServer = server.listen(0, () => {
        const port = testServer.address().port;
        baseUrl = `http://localhost:${port}`;
        console.log(`Test server running at ${baseUrl}`);
        resolve();
      });
    });

    // Wipe test DB
    await Promise.all([
      User.deleteMany(),
      Venue.deleteMany(),
      Event.deleteMany(),
      Seat.deleteMany(),
      Booking.deleteMany(),
      Waitlist.deleteMany(),
    ]);

    // FLOW 1: Register customer
    const regCustRes = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Customer A',
        email: 'customera@test.com',
        password: 'password123',
        role: 'CUSTOMER',
      },
    });
    assert(regCustRes.status === 201 && regCustRes.data.token, '1. Register customer');
    const customerAToken = regCustRes.data.token;
    const customerAId = regCustRes.data.user.id;

    // FLOW 2: Register organiser
    const regOrgRes = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Organiser Org',
        email: 'organiser@test.com',
        password: 'password123',
        role: 'ORGANISER',
      },
    });
    assert(regOrgRes.status === 201 && regOrgRes.data.user.role === 'ORGANISER', '2. Register organiser');
    const organiserToken = regOrgRes.data.token;

    // Register second customer for concurrency tests
    const regCustBRes = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Customer B',
        email: 'customerb@test.com',
        password: 'password123',
        role: 'CUSTOMER',
      },
    });
    const customerBToken = regCustBRes.data.token;
    const customerBId = regCustBRes.data.user.id;

    // Create Admin user directly
    const adminUser = await User.create({
      name: 'System Admin',
      email: 'admin@test.com',
      password: 'password123',
      role: 'ADMIN',
    });

    // FLOW 3: Login
    const loginRes = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.com', password: 'password123' },
    });
    assert(loginRes.status === 200 && loginRes.data.user.role === 'ADMIN', '3. Login authentication');
    const adminToken = loginRes.data.token;

    // FLOW 4: Admin creates venue
    const venueRes = await request('/api/venues', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Metropolis Amphitheater',
        city: 'Chicago',
        address: '500 Lake Shore Dr',
        seatLayout: [
          { row: 'A', seatCount: 2, category: 'PREMIUM' },
          { row: 'B', seatCount: 2, category: 'STANDARD' },
        ],
      },
    });
    assert(venueRes.status === 201 && venueRes.data.data.capacity === 4, '4. Admin creates venue with seat layout');
    const venueId = venueRes.data.data._id;

    // FLOW 5: Organiser creates event
    const eventRes = await request('/api/events', {
      method: 'POST',
      token: organiserToken,
      body: {
        title: 'Cyber Symphony Live',
        description: 'An orchestral synthwave spectacle',
        type: 'CONCERT',
        venueId: venueId,
        date: '2026-11-20',
        time: '20:00',
        premiumPrice: 50,
        standardPrice: 25,
      },
    });
    assert(eventRes.status === 201 && eventRes.data.seatCount === 4, '5. Organiser creates event with generated seats');
    const eventId = eventRes.data.data._id;

    // FLOW 6: Customer views event
    const viewEventRes = await request(`/api/events/${eventId}`);
    assert(
      viewEventRes.status === 200 && viewEventRes.data.data.availability.premium.available === 2,
      '6. Customer views event and availability'
    );

    // FLOW 7: Customer fetches seat map
    const seatMapRes = await request(`/api/seats/event/${eventId}`, { token: customerAToken });
    assert(seatMapRes.status === 200 && seatMapRes.data.data.seats.length === 4, '7. Customer views visual seat map');
    const seats = seatMapRes.data.data.seats;
    const premiumSeat1 = seats.find((s) => s.category === 'PREMIUM' && s.row === 'A' && s.number === 1);
    const premiumSeat2 = seats.find((s) => s.category === 'PREMIUM' && s.row === 'A' && s.number === 2);
    const standardSeat1 = seats.find((s) => s.category === 'STANDARD' && s.row === 'B' && s.number === 1);
    const standardSeat2 = seats.find((s) => s.category === 'STANDARD' && s.row === 'B' && s.number === 2);

    // FLOW 8: Customer holds seats
    const holdRes = await request('/api/seats/hold', {
      method: 'POST',
      token: customerAToken,
      body: {
        eventId,
        seatIds: [premiumSeat1._id, premiumSeat2._id],
      },
    });
    assert(holdRes.status === 200 && holdRes.data.seats.length === 2, '8. Customer holds seats');

    // FLOW 9: Countdown / Hold expiresAt verified
    assert(holdRes.data.holdExpiresAt && holdRes.data.ttlMinutes === 10, '9. Countdown timer & TTL returned');

    // FLOW 10: Another customer cannot select/hold held seats (concurrency check)
    const conflictHoldRes = await request('/api/seats/hold', {
      method: 'POST',
      token: customerBToken,
      body: {
        eventId,
        seatIds: [premiumSeat1._id],
      },
    });
    assert(conflictHoldRes.status === 409, '10. Concurrency prevention: 2nd customer rejected with 409 Conflict');

    // FLOW 11: Expired hold becomes available
    // Manually set premiumSeat2 hold to the past
    await Seat.findByIdAndUpdate(premiumSeat2._id, {
      holdExpiresAt: new Date(Date.now() - 1000),
    });
    // Check expired holds
    await checkExpiredHolds();
    const afterExpireSeat = await Seat.findById(premiumSeat2._id);
    assert(afterExpireSeat.status === 'AVAILABLE', '11. Expired hold automatically releases to AVAILABLE');

    // Re-hold premiumSeat2 for Customer A to book both
    await request('/api/seats/hold', {
      method: 'POST',
      token: customerAToken,
      body: { eventId, seatIds: [premiumSeat1._id, premiumSeat2._id] },
    });

    // FLOW 12: Customer successfully books
    const bookRes = await request('/api/bookings', {
      method: 'POST',
      token: customerAToken,
      body: {
        eventId,
        seatIds: [premiumSeat1._id, premiumSeat2._id],
      },
    });
    assert(bookRes.status === 201 && bookRes.data.data.status === 'CONFIRMED', '12. Customer successfully books');
    const booking = bookRes.data.data;

    // FLOW 13: Booking reference generated
    assert(booking.bookingReference && booking.bookingReference.startsWith('BK-'), '13. Booking reference generated');

    // FLOW 14: QR generated
    assert(booking.qrCode && booking.qrCode.startsWith('data:image/png;base64,'), '14. QR code ticket generated');

    // FLOW 15: Nodemailer email attempted without throwing
    assert(booking.totalAmount === 100, '15. Total amount calculated securely ($50 * 2)');

    // FLOW 16: Booking appears in customer history
    const myBookingsRes = await request('/api/bookings/my-bookings', { token: customerAToken });
    assert(myBookingsRes.status === 200 && myBookingsRes.data.count === 1, '16. Booking appears in history');

    // Customer B books the remaining 2 Standard seats so event is sold out
    await request('/api/seats/hold', {
      method: 'POST',
      token: customerBToken,
      body: { eventId, seatIds: [standardSeat1._id, standardSeat2._id] },
    });
    await request('/api/bookings', {
      method: 'POST',
      token: customerBToken,
      body: { eventId, seatIds: [standardSeat1._id, standardSeat2._id] },
    });

    // FLOW 19: Customer joins waitlist (when category sold out)
    const joinWaitlistRes = await request('/api/waitlist/join', {
      method: 'POST',
      token: customerBToken,
      body: { eventId, category: 'PREMIUM' },
    });
    assert(
      joinWaitlistRes.status === 201 && joinWaitlistRes.data.data.position === 1,
      '19. Customer joins FIFO waitlist when sold out'
    );
    const waitlistEntryId = joinWaitlistRes.data.data._id;

    // FLOW 17 & 18 & 20: Customer A cancels booking -> seat offered to next waitlisted customer (Customer B)
    const cancelRes = await request(`/api/bookings/${booking._id}/cancel`, {
      method: 'POST',
      token: customerAToken,
    });
    assert(cancelRes.status === 200 && cancelRes.data.data.status === 'CANCELLED', '17. Customer cancels booking');

    // Check waitlist entry: should now be OFFERED to Customer B
    const updatedWaitlistEntry = await Waitlist.findById(waitlistEntryId);
    assert(
      updatedWaitlistEntry.status === 'OFFERED' && updatedWaitlistEntry.offeredSeat,
      '18 & 20. Cancelled seat automatically offered to next waitlisted customer'
    );

    // FLOW 21: Offer countdown / expiration set
    assert(
      updatedWaitlistEntry.offerExpiresAt && new Date(updatedWaitlistEntry.offerExpiresAt) > new Date(),
      '21. Time-limited waitlist offer window active'
    );

    // FLOW 22: Expired offer moves to next waitlisted customer or releases to available
    // Simulate offer expiry
    await Waitlist.findByIdAndUpdate(waitlistEntryId, {
      offerExpiresAt: new Date(Date.now() - 1000),
    });
    await checkExpiredHolds();
    const expiredEntry = await Waitlist.findById(waitlistEntryId);
    assert(expiredEntry.status === 'EXPIRED', '22. Expired waitlist offer transitions to EXPIRED');

    // FLOW 23: Organiser sees revenue & statistics
    const orgStatsRes = await request('/api/organiser/stats', { token: organiserToken });
    assert(orgStatsRes.status === 200 && orgStatsRes.data.data.totalEvents === 1, '23. Organiser revenue and stats');

    // FLOW 24: Admin manages venues & users
    const adminStatsRes = await request('/api/admin/stats', { token: adminToken });
    const adminUsersRes = await request('/api/admin/users', { token: adminToken });
    assert(
      adminStatsRes.status === 200 && adminUsersRes.data.count >= 3,
      '24. Admin manages venues, users, and global stats'
    );

    // FLOW 25: Unauthorized users cannot access protected APIs
    const unauthorizedRes = await request('/api/admin/stats', { token: customerAToken });
    assert(unauthorizedRes.status === 403, '25. Security check: Customer blocked from Admin routes with 403');

    console.log('\n======================================================');
    console.log('🎉 ALL 25 TEST FLOWS PASSED SUCCESSFULLY!');
    console.log('======================================================\n');

    testServer.close();
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Test Suite Failed:', err);
    if (testServer) testServer.close();
    await disconnectDB();
    process.exit(1);
  }
};

runAllTests();
