const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { notifyOrderStatusChange } = require('../services/notificationService');
const { createRazorpayRefund } = require('../services/razorpayService');

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function getAnalytics(_req, res, next) {
  try {
    const [[totals]] = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN order_status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COUNT(*) AS total_orders,
        SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS delivered_orders,
        SUM(CASE WHEN order_status IN ('placed','confirmed','packed','shipped','out_for_delivery') THEN 1 ELSE 0 END) AS active_orders,
        (SELECT COUNT(*) FROM users WHERE role = 'customer') AS total_customers,
        (SELECT COUNT(*) FROM products WHERE is_active = TRUE) AS total_products,
        (SELECT COUNT(*) FROM product_variants WHERE stock_qty <= 5) AS low_stock_variants,
        (SELECT COUNT(*) FROM returns WHERE status = 'requested') AS pending_returns
      FROM orders
    `);

    const [dailySales] = await pool.query(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
             COUNT(*) AS orders,
             ROUND(SUM(total_amount), 2) AS revenue
      FROM orders
      WHERE order_status <> 'cancelled' AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY day
      ORDER BY day ASC
    `);

    const [categorySales] = await pool.query(`
      SELECT c.name AS category,
             COALESCE(SUM(oi.line_total), 0) AS revenue,
             COALESCE(SUM(oi.qty), 0) AS units
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.order_status <> 'cancelled'
      GROUP BY c.id, c.name
      ORDER BY revenue DESC
    `);

    const [statusBreakdown] = await pool.query(`
      SELECT order_status AS status, COUNT(*) AS count
      FROM orders
      GROUP BY order_status
    `);

    const [recentOrders] = await pool.query(`
      SELECT o.id, o.order_number, o.total_amount, o.payment_method, o.payment_status, o.order_status, o.created_at,
             u.name AS customer_name, u.email AS customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
      LIMIT 8
    `);

    res.json({
      success: true,
      totals: {
        totalRevenue: Number(totals.total_revenue || 0),
        totalOrders: Number(totals.total_orders || 0),
        deliveredOrders: Number(totals.delivered_orders || 0),
        activeOrders: Number(totals.active_orders || 0),
        totalCustomers: Number(totals.total_customers || 0),
        totalProducts: Number(totals.total_products || 0),
        lowStockVariants: Number(totals.low_stock_variants || 0),
        pendingReturns: Number(totals.pending_returns || 0),
      },
      dailySales,
      categorySales,
      statusBreakdown,
      recentOrders,
    });
  } catch (err) {
    next(err);
  }
}

