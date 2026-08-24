import React from 'react';

const Footer = () => {
  return (
    <footer className="footer">
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        <p style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: '6px' }}>
          TicketVerse — Full-Stack Real-Time Ticket Booking Platform
        </p>
        <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>
          React • Vite • Node.js • Express • MongoDB • Socket.IO • Nodemailer • QR Code
        </p>
      </div>
    </footer>
  );
};

export default Footer;
