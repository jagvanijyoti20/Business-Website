const nodemailer = require('nodemailer');
const { pool } = require('../config/db');

let mailTransporter = null;

function getTransporter() {
  if (mailTransporter) return mailTransporter;
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;

  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return mailTransporter;
}

async function logNotification({ userId = null, channel, recipient, subject = null, message, status }) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, channel, recipient, subject, message, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, channel, recipient, subject, message, status]
    );
  } catch (err) {
    console.warn('Could not save notification log:', err.message);
  }
}

function wrapEmailHtml(title, bodyHtml) {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#e11d48;color:#ffffff;padding:20px 24px;">
        <h1 style="margin:0;font-size:22px;letter-spacing:-0.5px;">ShopSphere</h1>
      </div>
      <div style="padding:24px;color:#1e293b;line-height:1.6;">
        <h2 style="margin-top:0;font-size:18px;">${title}</h2>
        ${bodyHtml}
      </div>
      <div style="background:#f8fafc;color:#64748b;padding:14px 24px;font-size:12px;text-align:center;">
        Thank you for shopping with ShopSphere • Need help? Reply to support@shopsphere.com
      </div>
    </div>
  `;
}

async function sendEmail({ userId = null, to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      await logNotification({ userId, channel: 'email', recipient: to, subject, message: text, status: 'failed' });
      return { status: 'failed', error: 'SMTP is not configured for production.' };
    }
    console.log('\n📧 [DEV EMAIL PREVIEW]');
    console.log(`   To: ${to}`);
    console.log(`   Subject: ${subject}`);
    console.log(`   Body: ${text}\n`);
    await logNotification({ userId, channel: 'email', recipient: to, subject, message: text, status: 'logged_dev' });
    return { status: 'logged_dev' };
  }

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'ShopSphere <no-reply@shopsphere.com>',
      to,
      subject,
      text,
      html: html || wrapEmailHtml(subject, `<p>${text.replace(/\n/g, '<br/>')}</p>`),
    });
    await logNotification({ userId, channel: 'email', recipient: to, subject, message: text, status: 'sent' });
    return { status: 'sent' };
  } catch (err) {
    console.error('Email send failed:', err.message);
    await logNotification({ userId, channel: 'email', recipient: to, subject, message: text, status: 'failed' });
    return { status: 'failed', error: err.message };
  }
}

function normalizePhoneForIndia(phone) {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.length === 10) return `+91${cleaned}`;
  return `+${cleaned}`;
}

async function sendSms({ userId = null, phone, message }) {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();
  const formattedPhone = normalizePhoneForIndia(phone);

  if (provider === 'msg91' && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    try {
      const response = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: process.env.MSG91_AUTH_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID,
          sender: process.env.MSG91_SENDER_ID || 'SHPSPH',
          short_url: '0',
          recipients: [{ mobiles: formattedPhone.replace(/^\+/, ''), var1: message, message }],
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.type === 'error') {
        throw new Error(result.message || `MSG91 HTTP ${response.status}`);
      }
      await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'sent' });
      return { status: 'sent' };
    } catch (err) {
      console.error('MSG91 SMS failed:', err.message);
      await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'failed' });
      return { status: 'failed', error: err.message };
    }
  }

  if (provider === 'twilio' && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    try {
      const authHeader = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString('base64');
      const params = new URLSearchParams({
        From: process.env.TWILIO_FROM_NUMBER,
        To: formattedPhone,
        Body: message,
      });
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || `Twilio HTTP ${response.status}`);
      }
      await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'sent' });
      return { status: 'sent' };
    } catch (err) {
      console.error('Twilio SMS failed:', err.message);
      await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'failed' });
      return { status: 'failed', error: err.message };
    }
  }

  // Console delivery is strictly development-only. Never silently drop production OTPs.
  if (process.env.NODE_ENV === 'production') {
    await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'failed' });
    return { status: 'failed', error: 'SMS provider is not configured for production.' };
  }
  console.log('\n📱 [DEV SMS PREVIEW]');
  console.log(`   To: ${formattedPhone}`);
  console.log(`   Message: ${message}\n`);
  await logNotification({ userId, channel: 'sms', recipient: formattedPhone, message, status: 'logged_dev' });
  return { status: 'logged_dev' };
}

async function notifyOrderPlaced({ user, order, items }) {
  const itemLines = items
    .map((i) => `${i.title_snapshot} (${i.size_snapshot}, ${i.color_snapshot}) x${i.qty} — ₹${Number(i.line_total).toFixed(2)}`)
    .join('\n');

  const text = `Hi ${user.name},\n\nYour ShopSphere order ${order.order_number} is confirmed!\n\nItems:\n${itemLines}\n\nTotal: ₹${Number(order.total_amount).toFixed(2)} (${order.payment_method.toUpperCase()})\n\nTrack your order anytime in My Orders.`;
  const html = wrapEmailHtml(
    `Order Confirmed — ${order.order_number}`,
    `<p>Hi ${user.name},</p>
     <p>Thank you for your order! We're getting your items ready.</p>
     <ul style="padding-left:18px;">${items.map((i) => `<li>${i.title_snapshot} (${i.size_snapshot}, ${i.color_snapshot}) × ${i.qty} — <b>₹${Number(i.line_total).toFixed(2)}</b></li>`).join('')}</ul>
     <p style="font-size:16px;"><b>Total: ₹${Number(order.total_amount).toFixed(2)}</b> (${order.payment_method.toUpperCase()})</p>`
  );

  if (user.email) {
    await sendEmail({ userId: user.id, to: user.email, subject: `ShopSphere Order Confirmed: ${order.order_number}`, text, html });
  }
  if (user.phone) {
    await sendSms({
      userId: user.id,
      phone: user.phone,
      message: `ShopSphere: Order ${order.order_number} placed! Total Rs.${Number(order.total_amount).toFixed(0)}. Track in My Orders.`,
    });
  }
}

async function notifyOrderStatusChange({ user, order, status, note }) {
  const label = status.replace(/_/g, ' ').toUpperCase();
  const text = `Hi ${user.name},\n\nUpdate on order ${order.order_number}: Status is now ${label}.\n${note || ''}`;
  if (user.email) {
    await sendEmail({
      userId: user.id,
      to: user.email,
      subject: `Order ${order.order_number} — ${label}`,
      text,
    });
  }
  if (user.phone) {
    await sendSms({
      userId: user.id,
      phone: user.phone,
      message: `ShopSphere: Order ${order.order_number} is now ${label}. ${note || ''}`.trim(),
    });
  }
}

module.exports = {
  sendEmail,
  sendSms,
  wrapEmailHtml,
  notifyOrderPlaced,
  notifyOrderStatusChange,
};