// ---------- PRODUCTS ----------
async function listAdminProducts(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name,
             (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS primary_image,
             COALESCE((SELECT SUM(stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) AS total_stock,
             (SELECT COUNT(*) FROM product_variants pv WHERE pv.product_id = p.id) AS variant_count
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ORDER BY p.created_at DESC
    `);

    const [variants] = await pool.query('SELECT * FROM product_variants ORDER BY product_id, id');
    const varMap = {};
    for (const v of variants) {
      if (!varMap[v.product_id]) varMap[v.product_id] = [];
      varMap[v.product_id].push(v);
    }

    res.json({
      success: true,
      products: rows.map((p) => ({
        ...p,
        base_price: Number(p.base_price),
        sale_price: p.sale_price !== null ? Number(p.sale_price) : null,
        total_stock: Number(p.total_stock),
        variants: varMap[p.id] || [],
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      category_id,
      title,
      brand,
      description,
      material_care,
      base_price,
      sale_price,
      image_url,
      is_featured = false,
      is_trending = false,
      variants = [],
    } = req.body;

    const slug = `${slugify(title)}-${Date.now().toString().slice(-5)}`;
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO products (category_id, title, slug, brand, description, material_care, base_price, sale_price, is_featured, is_trending)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        title.trim(),
        slug,
        brand.trim(),
        description.trim(),
        material_care?.trim() || null,
        Number(base_price),
        sale_price ? Number(sale_price) : null,
        Boolean(is_featured),
        Boolean(is_trending),
      ]
    );
    const productId = result.insertId;

    const finalImage =
      image_url?.trim() ||
      (req.file ? `/uploads/${req.file.filename}` : null) ||
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80';

    await conn.query(
      'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 1, TRUE)',
      [productId, finalImage]
    );

    const parsedVariants = Array.isArray(variants)
      ? variants
      : JSON.parse(typeof variants === 'string' && variants ? variants : '[]');

    const variantList = parsedVariants.length
      ? parsedVariants
      : [{ size: 'One Size', color: 'Standard', color_hex: '#334155', stock_qty: 20 }];

    for (let i = 0; i < variantList.length; i++) {
      const v = variantList[i];
      const sku = v.sku || `SHP-${productId}-${i + 1}-${Date.now().toString().slice(-4)}`;
      await conn.query(
        'INSERT INTO product_variants (product_id, sku, size, color, color_hex, stock_qty) VALUES (?, ?, ?, ?, ?, ?)',
        [productId, sku, v.size || 'M', v.color || 'Default', v.color_hex || '#334155', Number(v.stock_qty ?? 10)]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'Product created!', productId });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { title, brand, category_id, description, material_care, base_price, sale_price, is_featured, is_trending, is_active } = req.body;
    await pool.query(
      `UPDATE products
       SET title=?, brand=?, category_id=?, description=?, material_care=?,
           base_price=?, sale_price=?, is_featured=?, is_trending=?, is_active=?
       WHERE id = ?`,
      [
        title.trim(),
        brand.trim(),
        Number(category_id),
        description.trim(),
        material_care || null,
        Number(base_price),
        sale_price !== '' && sale_price !== null && sale_price !== undefined ? Number(sale_price) : null,
        Boolean(is_featured),
        Boolean(is_trending),
        is_active === undefined ? true : Boolean(is_active),
        id,
      ]
    );
    res.json({ success: true, message: 'Product updated.' });
  } catch (err) {
    next(err);
  }
}

async function updateVariantStock(req, res, next) {
  try {
    const variantId = Number(req.params.variantId);
    const stockQty = Math.max(Number(req.body.stock_qty) || 0, 0);
    await pool.query('UPDATE product_variants SET stock_qty = ? WHERE id = ?', [stockQty, variantId]);
    res.json({ success: true, message: 'Inventory updated.' });
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    await pool.query('UPDATE products SET is_active = FALSE WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Product archived.' });
  } catch (err) {
    next(err);
  }
}

// ---------- ORDERS & REFUNDS ----------
async function listAllOrders(_req, res, next) {
  try {
    const [orders] = await pool.query(`
      SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
             (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
    `);
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const { status, note } = req.body;
    const allowed = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
    if (!allowed.includes(status)) return next(new AppError('Invalid order status.', 400));

    const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return next(new AppError('Order not found.', 404));

    await pool.query('UPDATE orders SET order_status = ? WHERE id = ?', [status, orderId]);
    if (status === 'delivered' && order.payment_method === 'cod') {
      await pool.query("UPDATE orders SET payment_status = 'paid' WHERE id = ?", [orderId]);
      await pool.query("UPDATE payments SET status = 'captured', paid_at = NOW() WHERE order_id = ?", [orderId]);
    }
    await pool.query(
      'INSERT INTO order_tracking_events (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, status, note || `Status updated to ${status.replace(/_/g, ' ')}`]
    );

    const [[customer]] = await pool.query('SELECT id, name, email, phone FROM users WHERE id = ?', [order.user_id]);
    if (customer) {
      notifyOrderStatusChange({ user: customer, order, status, note }).catch(() => {});
    }

    res.json({ success: true, message: 'Order status updated & customer notified.' });
  } catch (err) {
    next(err);
  }
}

async function listReturns(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT r.*, o.order_number, o.total_amount, o.payment_status, u.name AS customer_name, u.email AS customer_email
      FROM returns r
      JOIN orders o ON o.id = r.order_id
      JOIN users u ON u.id = r.user_id
      ORDER BY r.created_at DESC
    `);
    res.json({ success: true, returns: rows });
  } catch (err) {
    next(err);
  }
}

async function updateReturnStatus(req, res, next) {
  try {
    const returnId = Number(req.params.id);
    const { status, admin_note } = req.body;
    const [[ret]] = await pool.query('SELECT * FROM returns WHERE id = ?', [returnId]);
    if (!ret) return next(new AppError('Return request not found.', 404));

    await pool.query('UPDATE returns SET status = ?, admin_note = ? WHERE id = ?', [
      status,
      admin_note || null,
      returnId,
    ]);

    if (status === 'refunded') {
      const [[pay]] = await pool.query('SELECT * FROM payments WHERE order_id = ? LIMIT 1', [ret.order_id]);
      const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ?', [ret.order_id]);
      if (pay && order) {
        const rp = await createRazorpayRefund({
          razorpayPaymentId: pay.razorpay_payment_id,
          amountInRupees: order.total_amount,
          notes: { return_id: String(returnId) },
        });
        await pool.query(
          "INSERT INTO refunds (payment_id, order_id, razorpay_refund_id, amount, reason, status) VALUES (?, ?, ?, ?, ?, 'processed')",
          [pay.id, order.id, rp.id, order.total_amount, 'Return approved & refunded']
        );
        await pool.query("UPDATE payments SET status = 'refunded' WHERE id = ?", [pay.id]);
        await pool.query("UPDATE orders SET payment_status = 'refunded', order_status = 'returned' WHERE id = ?", [order.id]);
      }
    }

    res.json({ success: true, message: 'Return status updated.' });
  } catch (err) {
    next(err);
  }
}

// ---------- CUSTOMERS, PAYMENTS & COUPONS ----------
async function listCustomers(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT u.id, u.name, u.email, u.phone, u.role, u.email_verified, u.phone_verified, u.is_active, u.created_at,
             COUNT(o.id) AS order_count,
             COALESCE(SUM(CASE WHEN o.order_status <> 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_spent
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);
    res.json({ success: true, customers: rows });
  } catch (err) {
    next(err);
  }
}

async function toggleCustomerStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return next(new AppError('You cannot disable your own admin account.', 400));
    await pool.query('UPDATE users SET is_active = NOT is_active WHERE id = ?', [id]);
    res.json({ success: true, message: 'Customer status updated.' });
  } catch (err) {
    next(err);
  }
}

