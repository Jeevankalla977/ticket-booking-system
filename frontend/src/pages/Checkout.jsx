import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import CountdownTimer from '../components/CountdownTimer';

const Checkout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const stateData = location.state;
  const [event, setEvent] = useState(null);
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [isHoldExpired, setIsHoldExpired] = useState(false);

  useEffect(() => {
    if (!stateData?.eventId || !stateData?.seatIds || stateData.seatIds.length === 0) {
      showToast('No active seat selection found. Please select your seats.', 'warning');
      navigate('/events');
      return;
    }

    const loadData = async () => {
      try {
        setLoading(true);
        const [eventRes, seatsRes] = await Promise.all([
          api.get(`/events/${stateData.eventId}`),
          api.get(`/seats/event/${stateData.eventId}`),
        ]);

        if (eventRes.data.success) {
          setEvent(eventRes.data.data);
        }

        if (seatsRes.data.success) {
          const selected = seatsRes.data.data.seats.filter((s) =>
            stateData.seatIds.includes(s._id)
          );
          setSeats(selected);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [stateData, navigate, showToast]);

  const handleHoldExpire = () => {
    setIsHoldExpired(true);
    showToast('Your seat reservation has expired. Please select your seats again.', 'error');
  };

  const handleConfirmBooking = async () => {
    if (isHoldExpired) {
      showToast('Hold expired. Cannot complete booking.', 'error');
      return;
    }

    try {
      setBookingInProgress(true);
      const res = await api.post('/bookings', {
        eventId: stateData.eventId,
        seatIds: stateData.seatIds,
      });

      if (res.data.success) {
        showToast('Booking confirmed successfully!', 'success');
        navigate(`/ticket/${res.data.data.bookingReference}`, {
          state: { newBooking: res.data.data },
        });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBookingInProgress(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Preparing checkout details...</p>
      </div>
    );
  }

  const totalPrice = seats.reduce((sum, s) => {
    return sum + (s.category === 'PREMIUM' ? event.premiumPrice : event.standardPrice);
  }, 0);

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '2.1rem' }}>Review & Confirm Booking</h1>
          <p style={{ color: 'var(--text-muted)' }}>Complete your ticket reservation before the timer expires.</p>
        </div>

        {stateData?.holdExpiresAt && !isHoldExpired && (
          <CountdownTimer
            expiresAt={stateData.holdExpiresAt}
            onExpire={handleHoldExpire}
            label="Hold Remaining:"
          />
        )}
      </div>

      {isHoldExpired && (
        <div className="card" style={{ background: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.4)', marginBottom: '24px', textAlign: 'center' }}>
          <h3 style={{ color: '#ef4444', marginBottom: '8px' }}>Hold Expired</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
            The 10-minute hold window for these seats has elapsed.
          </p>
          <Link to={`/events/${stateData.eventId}/seats`} className="btn btn-secondary">
            Return to Seat Map
          </Link>
        </div>
      )}

      <div className="card" style={{ marginBottom: '24px' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
          Event Summary
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
          <div>
            <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Event</span>
            <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>{event?.title}</p>
          </div>
          <div>
            <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Type</span>
            <p style={{ fontWeight: 600 }}>{event?.type === 'MOVIE' ? '🎬 Movie' : '🎸 Concert'}</p>
          </div>
          <div>
            <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Venue</span>
            <p style={{ fontWeight: 600 }}>{event?.venueName}, {event?.venueCity}</p>
          </div>
          <div>
            <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Date & Time</span>
            <p style={{ fontWeight: 600 }}>{event?.date} at {event?.time}</p>
          </div>
        </div>

        <h3 style={{ fontSize: '1.1rem', margin: '20px 0 12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          Reserved Seats & Pricing Breakdown
        </h3>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Seat</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Price</th>
              </tr>
            </thead>
            <tbody>
              {seats.map((s) => {
                const price = s.category === 'PREMIUM' ? event.premiumPrice : event.standardPrice;
                return (
                  <tr key={s._id}>
                    <td><strong>Row {s.row}, Seat {s.number}</strong></td>
                    <td>
                      <span className={`role-tag ${s.category === 'PREMIUM' ? 'role-CUSTOMER' : 'role-ORGANISER'}`}>
                        {s.category}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>${price}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="2" style={{ fontWeight: 800, fontSize: '1.1rem' }}>Total Amount Due:</td>
                <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '1.3rem', color: 'var(--primary)' }}>
                  ${totalPrice}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Customer Info Card */}
      <div className="card" style={{ marginBottom: '30px' }}>
        <h3 style={{ fontSize: '1.15rem', marginBottom: '12px' }}>Ticket Holder Details</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Confirmation email with entry QR ticket will be sent to:
        </p>
        <p style={{ fontWeight: 700, marginTop: '4px' }}>
          {user?.name} ({user?.email})
        </p>
      </div>

      {/* Confirmation Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to={`/events/${stateData.eventId}/seats`} className="btn btn-secondary">
          ← Modify Seat Selection
        </Link>

        <button
          onClick={handleConfirmBooking}
          disabled={bookingInProgress || isHoldExpired}
          className="btn btn-success"
          style={{ padding: '14px 36px', fontSize: '1.1rem' }}
        >
          {bookingInProgress ? 'Confirming Ticket...' : `Confirm & Complete Booking ($${totalPrice})`}
        </button>
      </div>
    </div>
  );
};

export default Checkout;
