import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useToast } from '../components/Toast';

const MyBookings = () => {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/bookings/my-bookings');
      if (res.data.success) {
        setBookings(res.data.data);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancelBooking = async (bookingId, bookingRef) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel booking ${bookingRef}? Your seats will be automatically offered to the next waitlisted customer or released.`
    );
    if (!confirmed) return;

    try {
      setCancellingId(bookingId);
      const res = await api.post(`/bookings/${bookingId}/cancel`);
      if (res.data.success) {
        showToast('Booking cancelled successfully', 'success');
        await fetchBookings();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading your booking history...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '2.1rem' }}>My Bookings & Tickets</h1>
          <p style={{ color: 'var(--text-muted)' }}>Manage your reservations and view your entry QR passes.</p>
        </div>
        <Link to="/events" className="btn btn-primary" style={{ padding: '8px 18px', fontSize: '0.9rem' }}>
          + Book More Events
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <span style={{ fontSize: '3rem', display: 'block', marginBottom: '12px' }}>🎟️</span>
          <h3 style={{ marginBottom: '8px' }}>No bookings found</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
            You haven't reserved any tickets yet. Explore upcoming movies and concerts!
          </p>
          <Link to="/events" className="btn btn-primary">
            Explore Events Now
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {bookings.map((b) => {
            const isCancelled = b.status === 'CANCELLED';
            return (
              <div
                key={b._id}
                className="card"
                style={{
                  borderLeft: isCancelled ? '4px solid #ef4444' : '4px solid #10b981',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '20px',
                }}
              >
                <div style={{ flex: '1 1 350px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--primary)', fontSize: '0.95rem' }}>
                      {b.bookingReference}
                    </span>
                    <span className={`role-tag ${isCancelled ? 'role-ADMIN' : 'role-CUSTOMER'}`}>
                      {b.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.3rem', marginBottom: '4px' }}>{b.event?.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    📍 {b.event?.venueName} ({b.event?.venueCity}) • 📅 {b.event?.date} at {b.event?.time}
                  </p>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                    {b.seats.map((s, idx) => (
                      <span
                        key={idx}
                        style={{
                          background: 'var(--bg-input)',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}
                      >
                        Row {s.row} - #{s.number} ({s.category})
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Total Paid</span>
                    <span style={{ fontSize: '1.4rem', fontWeight: 800 }}>${b.totalAmount}</span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Link
                      to={`/ticket/${b.bookingReference}`}
                      className="btn btn-secondary"
                      style={{ padding: '7px 14px', fontSize: '0.85rem' }}
                    >
                      📱 View QR Pass
                    </Link>

                    {!isCancelled && (
                      <button
                        onClick={() => handleCancelBooking(b._id, b.bookingReference)}
                        disabled={cancellingId === b._id}
                        className="btn btn-danger"
                        style={{ padding: '7px 14px', fontSize: '0.85rem' }}
                      >
                        {cancellingId === b._id ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyBookings;
