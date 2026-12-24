const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

// Attach primary image + available colors/sizes/stock summary onto a list of product rows
async function enrichProductSummaries(products) {
  if (!products.length) return [];
  const ids = products.map((p) => p.id);

  const [images] = await pool.query(
    `SELECT product_id, image_url, is_primary, sort_order
     FROM product_images WHERE product_id IN (?) ORDER BY is_primary DESC, sort_order ASC`,
    [ids]
  );

  const [variants] = await pool.query(
    `SELECT product_id, id, size, color, color_hex, stock_qty, price_override
     FROM product_variants WHERE product_id IN (?)`,
    [ids]
  );

  const imgMap = {};
  for (const img of images) {
    if (!imgMap[img.product_id]) imgMap[img.product_id] = [];
    imgMap[img.product_id].push(img.image_url);
  }

  const varMap = {};
  for (const v of variants) {
    if (!varMap[v.product_id]) varMap[v.product_id] = [];
    varMap[v.product_id].push(v);
  }

  return products.map((p) => {
    const pImages = imgMap[p.id] || [];
    const pVars = varMap[p.id] || [];
    const totalStock = pVars.reduce((sum, v) => sum + Number(v.stock_qty || 0), 0);
    const effectivePrice = p.sale_price !== null ? Number(p.sale_price) : Number(p.base_price);
    const discountPct =
      p.sale_price !== null && Number(p.base_price) > 0
        ? Math.round(((Number(p.base_price) - Number(p.sale_price)) / Number(p.base_price)) * 100)
        : 0;

    return {
      ...p,
      base_price: Number(p.base_price),
      sale_price: p.sale_price !== null ? Number(p.sale_price) : null,
      effective_price: effectivePrice,
      discount_pct: discountPct,
      avg_rating: Number(p.avg_rating || 0),
      primary_image: pImages[0] || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80',
      images: pImages,
      sizes: [...new Set(pVars.map((v) => v.size))],
      colors: [...new Set(pVars.map((v) => v.color))],
      total_stock: totalStock,
      default_variant_id: pVars.find((v) => v.stock_qty > 0)?.id || pVars[0]?.id || null,
    };
  });
}

async function listCategories(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.sort_order,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
       WHERE c.is_active = TRUE
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    );
    res.json({ success: true, categories: rows });
  } catch (err) {
    next(err);
  }
}

