import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';

const OrganiserDashboard = () => {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'MOVIE',
    venueId: '',
    date: '',
    time: '',
    premiumPrice: '',
    standardPrice: '',
    posterUrl: '',
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, venuesRes, bookingsRes] = await Promise.all([
        api.get('/organiser/stats'),
        api.get('/venues'),
        api.get('/organiser/bookings'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (venuesRes.data.success) setVenues(venuesRes.data.data);
      if (bookingsRes.data.success) setBookings(bookingsRes.data.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.venueId || !formData.date || !formData.time || !formData.premiumPrice || !formData.standardPrice) {
      showToast('Please complete all required fields', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/events', formData);
      if (res.data.success) {
        showToast(`Event created successfully with ${res.data.seatCount} generated seats!`, 'success');
        setShowCreateModal(false);
        setFormData({
          title: '',
          description: '',
          type: 'MOVIE',
          venueId: '',
          date: '',
          time: '',
          premiumPrice: '',
          standardPrice: '',
          posterUrl: '',
        });
        await fetchData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (eventId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? Associated seats will also be removed.`)) return;

    try {
      const res = await api.delete(`/events/${eventId}`);
      if (res.data.success) {
        showToast('Event deleted successfully', 'success');
        await fetchData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading Organiser analytics...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1140px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem' }}>Organiser Portal</h1>
          <p style={{ color: 'var(--text-muted)' }}>Manage your movie and concert events, view bookings, and track ticket revenue.</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary" style={{ padding: '10px 22px' }}>
          + Create New Event
        </button>
      </div>

      {/* KPI Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Total Events
          </span>
          <p style={{ fontSize: '2rem', fontWeight: 800, marginTop: '4px' }}>{stats?.totalEvents || 0}</p>
        </div>

        <div className="card" style={{ borderLeft: '4px solid var(--accent-green)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Tickets Sold
          </span>
          <p style={{ fontSize: '2rem', fontWeight: 800, marginTop: '4px', color: '#10b981' }}>
            {stats?.totalTicketsSold || 0}
          </p>
        </div>

        <div className="card" style={{ borderLeft: '4px solid var(--accent-amber)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Total Revenue
          </span>
          <p style={{ fontSize: '2rem', fontWeight: 800, marginTop: '4px', color: '#fbbf24' }}>
            ${stats?.totalRevenue || 0}
          </p>
        </div>
      </div>

      {/* Events Table */}
      <div className="card" style={{ marginBottom: '32px' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>My Events & Performance</h3>

        {stats?.events?.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '30px' }}>
            No events created yet. Click "+ Create New Event" to publish your first show!
          </p>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Event Title</th>
                  <th>Type</th>
                  <th>Venue</th>
                  <th>Date & Time</th>
                  <th>Capacity</th>
                  <th>Tickets Sold</th>
                  <th>Revenue</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stats?.events?.map((ev) => (
                  <tr key={ev.eventId}>
                    <td style={{ fontWeight: 700 }}>{ev.title}</td>
                    <td>
                      <span className="role-tag role-ORGANISER">{ev.type}</span>
                    </td>
                    <td>{ev.venueName}</td>
                    <td>{ev.date} @ {ev.time}</td>
                    <td>{ev.totalSeats} seats</td>
                    <td style={{ color: '#10b981', fontWeight: 700 }}>{ev.ticketsSold}</td>
                    <td style={{ color: '#fbbf24', fontWeight: 800 }}>${ev.revenue}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => handleDeleteEvent(ev.eventId, ev.title)}
                        className="btn btn-danger"
                        style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Bookings Table */}
      <div className="card">
        <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Recent Customer Bookings</h3>
        {bookings.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '30px' }}>No bookings placed yet.</p>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Customer</th>
                  <th>Event</th>
                  <th>Seats</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b._id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary)' }}>
                      {b.bookingReference}
                    </td>
                    <td>{b.user?.name} ({b.user?.email})</td>
                    <td>{b.event?.title}</td>
                    <td>{b.seats.map((s) => `${s.row}${s.number}`).join(', ')}</td>
                    <td style={{ fontWeight: 700 }}>${b.totalAmount}</td>
                    <td>
                      <span className={`role-tag ${b.status === 'CONFIRMED' ? 'role-CUSTOMER' : 'role-ADMIN'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>
                      {new Date(b.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Event Modal */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '650px',
              maxHeight: '90vh',
              overflowY: 'auto',
              border: '1px solid var(--border-light)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '1.4rem' }}>Create New Event</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: '1.2rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEvent}>
              <div className="form-group">
                <label>Event Title *</label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Oppenheimer 70mm Special Screening"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label>Description *</label>
                <textarea
                  name="description"
                  required
                  rows="3"
                  placeholder="Synopsis or concert artist details..."
                  value={formData.description}
                  onChange={handleInputChange}
                  className="form-control"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Event Type *</label>
                  <select name="type" value={formData.type} onChange={handleInputChange} className="form-control">
                    <option value="MOVIE">🎬 Movie</option>
                    <option value="CONCERT">🎸 Concert</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Venue (Seat Template) *</label>
                  <select name="venueId" required value={formData.venueId} onChange={handleInputChange} className="form-control">
                    <option value="">-- Select Venue --</option>
                    {venues.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name} ({v.city} - {v.capacity} seats)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Date *</label>
                  <input
                    type="date"
                    name="date"
                    required
                    value={formData.date}
                    onChange={handleInputChange}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label>Time *</label>
                  <input
                    type="time"
                    name="time"
                    required
                    value={formData.time}
                    onChange={handleInputChange}
                    className="form-control"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Premium Seat Price ($) *</label>
                  <input
                    type="number"
                    name="premiumPrice"
                    required
                    min="0"
                    placeholder="e.g. 35"
                    value={formData.premiumPrice}
                    onChange={handleInputChange}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label>Standard Seat Price ($) *</label>
                  <input
                    type="number"
                    name="standardPrice"
                    required
                    min="0"
                    placeholder="e.g. 20"
                    value={formData.standardPrice}
                    onChange={handleInputChange}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Poster Image URL (Optional)</label>
                <input
                  type="url"
                  name="posterUrl"
                  placeholder="https://images.unsplash.com/..."
                  value={formData.posterUrl}
                  onChange={handleInputChange}
                  className="form-control"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? 'Generating Event & Seats...' : 'Publish Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganiserDashboard;
