const User = require('../models/User');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Seat = require('../models/Seat');

const autoSeedIfEmpty = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      return;
    }

    console.log('Database is empty. Automatically initializing demo data...');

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

    await User.create({
      name: 'Alice Johnson',
      email: 'alice@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

    await User.create({
      name: 'Bob Smith',
      email: 'bob@ticketbooking.com',
      password: 'password123',
      role: 'CUSTOMER',
    });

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
    await createEventWithSeats(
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

    await createEventWithSeats(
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

    await createEventWithSeats(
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

    console.log('Demo data auto-seeded successfully.');
  } catch (err) {
    console.warn('Auto-seeding encountered non-fatal error:', err.message);
  }
};

module.exports = { autoSeedIfEmpty };