async function listProducts(req, res, next) {
  try {
    const {
      q,
      category,
      brand,
      size,
      color,
      minPrice,
      maxPrice,
      minRating,
      featured,
      trending,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const where = ['p.is_active = TRUE'];
    const params = [];

    if (category) {
      where.push('c.slug = ?');
      params.push(category.trim().toLowerCase());
    }
    if (brand) {
      const brandList = brand.split(',').map((b) => b.trim()).filter(Boolean);
      if (brandList.length) {
        where.push(`p.brand IN (${brandList.map(() => '?').join(',')})`);
        params.push(...brandList);
      }
    }
    if (q && q.trim()) {
      const like = `%${q.trim()}%`;
      where.push('(p.title LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
      params.push(like, like, like, like);
    }
    if (minPrice !== undefined && minPrice !== '') {
      where.push('COALESCE(p.sale_price, p.base_price) >= ?');
      params.push(Number(minPrice));
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      where.push('COALESCE(p.sale_price, p.base_price) <= ?');
      params.push(Number(maxPrice));
    }
    if (minRating !== undefined && minRating !== '') {
      where.push('p.avg_rating >= ?');
      params.push(Number(minRating));
    }
    if (featured === 'true') where.push('p.is_featured = TRUE');
    if (trending === 'true') where.push('p.is_trending = TRUE');

    if (size) {
      where.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.size = ? AND pv.stock_qty > 0)');
      params.push(size.trim());
    }
    if (color) {
      where.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.color = ?)');
      params.push(color.trim());
    }

    const orderMap = {
      newest: 'p.created_at DESC',
      price_asc: 'COALESCE(p.sale_price, p.base_price) ASC',
      price_desc: 'COALESCE(p.sale_price, p.base_price) DESC',
      rating: 'p.avg_rating DESC, p.review_count DESC',
      discount: '((p.base_price - COALESCE(p.sale_price, p.base_price)) / p.base_price) DESC',
    };
    const orderBy = orderMap[sort] || orderMap.newest;

    const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 48);
    const safePage = Math.max(Number(page) || 1, 1);
    const offset = (safePage - 1) * safeLimit;
    const whereClause = where.join(' AND ');

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${whereClause}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    const products = await enrichProductSummaries(rows);

    res.json({
      success: true,
      products,
      pagination: {
        total: Number(countRow.total),
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(Number(countRow.total) / safeLimit),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getFilters(req, res, next) {
  try {
    const { category } = req.query;
    const catWhere = category ? 'AND c.slug = ?' : '';
    const params = category ? [category.trim().toLowerCase()] : [];

    const [brands] = await pool.query(
      `SELECT DISTINCT p.brand
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE ${catWhere}
       ORDER BY p.brand ASC`,
      params
    );

    const [sizes] = await pool.query(
      `SELECT DISTINCT pv.size
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE ${catWhere}
       ORDER BY pv.size ASC`,
      params
    );

    const [colors] = await pool.query(
      `SELECT DISTINCT pv.color, pv.color_hex
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE ${catWhere}
       ORDER BY pv.color ASC`,
      params
    );

    const [[priceRange]] = await pool.query(
      `SELECT MIN(COALESCE(p.sale_price, p.base_price)) AS min_price,
              MAX(COALESCE(p.sale_price, p.base_price)) AS max_price
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE ${catWhere}`,
      params
    );

    res.json({
      success: true,
      brands: brands.map((b) => b.brand),
      sizes: sizes.map((s) => s.size),
      colors,
      priceRange: {
        min: Number(priceRange?.min_price || 0),
        max: Number(priceRange?.max_price || 10000),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getProductBySlugOrId(req, res, next) {
  try {
    const key = req.params.slug;
    const isNumeric = /^\d+$/.test(key);

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE AND ${isNumeric ? 'p.id = ?' : 'p.slug = ?'}
       LIMIT 1`,
      [isNumeric ? Number(key) : key]
    );

    if (!rows.length) {
      return next(new AppError('Product not found.', 404));
    }

    const product = rows[0];
    const [images] = await pool.query(
      'SELECT id, image_url, is_primary, sort_order FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC',
      [product.id]
    );
    const [variants] = await pool.query(
      'SELECT id, sku, size, color, color_hex, price_override, stock_qty FROM product_variants WHERE product_id = ? ORDER BY id ASC',
      [product.id]
    );
    const [reviews] = await pool.query(
      `SELECT r.id, r.rating, r.title, r.comment, r.is_verified_purchase, r.created_at, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [product.id]
    );
    const [relatedRows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE AND p.category_id = ? AND p.id <> ?
       ORDER BY p.is_featured DESC, p.avg_rating DESC
       LIMIT 4`,
      [product.category_id, product.id]
    );
    const related = await enrichProductSummaries(relatedRows);

    const basePrice = Number(product.base_price);
    const salePrice = product.sale_price !== null ? Number(product.sale_price) : null;
    const discountPct = salePrice !== null && basePrice > 0 ? Math.round(((basePrice - salePrice) / basePrice) * 100) : 0;

    res.json({
      success: true,
      product: {
        ...product,
        base_price: basePrice,
        sale_price: salePrice,
        effective_price: salePrice ?? basePrice,
        discount_pct: discountPct,
        avg_rating: Number(product.avg_rating || 0),
        images,
        variants,
        reviews,
      },
      related,
    });
  } catch (err) {
    next(err);
  }
}

async function addOrUpdateReview(req, res, next) {
  try {
    const productId = Number(req.params.id);
    const { rating, title, comment } = req.body;

    const [prodRows] = await pool.query('SELECT id FROM products WHERE id = ? AND is_active = TRUE', [productId]);
    if (!prodRows.length) return next(new AppError('Product not found.', 404));

    // Check if the customer actually purchased this product
    const [orderCheck] = await pool.query(
      `SELECT oi.id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.order_status <> 'cancelled'
       LIMIT 1`,
      [req.user.id, productId]
    );
    const isVerifiedPurchase = orderCheck.length > 0;

    await pool.query(
      `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         rating = VALUES(rating),
         title = VALUES(title),
         comment = VALUES(comment),
         is_verified_purchase = VALUES(is_verified_purchase)`,
      [productId, req.user.id, Number(rating), title?.trim() || null, comment?.trim() || null, isVerifiedPurchase]
    );

    // Recalculate product average rating & count
    await pool.query(
      `UPDATE products p
       SET avg_rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE product_id = p.id), 0),
           review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = p.id)
       WHERE p.id = ?`,
      [productId]
    );

    res.status(201).json({
      success: true,
      message: 'Thanks! Your review has been saved.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCategories,
  listProducts,
  getFilters,
  getProductBySlugOrId,
  addOrUpdateReview,
  enrichProductSummaries,
};
