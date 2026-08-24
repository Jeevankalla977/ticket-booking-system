import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isOrganiser, logout, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showDemoModal, setShowDemoModal] = useState(false);

  const handleLogout = () => {
    logout();
    showToast('Logged out successfully', 'success');
    navigate('/');
  };

  const handleQuickDemoLogin = async (email, password, roleName) => {
    try {
      await login(email, password);
      showToast(`Logged in as ${roleName}`, 'success');
      setShowDemoModal(false);
      if (roleName === 'Admin') navigate('/admin');
      else if (roleName === 'Organiser') navigate('/organiser');
      else navigate('/events');
    } catch (err) {
      showToast(`Quick login failed: ${err.message}`, 'error');
    }
  };

  return (
    <header className="navbar">
      <div className="nav-content">
        <Link to="/" className="nav-brand">
          🎟️ <span>TicketVerse</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
            Home
          </NavLink>
          <NavLink to="/events" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Browse Events
          </NavLink>

          {isAuthenticated && (
            <>
              <NavLink to="/my-bookings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                My Bookings
              </NavLink>
              <NavLink to="/waitlist" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Waitlist
              </NavLink>
            </>
          )}

          {isOrganiser && (
            <NavLink to="/organiser" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Organiser Dashboard
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Admin Dashboard
            </NavLink>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Quick Demo Switcher button */}
          <button
            onClick={() => setShowDemoModal(!showDemoModal)}
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            title="Switch Demo Role"
          >
            ⚡ Demo Accounts
          </button>

          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="nav-user-badge">
                <span>👤</span>
                <span style={{ fontWeight: 600 }}>{user.name.split(' ')[0]}</span>
                <span className={`role-tag role-${user.role}`}>{user.role}</span>
              </div>
              <button
                onClick={handleLogout}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.85rem' }}
              >
                Logout
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <Link to="/login" className="btn btn-secondary" style={{ padding: '7px 14px', fontSize: '0.9rem' }}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary" style={{ padding: '7px 14px', fontSize: '0.9rem' }}>
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Quick Demo Accounts Modal */}
      {showDemoModal && (
        <div
          style={{
            position: 'absolute',
            top: '65px',
            right: '20px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius)',
            padding: '18px',
            boxShadow: 'var(--shadow-lg)',
            width: '310px',
            zIndex: 1000,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h4 style={{ fontSize: '0.95rem' }}>⚡ 1-Click Demo Login</h4>
            <button
              onClick={() => setShowDemoModal(false)}
              style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: '1rem' }}
            >
              ✕
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              onClick={() => handleQuickDemoLogin('admin@ticketbooking.com', 'password123', 'Admin')}
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: '0.85rem' }}
            >
              👑 <strong>Admin</strong> (admin@ticketbooking.com)
            </button>
            <button
              onClick={() => handleQuickDemoLogin('organiser@ticketbooking.com', 'password123', 'Organiser')}
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: '0.85rem' }}
            >
              🎪 <strong>Organiser</strong> (organiser@ticketbooking.com)
            </button>
            <button
              onClick={() => handleQuickDemoLogin('alice@ticketbooking.com', 'password123', 'Alice')}
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: '0.85rem' }}
            >
              👩 <strong>Customer A (Alice)</strong>
            </button>
            <button
              onClick={() => handleQuickDemoLogin('bob@ticketbooking.com', 'password123', 'Bob')}
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: '0.85rem' }}
            >
              👨 <strong>Customer B (Bob)</strong>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
