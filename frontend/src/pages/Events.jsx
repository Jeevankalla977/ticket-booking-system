import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const Events = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    type: '',
    search: '',
    city: '',
    date: '',
  });

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.type) params.append('type', filters.type);
      if (filters.search) params.append('search', filters.search);
      if (filters.city) params.append('city', filters.city);
      if (filters.date) params.append('date', filters.date);

      const res = await api.get(`/events?${params.toString()}`);
      if (res.data.success) {
        setEvents(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [filters]);

  const handleChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const handleReset = () => {
    setFilters({ type: '', search: '', city: '', date: '' });
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '2.2rem', marginBottom: '8px' }}>Browse Live Events</h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Discover the latest movies and concerts available for instant seat reservation.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="card" style={{ marginBottom: '30px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Search Keyword</label>
            <input
              type="text"
              name="search"
              placeholder="e.g. Interstellar, Coldplay"
              value={filters.search}
              onChange={handleChange}
              className="form-control"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label>Event Type</label>
            <select name="type" value={filters.type} onChange={handleChange} className="form-control">
              <option value="">All Categories</option>
              <option value="MOVIE">Movies</option>
              <option value="CONCERT">Concerts</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label>City</label>
            <input
              type="text"
              name="city"
              placeholder="e.g. New York, Los Angeles"
              value={filters.city}
              onChange={handleChange}
              className="form-control"
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label>Date</label>
            <input
              type="date"
              name="date"
              value={filters.date}
              onChange={handleChange}
              className="form-control"
            />
          </div>
        </div>

        {(filters.search || filters.type || filters.city || filters.date) && (
          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
            <button onClick={handleReset} className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: '0.85rem' }}>
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Filtering events...</p>
        </div>
      ) : events.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <h3 style={{ marginBottom: '8px' }}>No events match your criteria</h3>
          <p style={{ color: 'var(--text-muted)' }}>Try broadening your search filters.</p>
        </div>
      ) : (
        <div className="event-grid">
          {events.map((event) => {
            const isSoldOut = event.availableSeats?.total === 0;
            return (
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
                  {isSoldOut && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        background: 'rgba(239, 68, 68, 0.9)',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: '#ffffff',
                      }}
                    >
                      SOLD OUT (Waitlist Available)
                    </span>
                  )}
                </div>

                <div className="event-body">
                  <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>{event.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', flex: 1, marginBottom: '12px' }}>
                    {event.description}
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
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Tickets from</span>
                      <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)' }}>
                        ${event.standardPrice}
                      </span>
                    </div>

                    <Link to={`/events/${event._id}`} className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
                      {isSoldOut ? 'Join Waitlist →' : 'Select Seats →'}
                    </Link>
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

export default Events;
