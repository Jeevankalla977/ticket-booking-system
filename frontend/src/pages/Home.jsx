import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const Home = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchEvents();
  }, [filterType]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      let url = '/events';
      if (filterType !== 'ALL') {
        url += `?type=${filterType}`;
      }
      const res = await api.get(url);
      if (res.data.success) {
        setEvents(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching events:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = events.filter((ev) =>
    ev.title.toLowerCase().includes(search.toLowerCase()) ||
    ev.venueCity.toLowerCase().includes(search.toLowerCase()) ||
    ev.venueName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {/* Hero Banner */}
      <section
        style={{
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(236, 72, 153, 0.15))',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius)',
          padding: '50px 30px',
          textAlign: 'center',
          marginBottom: '40px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <h1 style={{ fontSize: '2.8rem', marginBottom: '16px', lineHeight: 1.2 }}>
          Experience Live Events with <span style={{ color: 'var(--primary)' }}>Zero Booking Chaos</span>
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.15rem', maxWidth: '680px', margin: '0 auto 28px' }}>
          Reserve your favorite movie and concert seats in real time. Powered by atomic concurrency, instant countdown holds, and fair FIFO waitlists.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/events" className="btn btn-primary" style={{ padding: '12px 28px', fontSize: '1.05rem' }}>
            Explore All Events →
          </Link>
          <Link to="/my-bookings" className="btn btn-secondary" style={{ padding: '12px 28px', fontSize: '1.05rem' }}>
            My Tickets
          </Link>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {['ALL', 'MOVIE', 'CONCERT'].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`btn ${filterType === type ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            >
              {type === 'ALL' ? '🌟 All Events' : type === 'MOVIE' ? '🎬 Movies' : '🎸 Concerts'}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="🔍 Search by event, venue, or city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="form-control"
          style={{ width: '100%', maxWidth: '320px' }}
        />
      </div>

      {/* Events Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Loading events...</p>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '50px 20px' }}>
          <h3 style={{ marginBottom: '10px' }}>No events found</h3>
          <p style={{ color: 'var(--text-muted)' }}>Try adjusting your search criteria or filter type.</p>
        </div>
      ) : (
        <div className="event-grid">
          {filteredEvents.map((event) => (
            <div key={event._id} className="event-card">
              <div
                className="event-poster"
                style={{
                  backgroundImage: `url(${
                    event.posterUrl ||
                    (event.type === 'MOVIE'
                      ? 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800'
                      : 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800')
                  })`,
                }}
              >
                <span className="event-type-badge">
                  {event.type === 'MOVIE' ? '🎬 Movie' : '🎸 Concert'}
                </span>
              </div>

              <div className="event-body">
                <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>{event.title}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', flex: 1, marginBottom: '12px' }}>
                  {event.description.length > 110 ? `${event.description.substring(0, 110)}...` : event.description}
                </p>

                <div className="event-meta">
                  <div className="event-meta-item">
                    <span>📍</span>
                    <span>{event.venueName}, {event.venueCity}</span>
                  </div>
                  <div className="event-meta-item">
                    <span>📅</span>
                    <span>{event.date} at {event.time}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>From</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)' }}>
                      ${event.standardPrice}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginLeft: '4px' }}>
                      / standard
                    </span>
                  </div>

                  <Link to={`/events/${event._id}`} className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
                    View & Book →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Home;
