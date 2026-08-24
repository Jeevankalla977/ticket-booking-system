# Ticket Booking System (TicketVerse)

A complete, production-ready full-stack **Ticket Booking System** built with **React + Vite**, **Node.js + Express**, **MongoDB**, **Socket.IO**, **Nodemailer**, and **QRCode**.

Designed for high-concurrency ticket sales with mathematical race-condition prevention, atomic seat holds with countdown timers, real-time WebSocket seat synchronization, digital QR entry passes, and automated FIFO waitlist reassignment upon cancellation.

---

## 🌟 Key Features

### 1. Role-Based Access Control (RBAC)
- **Customer**: Browse events with live filters, interactive visual seat map, atomic seat holds, checkout, booking history, booking cancellation, digital QR tickets, FIFO waitlist when sold out.
- **Organiser**: Dashboard with revenue metrics, ticket sales volume, event creator with venue seat templates, event management.
- **Admin**: System-wide analytics, CRUD venues with custom row-by-row seat category layouts, manage all platform events, users, and booking audit logs.

### 2. Concurrency & Seat Hold Engine
- **Atomic Concurrency**: Eliminates race conditions via atomic MongoDB filter mutations (`$or: [{ status: 'AVAILABLE' }, { status: 'HELD', holdExpiresAt: { $lte: now } }]`).
- **Conflict Handling**: Simultaneous claims by two users result in an instant `409 Conflict` and automatic batch rollback for the conflicting party.
- **Configurable TTL**: Defaults to 10 minutes (`SEAT_HOLD_TTL_MINUTES=10`).
- **Live Countdown Timer**: Frontend visual timer with automated expiration cleanup and background worker.

### 3. Real-Time Socket.IO Updates
- Instantaneous seat status broadcasts (`AVAILABLE` ↔ `HELD` ↔ `BOOKED`) pushed to all users currently viewing an event room without page refreshing.

### 4. FIFO Waitlist & Cascading Reassignment
- When a seat category is sold out, users can join a FIFO queue.
- When an existing booking is cancelled, the released seat is **automatically offered** to the #1 waitlisted customer with a 5-minute time-limited claim window (`WAITLIST_OFFER_MINUTES=5`).
- If an offer expires, it automatically cascades to the next waiting customer.

### 5. Digital QR Code Tickets & Nodemailer Notifications
- Unique cryptographic booking references (e.g. `BK-893041-A9F`).
- Scannable QR code generated using `qrcode` library on ticket presentation and confirmation emails.
- Asynchronous Nodemailer dispatch (handles offline/dev test accounts gracefully without failing bookings).

---

## 🚀 Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, React Router 6, Socket.IO Client, Axios, Modern Responsive CSS |
| **Backend** | Node.js, Express, Socket.IO, JWT, bcryptjs, Nodemailer, QRCode |
| **Database** | MongoDB (Mongoose) + Embedded `mongodb-memory-server` fallback |
| **Testing** | Automated 25-flow End-to-End Test Suite |

---

## 🔑 Demo Login Credentials

The database seeder automatically configures the following test accounts (Password for all: `password123`):

| Role | Email | Password | Quick Switcher |
|---|---|---|---|
| **Admin** | `admin@ticketbooking.com` | `password123` | Click **⚡ Demo Accounts** in Navbar |
| **Organiser** | `organiser@ticketbooking.com` | `password123` | Click **⚡ Demo Accounts** in Navbar |
| **Customer A** | `alice@ticketbooking.com` | `password123` | Click **⚡ Demo Accounts** in Navbar |
| **Customer B** | `bob@ticketbooking.com` | `password123` | Click **⚡ Demo Accounts** in Navbar |

---

## 🛠️ Quick Start Instructions

### Prerequisites
- **Node.js** (v18 or higher)
- **npm** (v9 or higher)
- *Optional:* Local MongoDB instance (The backend includes an automatic embedded in-memory MongoDB fallback if a local MongoDB service is not running!)

---

### Step 1: Install Dependencies

Open two terminal windows (or run sequentially):

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

---

### Step 2: Seed Demo Data

Populate the database with demo venues, events, seat layouts, and users:

```bash
cd backend
npm run seed
```

---

### Step 3: Run the Application

#### Option A: Start Backend Server
```bash
cd backend
npm start
# Server runs on http://localhost:5000
```

