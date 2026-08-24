import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';

const AdminDashboard = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('venues');
  const [stats, setStats] = useState(null);
  const [venues, setVenues] = useState([]);
  const [events, setEvents] = useState([]);
  const [users, setUsers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Venue form modal state
  const [showVenueModal, setShowVenueModal] = useState(false);
  const [venueForm, setVenueForm] = useState({
    name: '',
    city: '',
    address: '',
    seatLayout: [
      { row: 'A', seatCount: 6, category: 'PREMIUM' },
      { row: 'B', seatCount: 6, category: 'PREMIUM' },
      { row: 'C', seatCount: 8, category: 'STANDARD' },
      { row: 'D', seatCount: 8, category: 'STANDARD' },
    ],
  });

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [statsRes, venuesRes, eventsRes, usersRes, bookingsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/venues'),
        api.get('/events'),
        api.get('/admin/users'),
        api.get('/admin/bookings'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (venuesRes.data.success) setVenues(venuesRes.data.data);
      if (eventsRes.data.success) setEvents(eventsRes.data.data);
      if (usersRes.data.success) setUsers(usersRes.data.data);
      if (bookingsRes.data.success) setBookings(bookingsRes.data.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleAddRow = () => {
    const nextRowLetter = String.fromCharCode(65 + venueForm.seatLayout.length);
    setVenueForm({
      ...venueForm,
      seatLayout: [
        ...venueForm.seatLayout,
        { row: nextRowLetter, seatCount: 8, category: 'STANDARD' },
      ],
    });
  };

  const handleRemoveRow = (index) => {
    const updated = venueForm.seatLayout.filter((_, idx) => idx !== index);
    setVenueForm({ ...venueForm, seatLayout: updated });
  };

  const handleRowChange = (index, field, value) => {
    const updated = [...venueForm.seatLayout];
    updated[index][field] = field === 'seatCount' ? Number(value) : value;
    setVenueForm({ ...venueForm, seatLayout: updated });
  };

  const handleCreateVenue = async (e) => {
    e.preventDefault();
    if (!venueForm.name || !venueForm.city || !venueForm.address) {
      showToast('Please enter all venue fields', 'warning');
      return;
    }

    try {
      const res = await api.post('/venues', venueForm);
      if (res.data.success) {
        showToast('Venue created successfully!', 'success');
        setShowVenueModal(false);
        setVenueForm({
          name: '',
          city: '',
          address: '',
          seatLayout: [
            { row: 'A', seatCount: 6, category: 'PREMIUM' },
            { row: 'B', seatCount: 6, category: 'PREMIUM' },
            { row: 'C', seatCount: 8, category: 'STANDARD' },
            { row: 'D', seatCount: 8, category: 'STANDARD' },
          ],
        });
        await fetchAdminData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteVenue = async (venueId, name) => {
    if (!window.confirm(`Are you sure you want to delete venue "${name}"?`)) return;

    try {
      const res = await api.delete(`/venues/${venueId}`);
      if (res.data.success) {
        showToast('Venue deleted successfully', 'success');
        await fetchAdminData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateRole = async (userId, newRole) => {
    try {
      const res = await api.put(`/admin/users/${userId}/role`, { role: newRole });
      if (res.data.success) {
        showToast('User role updated successfully', 'success');
        await fetchAdminData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteEvent = async (eventId, title) => {
    if (!window.confirm(`Delete event "${title}"?`)) return;
    try {
      const res = await api.delete(`/events/${eventId}`);
      if (res.data.success) {
        showToast('Event deleted', 'success');
        await fetchAdminData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading Admin oversight controls...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1140px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '2.2rem' }}>Admin Control Center</h1>
        <p style={{ color: 'var(--text-muted)' }}>System oversight, venue seating layout configuration, and user permissions.</p>
      </div>

      {/* KPI Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        <div className="card" style={{ borderLeft: '4px solid #6366f1' }}>
          <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Users</span>
          <p style={{ fontSize: '1.8rem', fontWeight: 800 }}>{stats?.totalUsers || 0}</p>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Venues</span>
          <p style={{ fontSize: '1.8rem', fontWeight: 800 }}>{stats?.totalVenues || 0}</p>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #ec4899' }}>
          <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Events</span>
          <p style={{ fontSize: '1.8rem', fontWeight: 800 }}>{stats?.totalEvents || 0}</p>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #10b981' }}>
          <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Bookings</span>
          <p style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>{stats?.totalBookings || 0}</p>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Platform Volume</span>
          <p style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fbbf24' }}>${stats?.totalRevenue || 0}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px' }}>
        {[
          { id: 'venues', label: '🏛️ Manage Venues' },
          { id: 'events', label: '🎬 All Events' },
          { id: 'users', label: '👥 User Accounts' },
          { id: 'bookings', label: '📋 All Bookings' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              background: 'transparent',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : 'none',
              color: activeTab === tab.id ? '#ffffff' : 'var(--text-muted)',
              fontWeight: 600,
              fontSize: '0.95rem',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VENUES */}
      {activeTab === 'venues' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.3rem' }}>Registered Venues & Seating Layouts</h3>
            <button onClick={() => setShowVenueModal(true)} className="btn btn-primary">
              + Define New Venue
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
            {venues.map((v) => (
              <div key={v._id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontSize: '1.2rem' }}>{v.name}</h4>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      📍 {v.city} • {v.address}
                    </p>
                  </div>
                  <span className="role-tag role-CUSTOMER">{v.capacity} Seats</span>
                </div>

                <div style={{ marginTop: '16px', background: 'var(--bg-input)', padding: '10px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block', marginBottom: '4px' }}>
                    Seat Layout Configuration
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {v.seatLayout?.map((row, idx) => (
                      <span
                        key={idx}
                        style={{
                          background: 'var(--bg-card)',
                          fontSize: '0.75rem',
                          padding: '3px 6px',
                          borderRadius: '4px',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        Row {row.row}: {row.seatCount} seats ({row.category})
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button
                    onClick={() => handleDeleteVenue(v._id, v.name)}
                    className="btn btn-danger"
                    style={{ padding: '4px 12px', fontSize: '0.8rem' }}
                  >
                    Delete Venue
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: EVENTS */}
      {activeTab === 'events' && (
        <div className="card">
          <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>System Events</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Type</th>
                  <th>Venue</th>
                  <th>Date & Time</th>
                  <th>Prices</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev._id}>
                    <td style={{ fontWeight: 700 }}>{ev.title}</td>
                    <td><span className="role-tag role-ORGANISER">{ev.type}</span></td>
                    <td>{ev.venueName} ({ev.venueCity})</td>
                    <td>{ev.date} @ {ev.time}</td>
                    <td>Prem: ${ev.premiumPrice} / Std: ${ev.standardPrice}</td>
                    <td><span className="role-tag role-CUSTOMER">{ev.status}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => handleDeleteEvent(ev._id, ev.title)}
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
        </div>
      )}

      {/* TAB 3: USERS */}
      {activeTab === 'users' && (
        <div className="card">
          <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Registered Accounts</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                  <th>Change Permission</th>
                  <th>Joined Date</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 700 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className={`role-tag role-${u.role}`}>{u.role}</span></td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateRole(u._id, e.target.value)}
                        className="form-control"
                        style={{ padding: '4px 8px', fontSize: '0.85rem' }}
                      >
                        <option value="CUSTOMER">CUSTOMER</option>
                        <option value="ORGANISER">ORGANISER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BOOKINGS */}
      {activeTab === 'bookings' && (
        <div className="card">
          <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Platform Bookings Ledger</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Booking Ref</th>
                  <th>Customer</th>
                  <th>Event</th>
                  <th>Seats</th>
                  <th>Total</th>
                  <th>Status</th>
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
                    <td>{b.seats?.map((s) => `${s.row}${s.number}`).join(', ')}</td>
                    <td style={{ fontWeight: 700 }}>${b.totalAmount}</td>
                    <td>
                      <span className={`role-tag ${b.status === 'CONFIRMED' ? 'role-CUSTOMER' : 'role-ADMIN'}`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Venue Modal */}
      {showVenueModal && (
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
          <div className="card" style={{ width: '100%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '1.4rem' }}>Define Venue & Seat Layout</h2>
              <button
                onClick={() => setShowVenueModal(false)}
                style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: '1.2rem' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateVenue}>
              <div className="form-group">
                <label>Venue Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Crown Cinema"
                  value={venueForm.name}
                  onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}
                  className="form-control"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>City *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chicago"
                    value={venueForm.city}
                    onChange={(e) => setVenueForm({ ...venueForm, city: e.target.value })}
                    className="form-control"
                  />
                </div>
                <div className="form-group">
                  <label>Address *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 123 Main St"
                    value={venueForm.address}
                    onChange={(e) => setVenueForm({ ...venueForm, address: e.target.value })}
                    className="form-control"
                  />
                </div>
              </div>

              {/* Layout Rows Config */}
              <div style={{ marginTop: '16px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontWeight: 700 }}>Seat Rows & Categories</label>
                  <button type="button" onClick={handleAddRow} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.8rem' }}>
                    + Add Row
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {venueForm.seatLayout.map((rowItem, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="text"
                        style={{ width: '60px' }}
                        value={rowItem.row}
                        onChange={(e) => handleRowChange(idx, 'row', e.target.value.toUpperCase())}
                        className="form-control"
                        placeholder="Row"
                      />
                      <input
                        type="number"
                        min="1"
                        max="50"
                        style={{ width: '90px' }}
                        value={rowItem.seatCount}
                        onChange={(e) => handleRowChange(idx, 'seatCount', e.target.value)}
                        className="form-control"
                        placeholder="Seats"
                      />
                      <select
                        value={rowItem.category}
                        onChange={(e) => handleRowChange(idx, 'category', e.target.value)}
                        className="form-control"
                        style={{ flex: 1 }}
                      >
                        <option value="PREMIUM">PREMIUM</option>
                        <option value="STANDARD">STANDARD</option>
                      </select>
                      {venueForm.seatLayout.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          className="btn btn-danger"
                          style={{ padding: '6px 10px' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" onClick={() => setShowVenueModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Venue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
