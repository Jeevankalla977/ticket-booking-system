import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading authentication state...</p>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="card" style={{ maxWidth: '600px', margin: '40px auto', textAlign: 'center' }}>
        <h2 style={{ color: '#ef4444', marginBottom: '12px' }}>Access Denied</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
          Your role ({user.role}) is not authorized to access this page.
        </p>
        <a href="/" className="btn btn-secondary">
          Return to Home
        </a>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
