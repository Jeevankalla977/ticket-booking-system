import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/Toast';
import SeatMap from '../components/SeatMap';
import CountdownTimer from '../components/CountdownTimer';

const SeatSelection = () => {
  const { id: eventId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { socket, joinEvent, leaveEvent } = useSocket();
  const { showToast } = useToast();

  const [eventData, setEventData] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState([]);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [isHolding, setIsHolding] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch seats data from backend (source of truth)
  const fetchSeats = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      const res = await api.get(`/seats/event/${eventId}`);
      if (res.data.success) {
        setEventData(res.data.data);
        setSeats(res.data.data.seats);

        // Check if current user already holds seats
        const myHeldSeats = res.data.data.seats.filter((s) => s.isHeldByMe);
        if (myHeldSeats.length > 0) {
          const heldIds = myHeldSeats.map((s) => s._id);
          setSelectedSeatIds(heldIds);
          // Pick the earliest expiry date
          const expiryDates = myHeldSeats
            .map((s) => (s.holdExpiresAt ? new Date(s.holdExpiresAt).getTime() : null))
            .filter(Boolean);
          if (expiryDates.length > 0) {
            setHoldExpiresAt(new Date(Math.min(...expiryDates)).toISOString());
          }
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [eventId, showToast]);

  // Initial load + Real-time Socket.IO room lifecycle
  useEffect(() => {
    fetchSeats();
    joinEvent(eventId);

    if (socket) {
      const handleSeatsUpdated = (data) => {
        console.log('Real-time seat update received:', data);
        fetchSeats(true);
      };

      socket.on('seatsUpdated', handleSeatsUpdated);

      return () => {
        socket.off('seatsUpdated', handleSeatsUpdated);
        leaveEvent(eventId);
      };
    }
  }, [eventId, socket, fetchSeats]);

  const handleToggleSeat = (seat) => {
    // If seat is held by someone else or booked, ignore
    if (seat.status === 'BOOKED' || (seat.status === 'HELD' && !seat.isHeldByMe)) {
      return;
    }

    if (selectedSeatIds.includes(seat._id)) {
      setSelectedSeatIds((prev) => prev.filter((id) => id !== seat._id));
    } else {
      // Limit selection to 6 seats per transaction for safety
      if (selectedSeatIds.length >= 6) {
        showToast('You can select a maximum of 6 seats at once', 'warning');
        return;
      }
      setSelectedSeatIds((prev) => [...prev, seat._id]);
    }
  };

  // Perform atomic hold on selected seats
  const handleHoldSeats = async () => {
    if (!isAuthenticated) {
      showToast('Please sign in to reserve seats', 'warning');
      navigate('/login');
      return;
    }

    if (selectedSeatIds.length === 0) {
      showToast('Please select at least one seat to hold', 'warning');
      return;
    }

    try {
      setIsHolding(true);
      const res = await api.post('/seats/hold', {
        eventId,
        seatIds: selectedSeatIds,
      });

      if (res.data.success) {
        setHoldExpiresAt(res.data.holdExpiresAt);
        showToast(res.data.message, 'success');
        await fetchSeats(true);
      }
    } catch (err) {
      showToast(err.message, 'error');
      // On conflict or error, refresh seats immediately
      await fetchSeats(true);
    } finally {
      setIsHolding(false);
    }
  };

  const handleHoldExpired = () => {
    setHoldExpiresAt(null);
    showToast('Your seat hold has expired. Seats have been returned to available pool.', 'error');
    fetchSeats(true);
  };

  const handleProceedToCheckout = () => {
    if (!holdExpiresAt || new Date(holdExpiresAt) <= new Date()) {
      showToast('Please hold your seats before proceeding to checkout', 'warning');
      return;
    }

    // Pass held seat IDs and hold state to checkout
    navigate(`/checkout`, {
      state: {
        eventId,
        seatIds: selectedSeatIds,
        holdExpiresAt,
      },
    });
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading real-time seat configuration...</p>
      </div>
    );
  }

  const selectedSeats = seats.filter((s) => selectedSeatIds.includes(s._id));
  const isHeldSuccessfully =
    holdExpiresAt &&
    new Date(holdExpiresAt) > new Date() &&
    selectedSeats.every((s) => s.isHeldByMe);

  const totalPrice = selectedSeats.reduce((sum, s) => {
    return sum + (s.category === 'PREMIUM' ? eventData.premiumPrice : eventData.standardPrice);
  }, 0);

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
        <div>
          <Link to={`/events/${eventId}`} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem', marginBottom: '8px' }}>
            ← Back to Event Details
          </Link>
          <h1 style={{ fontSize: '1.9rem' }}>Select Your Seats</h1>
          <p style={{ color: 'var(--text-muted)' }}>{eventData?.eventTitle}</p>
        </div>

        {/* Countdown Timer when held */}
        {holdExpiresAt && (
          <CountdownTimer
            expiresAt={holdExpiresAt}
            onExpire={handleHoldExpired}
            label="Hold Active:"
          />
        )}
      </div>

      {/* Interactive Seat Map */}
      <SeatMap
        seats={seats}
        selectedSeatIds={selectedSeatIds}
        onToggleSeat={handleToggleSeat}
        premiumPrice={eventData?.premiumPrice}
        standardPrice={eventData?.standardPrice}
      />

      {/* Booking Summary Panel */}
      <div className="card" style={{ marginTop: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '6px' }}>Your Selected Seats</h3>
            {selectedSeats.length === 0 ? (
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>Click on available seats on the map above to select.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                {selectedSeats.map((s) => (
                  <span
                    key={s._id}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                    }}
                  >
                    Row {s.row}-{s.number} ({s.category} - ${s.category === 'PREMIUM' ? eventData.premiumPrice : eventData.standardPrice})
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', display: 'block' }}>Total Amount</span>
              <span style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary)' }}>
                ${totalPrice}
              </span>
            </div>

            {isHeldSuccessfully ? (
              <button
                onClick={handleProceedToCheckout}
                className="btn btn-success"
                style={{ padding: '12px 28px', fontSize: '1rem' }}
              >
                Proceed to Checkout →
              </button>
            ) : (
              <button
                onClick={handleHoldSeats}
                disabled={selectedSeatIds.length === 0 || isHolding}
                className="btn btn-primary"
                style={{ padding: '12px 28px', fontSize: '1rem' }}
              >
                {isHolding ? 'Holding Seats...' : 'Hold Seats (10 Mins)'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatSelection;
