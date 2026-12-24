const crypto = require('crypto');
const Razorpay = require('razorpay');

let instance = null;

function isConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getClient() {
  if (!isConfigured()) return null;
  if (!instance) {
    instance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return instance;
}

async function createRazorpayOrder({ amountInRupees, receipt, notes = {} }) {
  const amountPaise = Math.round(Number(amountInRupees) * 100);
  const client = getClient();

  if (!client) {
    // Safe local test mode so the user can test Razorpay flow even before adding keys
    return {
      mode: 'mock',
      id: `order_mock_${crypto.randomBytes(6).toString('hex')}`,
      amount: amountPaise,
      currency: 'INR',
      receipt,
      keyId: 'rzp_test_mock_mode',
    };
  }

  const order = await client.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    notes,
  });

  return {
    mode: 'live',
    id: order.id,
    amount: order.amount,
    currency: order.currency,
    receipt: order.receipt,
    keyId: process.env.RAZORPAY_KEY_ID,
  };
}

function verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!isConfigured()) {
    // Allow mock orders to be verified cleanly during local testing without paid keys
    return razorpayOrderId.startsWith('order_mock_');
  }

  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(payload)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(razorpaySignature || ''), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

async function createRazorpayRefund({ razorpayPaymentId, amountInRupees, notes = {} }) {
  const client = getClient();
  if (!client || !razorpayPaymentId || razorpayPaymentId.startsWith('pay_mock_')) {
    return {
      mode: 'mock',
      id: `rfnd_mock_${crypto.randomBytes(5).toString('hex')}`,
      status: 'processed',
    };
  }

  const refund = await client.payments.refund(razorpayPaymentId, {
    amount: Math.round(Number(amountInRupees) * 100),
    notes,
  });
  return {
    mode: 'live',
    id: refund.id,
    status: refund.status || 'processed',
  };
}

module.exports = {
  isConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
  createRazorpayRefund,
};
