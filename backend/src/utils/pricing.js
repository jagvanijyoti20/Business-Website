const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

const FREE_SHIPPING_THRESHOLD = 999;
const FLAT_SHIPPING_FEE = 79;
const TAX_RATE = 0.05; // 5% GST

async function evaluateCoupon(code, subtotal, conn = pool) {
  if (!code || !code.trim()) return { coupon: null, discountAmount: 0 };

  const cleanCode = code.trim().toUpperCase();
  const [rows] = await conn.query(
    `SELECT * FROM coupons WHERE code = ? AND is_active = TRUE LIMIT 1`,
    [cleanCode]
  );
  const coupon = rows[0];
  if (!coupon) throw new AppError(`Coupon "${cleanCode}" is invalid or inactive.`, 400);

  const now = new Date();
  if (coupon.starts_at && new Date(coupon.starts_at) > now) {
    throw new AppError(`Coupon "${cleanCode}" is not active yet.`, 400);
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < now) {
    throw new AppError(`Coupon "${cleanCode}" has expired.`, 400);
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    throw new AppError(`Coupon "${cleanCode}" usage limit has been reached.`, 400);
  }
  if (subtotal < Number(coupon.min_order_amount)) {
    throw new AppError(
      `Add ₹${(Number(coupon.min_order_amount) - subtotal).toFixed(0)} more to use "${cleanCode}".`,
      400
    );
  }

  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = (subtotal * Number(coupon.discount_value)) / 100;
  } else {
    discount = Number(coupon.discount_value);
  }
  if (coupon.max_discount !== null) {
    discount = Math.min(discount, Number(coupon.max_discount));
  }
  discount = Math.min(discount, subtotal);

  return {
    coupon,
    discountAmount: Number(discount.toFixed(2)),
  };
}

function calculateOrderTotals(subtotal, discountAmount = 0) {
  const afterDiscount = Math.max(subtotal - discountAmount, 0);
  const shippingFee = afterDiscount === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const taxAmount = Number((afterDiscount * TAX_RATE).toFixed(2));
  const totalAmount = Number((afterDiscount + shippingFee + taxAmount).toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    shippingFee: Number(shippingFee.toFixed(2)),
    taxAmount,
    totalAmount,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  };
}

module.exports = { evaluateCoupon, calculateOrderTotals, FREE_SHIPPING_THRESHOLD };
