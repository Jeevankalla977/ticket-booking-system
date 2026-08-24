import React, { useState, useEffect } from 'react';

const CountdownTimer = ({ expiresAt, onExpire, label = 'Hold Expires In:' }) => {
  const calculateTimeLeft = () => {
    const difference = new Date(expiresAt).getTime() - new Date().getTime();
    if (difference <= 0) return 0;
    return Math.floor(difference / 1000);
  };

  const [secondsLeft, setSecondsLeft] = useState(calculateTimeLeft());

  useEffect(() => {
    setSecondsLeft(calculateTimeLeft());

    const interval = setInterval(() => {
      const remaining = calculateTimeLeft();
      setSecondsLeft(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        if (onExpire) onExpire();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  if (secondsLeft <= 0) {
    return (
      <div className="countdown-box" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}>
        ⏱️ Hold Expired!
      </div>
    );
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const isUrgent = secondsLeft < 60;

  return (
    <div
      className="countdown-box"
      style={isUrgent ? { background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)', animation: 'pulse-border 1s infinite' } : {}}
    >
      <span>⏱️</span>
      <span>{label}</span>
      <span style={{ fontSize: '1.1rem', fontFamily: 'monospace', fontWeight: 'bold' }}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </span>
    </div>
  );
};

export default CountdownTimer;
