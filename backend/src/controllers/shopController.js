const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { evaluateCoupon, calculateOrderTotals } = require('../utils/pricing');
const { enrichProductSummaries } = require('./productController');

async function ensureCart(userId, conn = pool) {
  await conn.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [userId]);
  const [rows] = await conn.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
  return rows[0].id;
}

async function fetchCartItems(cartId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT ci.id AS cart_item_id, ci.qty, ci.variant_id,
            pv.sku, pv.size, pv.color, pv.color_hex, pv.stock_qty, pv.price_override,
            p.id AS product_id, p.title, p.slug, p.brand, p.base_price, p.sale_price,
            (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url
     FROM cart_items ci
     JOIN product_variants pv ON pv.id = ci.variant_id
     JOIN products p ON p.id = pv.product_id
     WHERE ci.cart_id = ?
     ORDER BY ci.created_at DESC`,
    [cartId]
  );

  return rows.map((r) => {
    const unitPrice = Number(r.price_override ?? r.sale_price ?? r.base_price);
    return {
      ...r,
      unit_price: unitPrice,
      base_price: Number(r.base_price),
      line_total: Number((unitPrice * r.qty).toFixed(2)),
    };
  });
}

async function getCart(req, res, next) {
  try {
    const cartId = await ensureCart(req.user.id);
    const items = await fetchCartItems(cartId);
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    const summary = calculateOrderTotals(subtotal, 0);
    res.json({ success: true, items, summary, itemCount: items.reduce((s, i) => s + i.qty, 0) });
  } catch (err) {
    next(err);
  }
}

async function addToCart(req, res, next) {
  try {
    const { variantId, qty = 1 } = req.body;
    const quantity = Math.max(Number(qty) || 1, 1);

    const [vRows] = await pool.query(
      'SELECT id, stock_qty FROM product_variants WHERE id = ? LIMIT 1',
      [Number(variantId)]
    );
    if (!vRows.length) return next(new AppError('Selected product option not found.', 404));

    const cartId = await ensureCart(req.user.id);
    const [existing] = await pool.query(
      'SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?',
      [cartId, Number(variantId)]
    );
    const newQty = (existing[0]?.qty || 0) + quantity;
    if (newQty > vRows[0].stock_qty) {
      return next(new AppError(`Only ${vRows[0].stock_qty} item(s) available in stock.`, 400));
    }

    await pool.query(
      `INSERT INTO cart_items (cart_id, variant_id, qty)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE qty = VALUES(qty)`,
      [cartId, Number(variantId), newQty]
    );

    const items = await fetchCartItems(cartId);
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    res.status(201).json({
      success: true,
      message: 'Added to bag!',
      items,
      summary: calculateOrderTotals(subtotal, 0),
      itemCount: items.reduce((s, i) => s + i.qty, 0),
    });
  } catch (err) {
    next(err);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    const qty = Number(req.body.qty);
    const cartId = await ensureCart(req.user.id);

    const [rows] = await pool.query(
      `SELECT ci.id, pv.stock_qty
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       WHERE ci.id = ? AND ci.cart_id = ?`,
      [itemId, cartId]
    );
    if (!rows.length) return next(new AppError('Cart item not found.', 404));

    if (qty <= 0) {
      await pool.query('DELETE FROM cart_items WHERE id = ?', [itemId]);
    } else if (qty > rows[0].stock_qty) {
      return next(new AppError(`Only ${rows[0].stock_qty} left in stock.`, 400));
    } else {
      await pool.query('UPDATE cart_items SET qty = ? WHERE id = ?', [qty, itemId]);
    }

    const items = await fetchCartItems(cartId);
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    res.json({
      success: true,
      items,
      summary: calculateOrderTotals(subtotal, 0),
      itemCount: items.reduce((s, i) => s + i.qty, 0),
    });
  } catch (err) {
    next(err);
  }
}

async function removeCartItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    const cartId = await ensureCart(req.user.id);
    await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [itemId, cartId]);

    const items = await fetchCartItems(cartId);
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    res.json({
      success: true,
      message: 'Removed from bag.',
      items,
      summary: calculateOrderTotals(subtotal, 0),
      itemCount: items.reduce((s, i) => s + i.qty, 0),
    });
  } catch (err) {
    next(err);
  }
}

// ---------- WISHLIST ----------
async function getWishlist(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug, w.created_at AS saved_at
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE w.user_id = ? AND p.is_active = TRUE
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    const items = await enrichProductSummaries(rows);
    res.json({ success: true, items, productIds: items.map((i) => i.id) });
  } catch (err) {
    next(err);
  }
}

async function toggleWishlist(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    const [prod] = await pool.query('SELECT id FROM products WHERE id = ? AND is_active = TRUE', [productId]);
    if (!prod.length) return next(new AppError('Product not found.', 404));

    const [existing] = await pool.query(
      'SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );
    let saved = false;
    if (existing.length > 0) {
      await pool.query('DELETE FROM wishlists WHERE id = ?', [existing[0].id]);
    } else {
      await pool.query('INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)', [req.user.id, productId]);
      saved = true;
    }

    res.json({ success: true, saved, message: saved ? 'Saved to wishlist!' : 'Removed from wishlist.' });
  } catch (err) {
    next(err);
  }
}

// ---------- ADDRESSES ----------
async function listAddresses(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
      [req.user.id]
    );
    res.json({ success: true, addresses: rows });
  } catch (err) {
    next(err);
  }
}

async function createAddress(req, res, next) {
  try {
    const { full_name, phone, line1, line2, landmark, city, state, pincode, label = 'Home', is_default = false } = req.body;
    if (is_default) {
      await pool.query('UPDATE addresses SET is_default = FALSE WHERE user_id = ?', [req.user.id]);
    }
    const [result] = await pool.query(
      `INSERT INTO addresses (user_id, full_name, phone, line1, line2, landmark, city, state, pincode, label, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, full_name.trim(), phone.trim(), line1.trim(), line2?.trim() || null, landmark?.trim() || null, city.trim(), state.trim(), pincode.trim(), label, Boolean(is_default)]
    );
    const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Address saved.', address: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateAddress(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { full_name, phone, line1, line2, landmark, city, state, pincode, label = 'Home', is_default = false } = req.body;
    const [existing] = await pool.query('SELECT id FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (!existing.length) return next(new AppError('Address not found.', 404));

    if (is_default) {
      await pool.query('UPDATE addresses SET is_default = FALSE WHERE user_id = ?', [req.user.id]);
    }
    await pool.query(
      `UPDATE addresses SET full_name=?, phone=?, line1=?, line2=?, landmark=?, city=?, state=?, pincode=?, label=?, is_default=?
       WHERE id = ? AND user_id = ?`,
      [full_name.trim(), phone.trim(), line1.trim(), line2?.trim() || null, landmark?.trim() || null, city.trim(), state.trim(), pincode.trim(), label, Boolean(is_default), id, req.user.id]
    );
    const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [id]);
    res.json({ success: true, message: 'Address updated.', address: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteAddress(req, res, next) {
  try {
    await pool.query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
    res.json({ success: true, message: 'Address deleted.' });
  } catch (err) {
    next(err);
  }
}

// ---------- COUPONS ----------
async function listActiveCoupons(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT code, description, discount_type, discount_value, min_order_amount, max_discount, expires_at
       FROM coupons
       WHERE is_active = TRUE AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY min_order_amount ASC`
    );
    res.json({ success: true, coupons: rows });
  } catch (err) {
    next(err);
  }
}

async function applyCoupon(req, res, next) {
  try {
    const { code } = req.body;
    const cartId = await ensureCart(req.user.id);
    const items = await fetchCartItems(cartId);
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    if (subtotal === 0) return next(new AppError('Your bag is empty.', 400));

    const { coupon, discountAmount } = await evaluateCoupon(code, subtotal);
    const summary = calculateOrderTotals(subtotal, discountAmount);

    res.json({
      success: true,
      message: `Coupon "${coupon.code}" applied! You saved ₹${discountAmount.toFixed(2)}.`,
      coupon: { code: coupon.code, description: coupon.description },
      summary,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  ensureCart,
  fetchCartItems,
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  getWishlist,
  toggleWishlist,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  listActiveCoupons,
  applyCoupon,
};
