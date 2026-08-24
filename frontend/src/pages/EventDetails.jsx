import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const EventDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);

  useEffect(() => {
    fetchEvent();
  }, [id]);

  const fetchEvent = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/events/${id}`);
      if (res.data.success) {
        setEvent(res.data.data);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinWaitlist = async (category) => {
    if (!isAuthenticated) {
      showToast('Please sign in to join the waitlist', 'warning');
      navigate('/login');
      return;
    }

    try {
      setJoiningWaitlist(true);
      const res = await api.post('/waitlist/join', { eventId: id, category });
      if (res.data.success) {
        showToast(res.data.message, 'success');
        navigate('/waitlist');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setJoiningWaitlist(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading event information...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="card" style={{ maxWidth: '600px', margin: '40px auto', textAlign: 'center' }}>
        <h2>Event Not Found</h2>
        <p style={{ color: 'var(--text-muted)', margin: '16px 0' }}>The event you requested could not be located.</p>
        <Link to="/events" className="btn btn-secondary">
          Back to Events
        </Link>
      </div>
    );
  }

  const { availability } = event;
  const isPremiumSoldOut = availability?.premium?.available === 0;
  const isStandardSoldOut = availability?.standard?.available === 0;

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      <Link to="/events" className="btn btn-secondary" style={{ marginBottom: '20px', padding: '6px 14px', fontSize: '0.85rem' }}>
        ← Back to Events
      </Link>

      <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
        {/* Banner image */}
        <div
          style={{
            height: '280px',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundImage: `url(${
              event.posterUrl ||
              (event.type === 'MOVIE'
                ? 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200'
                : 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200')
            })`,
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, var(--bg-card) 5%, transparent 60%)',
            }}
          />
          <span className="event-type-badge" style={{ top: '20px', left: '20px' }}>
            {event.type === 'MOVIE' ? '🎬 Feature Film' : '🎸 Live Concert'}
          </span>
        </div>

        <div style={{ padding: '30px' }}>
          <h1 style={{ fontSize: '2.2rem', marginBottom: '12px' }}>{event.title}</h1>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', margin: '16px 0 24px', color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            <div>📍 <strong>Venue:</strong> {event.venueName} ({event.venueCity})</div>
            <div>📅 <strong>Date:</strong> {event.date}</div>
            <div>⏰ <strong>Time:</strong> {event.time}</div>
          </div>

          <p style={{ color: 'var(--text-main)', fontSize: '1.05rem', lineHeight: 1.7, marginBottom: '30px' }}>
            {event.description}
          </p>

          {/* Seat Categories & Pricing */}
          <h3 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Seat Availability & Pricing</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '30px' }}>
            {/* Premium Category */}
            <div
              style={{
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius)',
                padding: '20px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h4 style={{ color: '#818cf8', fontSize: '1.1rem' }}>💎 Premium Tier</h4>
                <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#ffffff' }}>${event.premiumPrice}</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Front/Center rows with optimal audio-visual perspective.
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem' }}>
                  {isPremiumSoldOut ? (
                    <span style={{ color: '#ef4444', fontWeight: 'bold' }}>Sold Out</span>
                  ) : (
                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>
                      {availability?.premium?.available} seats available
                    </span>
                  )}
                </span>
                {isPremiumSoldOut && (
                  <button
                    onClick={() => handleJoinWaitlist('PREMIUM')}
                    disabled={joiningWaitlist}
                    className="btn btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#fbbf24' }}
                  >
                    Join Waitlist
                  </button>
                )}
              </div>
            </div>

            {/* Standard Category */}
            <div
              style={{
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius)',
                padding: '20px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h4 style={{ color: '#94a3b8', fontSize: '1.1rem' }}>🎟️ Standard Tier</h4>
                <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#ffffff' }}>${event.standardPrice}</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Comfortable seating throughout the venue auditorium.
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem' }}>
                  {isStandardSoldOut ? (
                    <span style={{ color: '#ef4444', fontWeight: 'bold' }}>Sold Out</span>
                  ) : (
                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>
                      {availability?.standard?.available} seats available
                    </span>
                  )}
                </span>
                {isStandardSoldOut && (
                  <button
                    onClick={() => handleJoinWaitlist('STANDARD')}
                    disabled={joiningWaitlist}
                    className="btn btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#fbbf24' }}
                  >
                    Join Waitlist
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <Link
              to={`/events/${event._id}/seats`}
              className="btn btn-primary"
              style={{ padding: '14px 32px', fontSize: '1.05rem' }}
            >
              Select Seats & Book Now →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetails;
