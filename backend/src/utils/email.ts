import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export const sendEmail = async (to: string, subject: string, html: string) => {
  try {
    await transporter.sendMail({
      from: `"BookEase" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error('Email error:', err);
  }
};

export const bookingConfirmationEmail = (customerName: string, serviceName: string, date: string, time: string) => `
<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f9fafb;border-radius:12px;">
  <div style="background:#6366f1;padding:20px 32px;border-radius:8px 8px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">BookEase</h1>
  </div>
  <div style="background:white;padding:32px;border-radius:0 0 8px 8px;">
    <h2 style="color:#1f2937;">Booking Confirmed! ✅</h2>
    <p style="color:#6b7280;">Hi <strong>${customerName}</strong>,</p>
    <p style="color:#6b7280;">Your booking for <strong>${serviceName}</strong> has been confirmed.</p>
    <div style="background:#f3f4f6;padding:16px;border-radius:8px;margin:20px 0;">
      <p style="margin:4px 0;color:#374151;"><strong>Date:</strong> ${date}</p>
      <p style="margin:4px 0;color:#374151;"><strong>Time:</strong> ${time}</p>
    </div>
    <p style="color:#6b7280;">We look forward to seeing you!</p>
  </div>
</div>`;

export const cancellationEmail = (customerName: string, serviceName: string, date: string) => `
<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;">
  <h2>Booking Cancelled</h2>
  <p>Hi ${customerName}, your booking for <strong>${serviceName}</strong> on ${date} has been cancelled.</p>
</div>`;
