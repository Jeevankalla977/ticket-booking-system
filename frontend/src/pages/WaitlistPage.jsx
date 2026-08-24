import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useToast } from '../components/Toast';
import CountdownTimer from '../components/CountdownTimer';

const WaitlistPage = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [waitlists, setWaitlists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const fetchWaitlists = async () => {
    try {
      setLoading(true);
      const res = await api.get('/waitlist/my-waitlist');
      if (res.data.success) {
        setWaitlists(res.data.data);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWaitlists();
  }, []);

  const handleLeaveWaitlist = async (id) => {
    if (!window.confirm('Are you sure you want to leave this waitlist?')) return;

    try {
      setProcessingId(id);
      const res = await api.post(`/waitlist/${id}/leave`);
      if (res.data.success) {
        showToast(res.data.message, 'success');
        await fetchWaitlists();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleClaimOffer = (entry) => {
    if (!entry.offeredSeat) {
      showToast('No seat currently attached to offer', 'error');
      return;
    }

    // Redirect to checkout with offered seat
    navigate('/checkout', {
      state: {
        eventId: entry.eventId?._id,
        seatIds: [entry.offeredSeat._id],
        holdExpiresAt: entry.offerExpiresAt,
      },
    });
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading your waitlist status...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '2.1rem' }}>My Event Waitlists</h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Track your FIFO waitlist positions and claim time-limited seat offers when cancellations occur.
        </p>
      </div>

      {waitlists.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <span style={{ fontSize: '3rem', display: 'block', marginBottom: '12px' }}>📋</span>
          <h3 style={{ marginBottom: '8px' }}>No active waitlist entries</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
            When a sold-out event catches your eye, join the waitlist to receive first access on cancelled seats!
          </p>
          <Link to="/events" className="btn btn-primary">
            Explore Events
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {waitlists.map((w) => {
            const isOffered = w.status === 'OFFERED';
            const isWaiting = w.status === 'WAITING';
            const isCompleted = w.status === 'COMPLETED';
            const isExpired = w.status === 'EXPIRED';

            return (
              <div
                key={w._id}
                className="card"
                style={{
                  borderLeft: isOffered
                    ? '4px solid #10b981'
                    : isWaiting
                    ? '4px solid #6366f1'
                    : '4px solid #64748b',
                  background: isOffered ? 'rgba(16, 185, 129, 0.05)' : 'var(--bg-card)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                      <span className={`role-tag ${isOffered ? 'role-CUSTOMER' : isWaiting ? 'role-ORGANISER' : 'role-ADMIN'}`}>
                        {w.status}
                      </span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        Category: <strong>{w.category}</strong>
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.3rem', marginBottom: '4px' }}>{w.eventId?.title}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      📍 {w.eventId?.venueName} • 📅 {w.eventId?.date} at {w.eventId?.time}
                    </p>

                    {isWaiting && (
                      <p style={{ marginTop: '12px', color: '#a5b4fc', fontSize: '0.95rem', fontWeight: 600 }}>
                        ⏳ Current Queue Position: <span style={{ fontSize: '1.2rem', fontWeight: 800 }}>#{w.position}</span>
                      </p>
                    )}

                    {isOffered && w.offeredSeat && (
                      <div style={{ marginTop: '14px', padding: '12px', background: 'var(--bg-input)', borderRadius: '8px', border: '1px solid var(--accent-green)' }}>
                        <p style={{ color: '#10b981', fontWeight: 700, fontSize: '0.95rem' }}>
                          🎉 Seat Available: Row {w.offeredSeat.row}, Seat {w.offeredSeat.number} ({w.offeredSeat.category})
                        </p>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Complete booking before the offer timer runs out!
                        </p>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                    {isOffered && w.offerExpiresAt && (
                      <CountdownTimer
                        expiresAt={w.offerExpiresAt}
                        onExpire={fetchWaitlists}
                        label="Offer Window:"
                      />
                    )}

                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      {isOffered && (
                        <button
                          onClick={() => handleClaimOffer(w)}
                          className="btn btn-success"
                          style={{ padding: '8px 18px', fontSize: '0.9rem' }}
                        >
                          ⚡ Claim Seat & Book Now
                        </button>
                      )}

                      {(isWaiting || isOffered) && (
                        <button
                          onClick={() => handleLeaveWaitlist(w._id)}
                          disabled={processingId === w._id}
                          className="btn btn-secondary"
                          style={{ padding: '8px 14px', fontSize: '0.85rem' }}
                        >
                          {processingId === w._id ? 'Leaving...' : 'Leave Queue'}
                        </button>
                      )}
                    </div>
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

export default WaitlistPage;
