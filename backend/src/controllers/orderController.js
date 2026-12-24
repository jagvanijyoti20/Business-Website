const crypto = require('crypto');
const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { evaluateCoupon, calculateOrderTotals } = require('../utils/pricing');
const { ensureCart, fetchCartItems } = require('./shopController');
const {
  createRazorpayOrder,
  verifyRazorpaySignature,
  createRazorpayRefund,
} = require('../services/razorpayService');
const { notifyOrderPlaced, notifyOrderStatusChange } = require('../services/notificationService');
const { streamInvoicePdf } = require('../services/invoiceService');

function makeOrderNumber() {
  const yr = new Date().getFullYear();
  const suffix = crypto.randomInt(10000, 99999);
  return `SHP-${yr}-${suffix}`;
}

async function placeOrder(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { addressId, couponCode, paymentMethod = 'cod' } = req.body;
    if (!['cod', 'razorpay'].includes(paymentMethod)) {
      return next(new AppError('Invalid payment method.', 400));
    }

    await conn.beginTransaction();

    // 1. Validate shipping address belongs to user
    const [addrRows] = await conn.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ? LIMIT 1',
      [Number(addressId), req.user.id]
    );
    if (!addrRows.length) {
      await conn.rollback();
      return next(new AppError('Please select a valid delivery address.', 400));
    }
    const addr = addrRows[0];

    // 2. Load cart items & verify stock using FOR UPDATE lock
    const cartId = await ensureCart(req.user.id, conn);
    const items = await fetchCartItems(cartId, conn);
    if (!items.length) {
      await conn.rollback();
      return next(new AppError('Your shopping bag is empty.', 400));
    }

    for (const item of items) {
      const [stockRows] = await conn.query(
        'SELECT stock_qty FROM product_variants WHERE id = ? FOR UPDATE',
        [item.variant_id]
      );
      if (!stockRows.length || stockRows[0].stock_qty < item.qty) {
        await conn.rollback();
        return next(new AppError(`Sorry, "${item.title}" (${item.size}/${item.color}) has insufficient stock.`, 400));
      }
    }

    // 3. Server-side price + coupon calculation (never trust browser totals!)
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    const { coupon, discountAmount } = await evaluateCoupon(couponCode, subtotal, conn);
    const totals = calculateOrderTotals(subtotal, discountAmount);
    const orderNumber = makeOrderNumber();

    const shippingSnapshot = JSON.stringify({
      full_name: addr.full_name,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2,
      landmark: addr.landmark,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      label: addr.label,
    });

    const [orderRes] = await conn.query(
      `INSERT INTO orders (
        order_number, user_id, address_id, coupon_id, subtotal, discount_amount,
        shipping_fee, tax_amount, total_amount, payment_method, payment_status,
        order_status, shipping_snapshot_json, coupon_code_snapshot
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'placed', ?, ?)`,
      [
        orderNumber,
        req.user.id,
        addr.id,
        coupon?.id || null,
        totals.subtotal,
        totals.discountAmount,
        totals.shippingFee,
        totals.taxAmount,
        totals.totalAmount,
        paymentMethod,
        shippingSnapshot,
        coupon?.code || null,
      ]
    );
    const orderId = orderRes.insertId;

    // 4. Insert order_items snapshot & deduct variant stock
    for (const item of items) {
      await conn.query(
        `INSERT INTO order_items (
          order_id, product_id, variant_id, title_snapshot, brand_snapshot,
          image_snapshot, size_snapshot, color_snapshot, unit_price, qty, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.variant_id,
          item.title,
          item.brand,
          item.image_url,
          item.size,
          item.color,
          item.unit_price,
          item.qty,
          item.line_total,
        ]
      );
      await conn.query(
        'UPDATE product_variants SET stock_qty = stock_qty - ? WHERE id = ?',
        [item.qty, item.variant_id]
      );
    }

    if (coupon) {
      await conn.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [coupon.id]);
    }

    await conn.query(
      'INSERT INTO order_tracking_events (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, 'placed', paymentMethod === 'cod' ? 'Cash on Delivery order placed' : 'Awaiting Razorpay payment confirmation']
    );

    let razorpayOrder = null;
    if (paymentMethod === 'razorpay') {
      razorpayOrder = await createRazorpayOrder({
        amountInRupees: totals.totalAmount,
        receipt: orderNumber,
        notes: { order_id: String(orderId), user_id: String(req.user.id) },
      });
      await conn.query(
        `INSERT INTO payments (order_id, gateway, razorpay_order_id, amount, status)
         VALUES (?, 'razorpay', ?, ?, 'created')`,
        [orderId, razorpayOrder.id, totals.totalAmount]
      );
    } else {
      await conn.query(
        `INSERT INTO payments (order_id, gateway, method_detail, amount, status)
         VALUES (?, 'cod', 'Cash on Delivery', ?, 'created')`,
        [orderId, totals.totalAmount]
      );
    }

    // 5. Clear user's cart
    await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);

    await conn.commit();

    const [[orderRow]] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    const [orderItems] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);

    if (paymentMethod === 'cod') {
      notifyOrderPlaced({ user: req.user, order: orderRow, items: orderItems }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message:
        paymentMethod === 'cod'
          ? `Order ${orderNumber} placed successfully!`
          : 'Order created. Complete payment to confirm.',
      order: orderRow,
      items: orderItems,
      razorpay: razorpayOrder,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function verifyRazorpayPayment(req, res, next) {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature, method_detail } = req.body;

    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ? LIMIT 1',
      [Number(orderId), req.user.id]
    );
    if (!orders.length) return next(new AppError('Order not found.', 404));
    const order = orders[0];

    const isValid = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!isValid) {
      await pool.query("UPDATE orders SET payment_status = 'failed' WHERE id = ?", [order.id]);
      await pool.query("UPDATE payments SET status = 'failed' WHERE order_id = ?", [order.id]);
      return next(new AppError('Payment verification failed. Invalid signature.', 400));
    }

    await pool.query(
      `UPDATE payments
       SET razorpay_payment_id = ?, razorpay_signature = ?, method_detail = ?, status = 'captured', paid_at = NOW()
       WHERE order_id = ? AND razorpay_order_id = ?`,
      [razorpay_payment_id, razorpay_signature || 'mock_verified', method_detail || 'Razorpay', order.id, razorpay_order_id]
    );

    await pool.query(
      `UPDATE orders SET payment_status = 'paid', order_status = 'confirmed' WHERE id = ?`,
      [order.id]
    );
    await pool.query(
      'INSERT INTO order_tracking_events (order_id, status, note) VALUES (?, ?, ?)',
      [order.id, 'confirmed', 'Payment verified securely via Razorpay']
    );

    const [[updatedOrder]] = await pool.query('SELECT * FROM orders WHERE id = ?', [order.id]);
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);

    notifyOrderPlaced({ user: req.user, order: updatedOrder, items }).catch(() => {});

    res.json({
      success: true,
      message: `Payment verified! Order ${order.order_number} is confirmed.`,
      order: updatedOrder,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyOrders(req, res, next) {
  try {
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    if (!orders.length) return res.json({ success: true, orders: [] });

    const ids = orders.map((o) => o.id);
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id IN (?)', [ids]);
    const itemMap = {};
    for (const i of items) {
      if (!itemMap[i.order_id]) itemMap[i.order_id] = [];
      itemMap[i.order_id].push(i);
    }

    res.json({
      success: true,
      orders: orders.map((o) => ({
        ...o,
        shipping_snapshot:
          typeof o.shipping_snapshot_json === 'string'
            ? JSON.parse(o.shipping_snapshot_json)
            : o.shipping_snapshot_json,
        items: itemMap[o.id] || [],
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function getOrderDetail(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
    if (!orders.length) return next(new AppError('Order not found.', 404));
    const order = orders[0];

    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return next(new AppError('Not allowed to view this order.', 403));
    }

    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    const [tracking] = await pool.query(
      'SELECT status, note, created_at FROM order_tracking_events WHERE order_id = ? ORDER BY created_at ASC',
      [orderId]
    );
    const [payments] = await pool.query('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC', [orderId]);
    const [refunds] = await pool.query('SELECT * FROM refunds WHERE order_id = ? ORDER BY created_at DESC', [orderId]);
    const [returns] = await pool.query('SELECT * FROM returns WHERE order_id = ? ORDER BY created_at DESC', [orderId]);

    res.json({
      success: true,
      order: {
        ...order,
        shipping_snapshot:
          typeof order.shipping_snapshot_json === 'string'
            ? JSON.parse(order.shipping_snapshot_json)
            : order.shipping_snapshot_json,
        items,
        tracking,
        payments,
        refunds,
        returns,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function cancelOrder(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const orderId = Number(req.params.id);
    const reason = (req.body.reason || 'Cancelled by customer').trim();

    await conn.beginTransaction();
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!orders.length) {
      await conn.rollback();
      return next(new AppError('Order not found.', 404));
    }
    const order = orders[0];
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      await conn.rollback();
      return next(new AppError('Not allowed to cancel this order.', 403));
    }
    if (!['placed', 'confirmed', 'packed'].includes(order.order_status)) {
      await conn.rollback();
      return next(new AppError('This order has already shipped and cannot be cancelled.', 400));
    }

    // Restore stock for each item
    const [items] = await conn.query('SELECT variant_id, qty FROM order_items WHERE order_id = ?', [orderId]);
    for (const item of items) {
      if (item.variant_id) {
        await conn.query('UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?', [
          item.qty,
          item.variant_id,
        ]);
      }
    }

    let refundCreated = null;
    if (order.payment_status === 'paid') {
      const [payRows] = await conn.query(
        "SELECT * FROM payments WHERE order_id = ? AND status = 'captured' LIMIT 1",
        [orderId]
      );
      if (payRows.length) {
        const rpRefund = await createRazorpayRefund({
          razorpayPaymentId: payRows[0].razorpay_payment_id,
          amountInRupees: order.total_amount,
          notes: { order_number: order.order_number, reason },
        });
        await conn.query(
          `INSERT INTO refunds (payment_id, order_id, razorpay_refund_id, amount, reason, status)
           VALUES (?, ?, ?, ?, ?, 'processed')`,
          [payRows[0].id, orderId, rpRefund.id, order.total_amount, reason]
        );
        await conn.query("UPDATE payments SET status = 'refunded' WHERE id = ?", [payRows[0].id]);
        await conn.query("UPDATE orders SET payment_status = 'refunded' WHERE id = ?", [orderId]);
        refundCreated = rpRefund;
      }
    }

    await conn.query(
      "UPDATE orders SET order_status = 'cancelled', cancel_reason = ? WHERE id = ?",
      [reason, orderId]
    );
    await conn.query(
      'INSERT INTO order_tracking_events (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, 'cancelled', refundCreated ? `Cancelled. Refund initiated (${refundCreated.id}).` : reason]
    );

    await conn.commit();

    notifyOrderStatusChange({
      user: req.user,
      order,
      status: 'cancelled',
      note: refundCreated ? `Refund of ₹${order.total_amount} has been initiated.` : reason,
    }).catch(() => {});

    res.json({
      success: true,
      message: refundCreated
        ? 'Order cancelled and refund initiated!'
        : 'Order cancelled successfully.',
      refund: refundCreated,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function requestReturn(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const { reason } = req.body;
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ? LIMIT 1',
      [orderId, req.user.id]
    );
    if (!orders.length) return next(new AppError('Order not found.', 404));
    if (orders[0].order_status !== 'delivered') {
      return next(new AppError('Only delivered orders can be returned.', 400));
    }

    const [existing] = await pool.query('SELECT id FROM returns WHERE order_id = ?', [orderId]);
    if (existing.length) {
      return next(new AppError('A return request already exists for this order.', 409));
    }

    await pool.query(
      "INSERT INTO returns (order_id, user_id, reason, status) VALUES (?, ?, ?, 'requested')",
      [orderId, req.user.id, reason.trim()]
    );
    await pool.query(
      'INSERT INTO order_tracking_events (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, 'return_requested', `Return requested: ${reason.trim()}`]
    );

    res.status(201).json({
      success: true,
      message: 'Return request submitted! Our team will review it shortly.',
    });
  } catch (err) {
    next(err);
  }
}

async function downloadInvoice(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
    if (!orders.length) return next(new AppError('Order not found.', 404));
    const order = orders[0];

    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return next(new AppError('Not allowed to download this invoice.', 403));
    }

    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    const [[user]] = await pool.query('SELECT name, email, phone FROM users WHERE id = ?', [order.user_id]);
    streamInvoicePdf(res, { order, items, user });
  } catch (err) {
    next(err);
  }
}

async function getMyNotifications(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT id, channel, subject, message, status, created_at
       FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`,
      [req.user.id]
    );
    res.json({ success: true, notifications: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  placeOrder,
  verifyRazorpayPayment,
  getMyOrders,
  getOrderDetail,
  cancelOrder,
  requestReturn,
  downloadInvoice,
  getMyNotifications,
};
