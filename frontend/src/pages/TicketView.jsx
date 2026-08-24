import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import { useToast } from '../components/Toast';

const TicketView = () => {
  const { reference } = useParams();
  const { showToast } = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBooking();
  }, [reference]);

  const fetchBooking = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/bookings/reference/${reference}`);
      if (res.data.success) {
        setBooking(res.data.data);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Retrieving digital entry ticket...</p>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="card" style={{ maxWidth: '600px', margin: '40px auto', textAlign: 'center' }}>
        <h2>Ticket Not Found</h2>
        <p style={{ color: 'var(--text-muted)', margin: '16px 0' }}>The requested booking reference could not be found.</p>
        <Link to="/my-bookings" className="btn btn-secondary">
          Go to My Bookings
        </Link>
      </div>
    );
  }

  const { event, seats, user, totalAmount, bookingReference, status, qrCode, createdAt } = booking;

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <Link to="/my-bookings" className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: '0.85rem' }}>
          ← My Bookings
        </Link>
        <button onClick={handlePrint} className="btn btn-primary" style={{ padding: '6px 16px', fontSize: '0.85rem' }}>
          🖨️ Print / Save Ticket
        </button>
      </div>

      {/* Digital Ticket Card */}
      <div className="ticket-card">
        <div className="ticket-header">
          <span style={{ fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.9 }}>
            Official Digital Admission Pass
          </span>
          <h2 style={{ fontSize: '1.6rem', marginTop: '6px' }}>{event?.title}</h2>
          <p style={{ fontSize: '0.9rem', opacity: 0.9 }}>{event?.type === 'MOVIE' ? '🎬 Feature Movie' : '🎸 Live Concert'}</p>
        </div>

        <div className="ticket-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Venue</span>
              <p style={{ fontWeight: 700 }}>{event?.venueName}</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{event?.venueCity}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Date & Time</span>
              <p style={{ fontWeight: 700 }}>{event?.date}</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{event?.time}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Ticket Holder</span>
              <p style={{ fontWeight: 700 }}>{user?.name}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Status</span>
              <p>
                <span className={`role-tag ${status === 'CONFIRMED' ? 'role-CUSTOMER' : 'role-ADMIN'}`}>
                  {status}
                </span>
              </p>
            </div>
          </div>

          <div style={{ background: 'var(--bg-input)', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
              Reserved Seats ({seats.length})
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {seats.map((s, idx) => (
                <span
                  key={idx}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  Row {s.row} - #{s.number} ({s.category})
                </span>
              ))}
            </div>
          </div>

          <div className="ticket-divider" />

          {/* QR Code and Reference */}
          <div className="ticket-qr">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '8px' }}>
              Booking Reference
            </span>
            <div
              style={{
                fontFamily: 'monospace',
                fontSize: '1.25rem',
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: 'var(--primary)',
                background: 'var(--bg-input)',
                padding: '6px 18px',
                borderRadius: '8px',
                marginBottom: '16px',
                border: '1px dashed var(--border-light)',
              }}
            >
              {bookingReference}
            </div>

            {qrCode ? (
              <img src={qrCode} alt="Ticket QR Code" style={{ width: '180px', height: '180px' }} />
            ) : (
              <div style={{ width: '160px', height: '160px', background: '#ffffff', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                QR Code
              </div>
            )}

            <p style={{ color: 'var(--text-dim)', fontSize: '0.75rem', marginTop: '12px', textAlign: 'center' }}>
              Scan QR code at the entrance gate for automated verification.
            </p>
            <p style={{ color: 'var(--text-dim)', fontSize: '0.75rem', marginTop: '4px' }}>
              Booked on {new Date(createdAt).toLocaleDateString()} • Total Paid: ${totalAmount}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TicketView;
