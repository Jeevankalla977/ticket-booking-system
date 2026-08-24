const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = async () => {
  if (transporter) return transporter;

  if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.ethereal.email',
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: Number(process.env.EMAIL_PORT) === 465,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  } else {
    // Fallback: create an ephemeral test account or silent console logger
    try {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log('Nodemailer: Initialized ethereal email test account for demo/dev.');
    } catch {
      // Fallback mock transporter
      transporter = {
        sendMail: async (options) => {
          console.log(`[Mock Email Sent] To: ${options.to} | Subject: ${options.subject}`);
          return { messageId: 'mock-id-' + Date.now() };
        },
      };
    }
  }

  return transporter;
};

const sendMail = async ({ to, subject, html, attachments = [] }) => {
  try {
    const transport = await getTransporter();
    const mailOptions = {
      from: process.env.EMAIL_FROM || '"Ticket Booking System" <no-reply@ticketbooking.com>',
      to,
      subject,
      html,
      attachments,
    };

    const info = await transport.sendMail(mailOptions);
    console.log(`Email dispatched to ${to}. Message ID: ${info.messageId}`);
    if (nodemailer.getTestMessageUrl && info) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`Email Preview URL: ${previewUrl}`);
      }
    }
    return info;
  } catch (err) {
    console.warn(`Email sending failed (non-critical): ${err.message}`);
    return null;
  }
};

module.exports = { sendMail };