async function listPayments(_req, res, next) {
  try {
    const [payments] = await pool.query(`
      SELECT pay.*, o.order_number, u.name AS customer_name, u.email AS customer_email
      FROM payments pay
      JOIN orders o ON o.id = pay.order_id
      JOIN users u ON u.id = o.user_id
      ORDER BY pay.created_at DESC
    `);
    const [refunds] = await pool.query(`
      SELECT rf.*, o.order_number
      FROM refunds rf
      JOIN orders o ON o.id = rf.order_id
      ORDER BY rf.created_at DESC
    `);
    res.json({ success: true, payments, refunds });
  } catch (err) {
    next(err);
  }
}

async function listCoupons(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM coupons ORDER BY created_at DESC');
    res.json({ success: true, coupons: rows });
  } catch (err) {
    next(err);
  }
}

async function createCoupon(req, res, next) {
  try {
    const { code, description, discount_type, discount_value, min_order_amount = 0, max_discount, usage_limit, expires_at } = req.body;
    await pool.query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, expires_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        code.trim().toUpperCase(),
        description || null,
        discount_type,
        Number(discount_value),
        Number(min_order_amount),
        max_discount ? Number(max_discount) : null,
        usage_limit ? Number(usage_limit) : null,
        expires_at || null,
      ]
    );
    res.status(201).json({ success: true, message: 'Coupon created!' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return next(new AppError('Coupon code already exists.', 409));
    next(err);
  }
}

async function toggleCoupon(req, res, next) {
  try {
    await pool.query('UPDATE coupons SET is_active = NOT is_active WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Coupon updated.' });
  } catch (err) {
    next(err);
  }
}

async function deleteCoupon(req, res, next) {
  try {
    await pool.query('DELETE FROM coupons WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Coupon deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAnalytics,
  listAdminProducts,
  createProduct,
  updateProduct,
  updateVariantStock,
  deleteProduct,
  listAllOrders,
  updateOrderStatus,
  listReturns,
  updateReturnStatus,
  listCustomers,
  toggleCustomerStatus,
  listPayments,
  listCoupons,
  createCoupon,
  toggleCoupon,
  deleteCoupon,
};
