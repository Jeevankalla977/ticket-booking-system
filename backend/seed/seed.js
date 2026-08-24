require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');

const User = require('../models/User');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Seat = require('../models/Seat');
const Booking = require('../models/Booking');
const Waitlist = require('../models/Waitlist');

const seedData = async () => {
  try {
    await connectDB();
    console.log('Seeding demo database...');

    // Clear existing data
    await Promise.all([
      User.deleteMany(),
      Venue.deleteMany(),
      Event.deleteMany(),
      Seat.deleteMany(),
      Booking.deleteMany(),
      Waitlist.deleteMany(),
    ]);
    console.log('Cleared existing collections.');

    // 1. Create Users
    const admin = await User.create({
      name: 'System Administrator',
      email: 'admin@ticketbooking.com',
      password: 'password123',
      role: 'ADMIN',
    });

    const organiser = await User.create({
      name: 'Prime Events Organiser',
      email: 'organiser@ticketbooking.com',
      password: 'password123',
      role: 'ORGANISER',
    });

    const customer1 = await User.create({
      name: 'Alice Johnson',
      email: 'alice@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    const customer2 = await User.create({
      name: 'Bob Smith',
      email: 'bob@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    console.log('Users created successfully.');

    // 2. Create Venues
    const venue1 = await Venue.create({
      name: 'Grand Royal Cinema',
      city: 'New York',
      address: '742 Broadway Avenue, Manhattan',
      capacity: 28,
      seatLayout: [
        { row: 'A', seatCount: 6, category: 'PREMIUM' },
        { row: 'B', seatCount: 6, category: 'PREMIUM' },
        { row: 'C', seatCount: 8, category: 'STANDARD' },
        { row: 'D', seatCount: 8, category: 'STANDARD' },
      ],
      createdBy: admin._id,
    });

    const venue2 = await Venue.create({
      name: 'Skyline Arena',
      city: 'Los Angeles',
      address: '100 Olympic Boulevard, Downtown LA',
      capacity: 40,
      seatLayout: [
        { row: 'A', seatCount: 6, category: 'PREMIUM' },
        { row: 'B', seatCount: 6, category: 'PREMIUM' },
        { row: 'C', seatCount: 7, category: 'STANDARD' },
        { row: 'D', seatCount: 7, category: 'STANDARD' },
        { row: 'E', seatCount: 7, category: 'STANDARD' },
        { row: 'F', seatCount: 7, category: 'STANDARD' },
      ],
      createdBy: admin._id,
    });

    console.log('Venues created successfully.');

    // 3. Helper to create event + seats
    const createEventWithSeats = async (eventData, venue) => {
      const event = await Event.create({
        ...eventData,
        venue: venue._id,
        venueName: venue.name,
        venueCity: venue.city,
        createdBy: organiser._id,
      });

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

      await Seat.insertMany(seatDocs);
      return event;
    };

    // 4. Create Events
    const event1 = await createEventWithSeats(
      {
        title: 'Interstellar: 10th Anniversary IMAX Experience',
        description:
          'Experience Christopher Nolan epic masterpiece in stunning remastered IMAX with full 12-channel audio. A cinematic journey beyond the stars.',
        type: 'MOVIE',
        date: '2026-09-15',
        time: '19:30',
        premiumPrice: 25,
        standardPrice: 15,
        posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=60',
      },
      venue1
    );

    const event2 = await createEventWithSeats(
      {
        title: 'Coldplay - Music of the Spheres World Tour Live',
        description:
          'The sensational global phenomenon returns! Experience an unforgettable evening of anthems, LED wristband spectacles, and planet-friendly music.',
        type: 'CONCERT',
        date: '2026-10-02',
        time: '20:00',
        premiumPrice: 120,
        standardPrice: 65,
        posterUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&auto=format&fit=crop&q=60',
      },
      venue2
    );

    const event3 = await createEventWithSeats(
      {
        title: 'Cyberpunk 2099: Neo-Tokyo Premiere',
        description:
          'Exclusive early screening with Q&A session from the visionary director. Free futuristic posters for all attendees in premium rows!',
        type: 'MOVIE',
        date: '2026-09-20',
        time: '21:00',
        premiumPrice: 22,
        standardPrice: 14,
        posterUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=800&auto=format&fit=crop&q=60',
      },
      venue1
    );

    console.log('Events and seats created successfully:');
    console.log(`- ${event1.title}`);
    console.log(`- ${event2.title}`);
    console.log(`- ${event3.title}`);

    console.log('\n===========================================');
    console.log('DEMO ACCOUNTS READY:');
    console.log('1. Admin:     admin@ticketbooking.com     / password123');
    console.log('2. Organiser: organiser@ticketbooking.com / password123');
    console.log('3. Customer:  alice@ticketbooking.com     / password123');
    console.log('4. Customer:  bob@ticketbooking.com       / password123');
    console.log('===========================================\n');

    await disconnectDB();
    console.log('Seed completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding data:', err);
    process.exit(1);
  }
};

seedData();