#### Option B: Start Frontend Development Server
```bash
cd frontend
npm run dev
# Frontend runs on http://localhost:5173
```

Now open **http://localhost:5173** in your browser!

---

### Step 4: Run Automated Verification Tests

To run the automated E2E test covering all 25 critical flows:

```bash
cd backend
npm test
```

---

## ⚙️ Environment Variables

Create `.env` inside `backend/` (or copy `.env.example`):

```env
# Server Port
PORT=5000

# MongoDB URI (Falls back to embedded in-memory Mongo if unavailable)
MONGODB_URI=mongodb://127.0.0.1:27017/ticket_booking_db

# Authentication
JWT_SECRET=supersecretjwtkey_change_in_production_123456
JWT_EXPIRES_IN=7d

# Seat System Configuration
SEAT_HOLD_TTL_MINUTES=10
WAITLIST_OFFER_MINUTES=5

# Nodemailer Email Configuration (Uses Ethereal email test account by default)
EMAIL_HOST=smtp.ethereal.email
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASSWORD=
EMAIL_FROM="Ticket Booking System" <no-reply@ticketbooking.com>

# Frontend URL
FRONTEND_URL=http://localhost:5173
```

---

## 📁 Project Directory Structure

```
ticket-booking-system/
├── backend/
│   ├── config/
│   │   ├── db.js                 # MongoDB connection & MemoryServer fallback
│   │   └── mailer.js             # Nodemailer configuration
│   ├── controllers/
│   │   ├── adminController.js     # Admin oversight & permissions
│   │   ├── authController.js      # JWT authentication & registration
│   │   ├── bookingController.js   # Atomic booking & cancellation
│   │   ├── eventController.js     # Event browsing & seat generation
│   │   ├── organiserController.js # Organiser analytics & revenue
│   │   ├── seatController.js      # Atomic holds & seat matrix
│   │   ├── venueController.js     # Venue & seat layout management
│   │   └── waitlistController.js  # FIFO waitlist & claims
│   ├── middleware/
│   │   ├── auth.js               # JWT guard & role authorization
│   │   └── errorHandler.js       # Centralized error handler
│   ├── models/
│   │   ├── Booking.js
│   │   ├── Event.js
│   │   ├── Seat.js
│   │   ├── User.js
│   │   ├── Venue.js
│   │   └── Waitlist.js
│   ├── routes/                   # Express API routes
│   ├── services/
│   │   ├── emailService.js       # Nodemailer templates
│   │   ├── holdManager.js        # Background TTL cleanup & waitlist cascade
│   │   └── qrService.js          # QR code generation
│   ├── seed/
│   │   └── seed.js               # Demo data seeder
│   ├── tests/
│   │   └── test-all-flows.js     # Automated 25-flow test suite
│   ├── server.js                 # Express & Socket.IO server
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CountdownTimer.jsx # Live MM:SS hold timer
│   │   │   ├── Footer.jsx
│   │   │   ├── Navbar.jsx         # Navigation & 1-click demo switcher
│   │   │   ├── ProtectedRoute.jsx # Role-based route guard
│   │   │   ├── SeatMap.jsx        # Visual interactive seat map with Screen
│   │   │   └── Toast.jsx          # Notification manager
│   │   ├── context/
│   │   │   ├── AuthContext.jsx    # Auth state & helper roles
│   │   │   └── SocketContext.jsx  # Real-time WebSocket connection
│   │   ├── pages/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── Checkout.jsx
│   │   │   ├── EventDetails.jsx
│   │   │   ├── Events.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── MyBookings.jsx
│   │   │   ├── OrganiserDashboard.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── SeatSelection.jsx
│   │   │   ├── TicketView.jsx
│   │   │   └── WaitlistPage.jsx
│   │   ├── services/
│   │   │   └── api.js             # Axios client with interceptors
│   │   ├── App.jsx
│   │   ├── index.css              # Modern responsive CSS design system
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── docs/
│   ├── API.md                     # Complete REST API documentation
│   └── SYSTEM_DESIGN.md           # System design & concurrency writeup
├── README.md
└── .env.example
```

---

## 📚 Documentation Links
- [API Documentation](file:///c:/Users/SAMSUNG/OneDrive/Desktop/ticket-booking-system/docs/API.md)
- [System Design Document](file:///c:/Users/SAMSUNG/OneDrive/Desktop/ticket-booking-system/docs/SYSTEM_DESIGN.md)
