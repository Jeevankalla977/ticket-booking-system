# Ticket Booking System - API Documentation

Base URL: `http://localhost:5000/api`

---

## Authentication (`/api/auth`)

### 1. Register User
- **Method:** `POST /api/auth/register`
- **Access:** Public
- **Body:**
  ```json
  {
    "name": "Alice Johnson",
    "email": "alice@ticketbooking.com",
    "password": "password123",
    "role": "CUSTOMER"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6...",
    "user": {
      "id": "664c1234abcd...",
      "name": "Alice Johnson",
      "email": "alice@ticketbooking.com",
      "role": "CUSTOMER"
    }
  }
  ```

### 2. Login User
- **Method:** `POST /api/auth/login`
- **Access:** Public
- **Body:**
  ```json
  {
    "email": "admin@ticketbooking.com",
    "password": "password123"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6...",
    "user": {
      "id": "664c9876efgh...",
      "name": "System Administrator",
      "email": "admin@ticketbooking.com",
      "role": "ADMIN"
    }
  }
  ```

### 3. Get Current User Profile
- **Method:** `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Access:** Private

---

## Venues (`/api/venues`)

### 1. List All Venues
- **Method:** `GET /api/venues`
- **Access:** Public

### 2. Create Venue with Seat Layout
- **Method:** `POST /api/venues`
- **Headers:** `Authorization: Bearer <admin_token>`
- **Access:** Private (Admin only)
- **Body:**
  ```json
  {
    "name": "Grand Royal Cinema",
    "city": "New York",
    "address": "742 Broadway Avenue",
    "seatLayout": [
      { "row": "A", "seatCount": 6, "category": "PREMIUM" },
      { "row": "B", "seatCount": 6, "category": "PREMIUM" },
      { "row": "C", "seatCount": 8, "category": "STANDARD" },
      { "row": "D", "seatCount": 8, "category": "STANDARD" }
    ]
  }
  ```

---

## Events (`/api/events`)

### 1. List / Filter Events
- **Method:** `GET /api/events?type=MOVIE&city=New%20York&search=Interstellar`
- **Access:** Public

### 2. Get Single Event Details
- **Method:** `GET /api/events/:id`
- **Access:** Public

### 3. Create Event (Auto-generates Seats from Venue)
- **Method:** `POST /api/events`
- **Headers:** `Authorization: Bearer <token>`
- **Access:** Private (Organiser / Admin)
- **Body:**
  ```json
  {
    "title": "Interstellar: 10th Anniversary IMAX",
    "description": "Christopher Nolan's space epic in IMAX",
    "type": "MOVIE",
    "venueId": "664c1111venue...",
    "date": "2026-09-15",
    "time": "19:30",
    "premiumPrice": 25,
    "standardPrice": 15,
    "posterUrl": "https://example.com/poster.jpg"
  }
  ```

---

## Seats & Real-Time Holds (`/api/seats`)

### 1. Get Event Seats Map
- **Method:** `GET /api/seats/event/:eventId`
- **Access:** Public

### 2. Hold Seats (Atomic Concurrency Reservation)
- **Method:** `POST /api/seats/hold`
- **Headers:** `Authorization: Bearer <token>`
- **Access:** Private (Authenticated Customer)
- **Body:**
  ```json
  {
    "eventId": "664c2222event...",
    "seatIds": ["664c3333seat1...", "664c3333seat2..."]
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Seats held successfully for 10 minutes",
    "holdExpiresAt": "2026-08-24T18:30:00.000Z",
    "ttlMinutes": 10,
    "seats": [ ... ]
  }
  ```
- **Response (409 Conflict):**
  ```json
  {
    "success": false,
    "message": "One or more selected seats are no longer available or currently held by another user. Please choose different seats.",
    "conflictSeatId": "664c3333seat1..."
  }
  ```

### 3. Release Seats
- **Method:** `POST /api/seats/release`
- **Headers:** `Authorization: Bearer <token>`
- **Body:**
  ```json
  {
    "eventId": "664c2222event...",
    "seatIds": ["664c3333seat1..."]
  }
  ```

---

## Bookings & Tickets (`/api/bookings`)

### 1. Confirm Booking
- **Method:** `POST /api/bookings`
- **Headers:** `Authorization: Bearer <token>`
- **Access:** Private
- **Body:**
  ```json
  {
    "eventId": "664c2222event...",
    "seatIds": ["664c3333seat1...", "664c3333seat2..."]
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Booking confirmed successfully",
    "data": {
      "bookingReference": "BK-LR64H9-9F8C",
      "totalAmount": 50,
      "status": "CONFIRMED",
      "qrCode": "data:image/png;base64,...",
      "seats": [ ... ]
    }
  }
  ```

### 2. View My Bookings History
- **Method:** `GET /api/bookings/my-bookings`
- **Headers:** `Authorization: Bearer <token>`
- **Access:** Private

### 3. Get Booking by Reference
- **Method:** `GET /api/bookings/reference/:reference`
- **Headers:** `Authorization: Bearer <token>`

### 4. Cancel Booking
- **Method:** `POST /api/bookings/:id/cancel`
- **Headers:** `Authorization: Bearer <token>`

---

## Waitlist Management (`/api/waitlist`)

### 1. Join Waitlist (FIFO Queue)
- **Method:** `POST /api/waitlist/join`
- **Headers:** `Authorization: Bearer <token>`
- **Body:**
  ```json
  {
    "eventId": "664c2222event...",
    "category": "PREMIUM"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Successfully joined waitlist for PREMIUM seats. Your queue position is #1.",
    "data": {
      "position": 1,
      "status": "WAITING"
    }
  }
  ```

### 2. View My Waitlists & Active Offers
- **Method:** `GET /api/waitlist/my-waitlist`
- **Headers:** `Authorization: Bearer <token>`

### 3. Leave / Cancel Waitlist
- **Method:** `POST /api/waitlist/:id/leave`
- **Headers:** `Authorization: Bearer <token>`

---

## Organiser & Admin Endpoints

- `GET /api/organiser/stats` - Organiser revenue, tickets sold, and event breakdown.
- `GET /api/organiser/bookings` - List all customer bookings across organiser events.
- `GET /api/admin/stats` - System-wide volume, revenue, user counts.
- `GET /api/admin/users` - List all users.
- `PUT /api/admin/users/:id/role` - Update user permission role.
- `GET /api/admin/bookings` - Global booking audit trail.
