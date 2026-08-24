const { sendMail } = require('../config/mailer');

const sendBookingConfirmation = async ({ booking, user, event, seats }) => {
  const seatsList = seats
    .map((s) => `${s.row}${s.number} (${s.category} - $${s.price})`)
    .join(', ');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background-color: #ffffff;">
      <h2 style="color: #4f46e5; text-align: center;">Ticket Booking Confirmation</h2>
      <p>Hello <strong>${user.name}</strong>,</p>
      <p>Thank you for booking with us! Your reservation is confirmed. Here are your booking details:</p>
      
      <div style="background-color: #f8fafc; padding: 16px; border-radius: 6px; margin: 20px 0;">
        <p style="margin: 6px 0;"><strong>Booking Reference:</strong> <span style="color: #4f46e5; font-weight: bold; font-size: 16px;">${booking.bookingReference}</span></p>
        <p style="margin: 6px 0;"><strong>Event:</strong> ${event.title} (${event.type})</p>
        <p style="margin: 6px 0;"><strong>Venue:</strong> ${event.venueName}, ${event.venueCity}</p>
        <p style="margin: 6px 0;"><strong>Date & Time:</strong> ${event.date} at ${event.time}</p>
        <p style="margin: 6px 0;"><strong>Seats:</strong> ${seatsList}</p>
        <p style="margin: 6px 0;"><strong>Total Paid:</strong> $${booking.totalAmount}</p>
        <p style="margin: 6px 0;"><strong>Status:</strong> ${booking.status}</p>
      </div>

      ${
        booking.qrCode
          ? `<div style="text-align: center; margin: 20px 0;">
              <p><strong>Your Digital Entry QR Code:</strong></p>
              <img src="${booking.qrCode}" alt="Ticket QR Code" style="width: 180px; height: 180px; border: 1px solid #cbd5e1; border-radius: 8px;"/>
            </div>`
          : ''
      }

      <p style="color: #64748b; font-size: 13px; text-align: center;">Present this QR code or booking reference at the venue entrance.</p>
    </div>
  `;

  return await sendMail({
    to: user.email,
    subject: `Booking Confirmed: ${event.title} [${booking.bookingReference}]`,
    html,
  });
};

const sendWaitlistOfferEmail = async ({ waitlistEntry, user, event, seat, claimUrl }) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background-color: #ffffff;">
      <h2 style="color: #059669; text-align: center;">Great News! A Seat is Available for You!</h2>
      <p>Hello <strong>${user.name}</strong>,</p>
      <p>A seat in the <strong>${seat.category}</strong> category has just opened up for <strong>${event.title}</strong>.</p>
      
      <div style="background-color: #ecfdf5; border-left: 4px solid #059669; padding: 14px; margin: 20px 0;">
        <p style="margin: 4px 0;"><strong>Assigned Seat:</strong> Row ${seat.row}, Seat ${seat.number}</p>
        <p style="margin: 4px 0;"><strong>Event:</strong> ${event.title}</p>
        <p style="margin: 4px 0;"><strong>Date & Time:</strong> ${event.date} at ${event.time}</p>
        <p style="margin: 4px 0; color: #b91c1c; font-weight: bold;">
          Offer Expires At: ${new Date(waitlistEntry.offerExpiresAt).toLocaleTimeString()} (5-Minute Window)
        </p>
      </div>

      <p>This seat is held exclusively for you for 5 minutes. Click below to claim and complete your booking before the offer passes to the next person in line:</p>
      
      <div style="text-align: center; margin: 25px 0;">
        <a href="${claimUrl}" style="background-color: #059669; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
          Claim Your Ticket Now
        </a>
      </div>

      <p style="color: #64748b; font-size: 12px;">If you do not complete the booking before the countdown expires, this seat will be offered to the next waitlisted customer automatically.</p>
    </div>
  `;

  return await sendMail({
    to: user.email,
    subject: `Seat Available! Complete your booking for ${event.title}`,
    html,
  });
};

module.exports = { sendBookingConfirmation, sendWaitlistOfferEmail };
