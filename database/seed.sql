-- ============================================================
-- ShopSphere Seed Data (MySQL 8.0)
-- ============================================================
-- Run AFTER schema.sql:
--   mysql -u root -p < database/seed.sql
--
-- Demo Accounts (use email OTP or mobile OTP to sign in; passwords are no longer used):
--   Admin:    admin@shopsphere.com   / Admin@123
--   Customer: priya@example.com      / Demo@123
-- ============================================================

USE shopsphere_db;

-- 1. USERS (passwords hashed with bcryptjs)
INSERT INTO users (id, name, email, phone, password_hash, role, email_verified, phone_verified) VALUES
(1, 'ShopSphere Admin', 'admin@shopsphere.com', '9800000001', '$2a$10$KGNMTkhDeExJrMiOxdeTs.6a6m6iXMBywvXPd1UTyDo6J2JIM.Psa', 'admin', TRUE, TRUE),
(2, 'Priya Sharma', 'priya@example.com', '9876543210', '$2a$10$W4Z0hH7vFUJgkpanJdynOex1jLOhuhrvshqDeqcX2Hj7nvg5BYgPK', 'customer', TRUE, TRUE),
(3, 'Rahul Verma', 'rahul@example.com', '9876543211', '$2a$10$W4Z0hH7vFUJgkpanJdynOex1jLOhuhrvshqDeqcX2Hj7nvg5BYgPK', 'customer', TRUE, FALSE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO carts (user_id) VALUES (1), (2), (3)
ON DUPLICATE KEY UPDATE user_id = VALUES(user_id);

-- 2. CATEGORIES (Men, Women, Kids, Beauty, Lifestyle)
INSERT INTO categories (id, name, slug, description, image_url, sort_order) VALUES
(1, 'Men', 'men', 'Smart shirts, denim, sneakers & everyday menswear', 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=800&q=80', 1),
(2, 'Women', 'women', 'Dresses, kurtis, blazers, tops & seasonal styles', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=800&q=80', 2),
(3, 'Kids', 'kids', 'Playful, comfy clothing & footwear for little ones', 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80', 3),
(4, 'Beauty', 'beauty', 'Skincare serums, lipsticks, fragrances & grooming', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80', 4),
(5, 'Lifestyle', 'lifestyle', 'Watches, bags, sunglasses, decor & travel gear', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80', 5)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 3. PRODUCTS (20 curated products — 4 per category)
INSERT INTO products (id, category_id, title, slug, brand, description, material_care, base_price, sale_price, avg_rating, review_count, is_featured, is_trending) VALUES
-- MEN
(1, 1, 'Slim Fit Oxford Cotton Shirt', 'slim-fit-oxford-cotton-shirt', 'Roadster', 'Crisp, breathable 100% cotton Oxford shirt tailored for office and weekend wear. Features a button-down collar and curved hem.', '100% Cotton. Machine wash cold.', 1999.00, 1199.00, 4.50, 2, TRUE, TRUE),
(2, 1, 'Mid-Wash Stretch Tapered Jeans', 'mid-wash-stretch-tapered-jeans', 'Highlander', 'Modern tapered denim crafted with 2% elastane for all-day comfort. Classic 5-pocket styling with subtle fading.', '98% Cotton, 2% Elastane. Wash inside out.', 2799.00, 1699.00, 4.00, 1, TRUE, FALSE),
(3, 1, 'Urban Knit Running Sneakers', 'urban-knit-running-sneakers', 'StrideX', 'Lightweight breathable knit uppers with responsive cushioned foam soles designed for gym sessions and city commutes.', 'Mesh upper, EVA sole. Wipe clean.', 3999.00, 2499.00, 5.00, 1, FALSE, TRUE),
(4, 1, 'Classic Bomber Windbreaker Jacket', 'classic-bomber-windbreaker-jacket', 'HRX', 'Water-resistant zip-up bomber jacket with ribbed cuffs and zippered side pockets for effortless layering.', '100% Polyester. Gentle wash.', 3499.00, 2199.00, 4.50, 1, TRUE, TRUE),

-- WOMEN
(5, 2, 'Floral Wrap Midi Dress', 'floral-wrap-midi-dress', 'Vero Moda', 'Breezy georgette wrap dress with tie-waist silhouette and delicate botanical print. Perfect for brunch or evening outings.', 'Poly Georgette. Hand wash recommended.', 2999.00, 1799.00, 5.00, 1, TRUE, TRUE),
(6, 2, 'Embroidered Chanderi Kurta Set', 'embroidered-chanderi-kurta-set', 'Biba', 'Graceful festive straight kurta paired with wide-leg trousers and sheer organza dupatta with zari borders.', 'Chanderi Silk Blend. Dry clean only.', 4599.00, 2899.00, 4.50, 1, TRUE, TRUE),
(7, 2, 'Structured Tailored Linen Blazer', 'structured-tailored-linen-blazer', 'Mango', 'Sharp single-breasted blazer in breathable linen blend with satin lining and flap pockets.', 'Linen Viscose Blend. Dry clean.', 4999.00, 3299.00, 4.00, 1, FALSE, FALSE),
(8, 2, 'High-Rise Relaxed Cargo Trousers', 'high-rise-relaxed-cargo-trousers', 'Only', 'Trend-forward cotton twill cargo pants featuring utility pockets and adjustable ankle tabs.', '100% Cotton Twill. Machine wash.', 2599.00, 1599.00, 4.50, 1, TRUE, FALSE),

-- KIDS
(9, 3, 'Organic Cotton Graphic Tee Pack (3)', 'organic-cotton-graphic-tee-pack', 'Hopscotch', 'Super-soft pack of 3 playful printed t-shirts crafted from skin-friendly GOTS organic cotton.', '100% Organic Cotton. Machine wash warm.', 1499.00, 899.00, 5.00, 1, TRUE, TRUE),
(10, 3, 'Denim Dungaree & Striped Tee Set', 'denim-dungaree-striped-tee-set', 'Carter''s', 'Durable soft-wash denim overalls with adjustable straps paired with a cozy striped crew-neck tee.', 'Cotton Denim & Jersey. Machine wash.', 2199.00, 1399.00, 4.50, 1, TRUE, FALSE),
(11, 3, 'Twirl Party Tulle Frock', 'twirl-party-tulle-frock', 'Mini Klub', 'Sparkling layered tulle party dress lined with breathable cotton for itch-free comfort all celebration long.', 'Nylon Tulle, Cotton Lining. Hand wash.', 2499.00, 1599.00, 5.00, 1, FALSE, TRUE),
(12, 3, 'Velcro Light-Up Play Sneakers', 'velcro-light-up-play-sneakers', 'Puma Kids', 'Easy slip-on velcro sneakers with padded ankle support and non-slip rubber grip for active kids.', 'Synthetic & Mesh. Wipe clean.', 2299.00, 1499.00, 4.00, 1, FALSE, FALSE),

-- BEAUTY
(13, 4, 'Vitamin C 15% Glow Face Serum (30ml)', 'vitamin-c-glow-face-serum', 'Minimalist', 'Dermatologist-tested brightening serum with Vitamin C, Ferulic Acid, and Hyaluronic Acid for radiant skin.', 'Apply 3-4 drops on clean skin AM.', 799.00, 599.00, 4.80, 1, TRUE, TRUE),
(14, 4, 'Velvet Matte Liquid Lipstick Trio', 'velvet-matte-liquid-lipstick-trio', 'Nykaa Luxe', 'Transfer-proof, featherlight matte lipsticks enriched with Vitamin E in 3 universally flattering nude & rose shades.', 'Cruelty-free & Paraben-free.', 1499.00, 999.00, 4.50, 1, TRUE, TRUE),
(15, 4, 'Amber Woods Eau De Parfum (50ml)', 'amber-woods-eau-de-parfum', 'Skinn', 'Long-lasting unisex fragrance blending bergamot, cedarwood, warm amber, and soft musk notes.', 'Store in a cool dry place.', 2299.00, 1699.00, 5.00, 1, FALSE, TRUE),
(16, 4, 'Hydra-Barrier Ceramide Moisturizer (50g)', 'hydra-barrier-ceramide-moisturizer', 'Dot & Key', 'Fast-absorbing gel cream packed with 5 ceramides and rice water to lock in 72-hour hydration.', 'Suitable for all skin types.', 699.00, 499.00, 4.50, 1, FALSE, FALSE),

-- LIFESTYLE
(17, 5, 'Chronograph Minimalist Leather Watch', 'chronograph-minimalist-leather-watch', 'Fossil', 'Timeless brushed stainless-steel analog watch with genuine tan leather strap and 5 ATM water resistance.', 'Wipe with soft dry cloth.', 8999.00, 5999.00, 5.00, 1, TRUE, TRUE),
(18, 5, 'Vegan Leather Structured Tote Bag', 'vegan-leather-structured-tote-bag', 'Aldo', 'Spacious everyday work tote fits a 14-inch laptop with magnetic clasp, zip pocket, and detachable shoulder strap.', 'PU Vegan Leather. Spot clean.', 3999.00, 2499.00, 4.50, 1, TRUE, FALSE),
(19, 5, 'Polarized Aviator UV400 Sunglasses', 'polarized-aviator-uv400-sunglasses', 'Ray-Ban', 'Featherlight metal frame aviators with anti-glare polarized lenses delivering 100% UVA/UVB protection.', 'Includes hard case & microfiber cloth.', 5499.00, 3899.00, 4.50, 1, FALSE, TRUE),
(20, 5, 'Insulated Matte Travel Tumbler (900ml)', 'insulated-matte-travel-tumbler', 'Stanley Vibe', 'Double-wall vacuum stainless steel bottle keeps drinks ice cold for 24 hours or piping hot for 12 hours.', 'BPA-free. Hand wash recommended.', 1899.00, 1299.00, 4.80, 1, TRUE, TRUE)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 4. PRODUCT IMAGES
INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES
(1, 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(1, 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80', 2, FALSE),
(2, 'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(3, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(4, 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(5, 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(6, 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(7, 'https://images.unsplash.com/photo-1591369822096-ffd140ec948f?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(8, 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(9, 'https://images.unsplash.com/photo-1503944583220-79d8926ad5e2?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(10, 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(11, 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(12, 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(13, 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(14, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(15, 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(16, 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(17, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(18, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(19, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80', 1, TRUE),
(20, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80', 1, TRUE);

-- 5. PRODUCT VARIANTS (sizes, colors & stock)
INSERT INTO product_variants (product_id, sku, size, color, color_hex, stock_qty) VALUES
-- Men
(1, 'MEN-OXF-S-WHT', 'S', 'White', '#f8fafc', 15),
(1, 'MEN-OXF-M-WHT', 'M', 'White', '#f8fafc', 25),
(1, 'MEN-OXF-L-BLU', 'L', 'Sky Blue', '#7dd3fc', 20),
(1, 'MEN-OXF-XL-NVY', 'XL', 'Navy', '#1e3a8a', 12),
(2, 'MEN-JNS-30-BLU', '30', 'Mid Blue', '#3b82f6', 18),
(2, 'MEN-JNS-32-BLU', '32', 'Mid Blue', '#3b82f6', 30),
(2, 'MEN-JNS-34-BLK', '34', 'Charcoal', '#334155', 22),
(3, 'MEN-SNK-8-RED', 'UK 8', 'Crimson Red', '#dc2626', 14),
(3, 'MEN-SNK-9-RED', 'UK 9', 'Crimson Red', '#dc2626', 20),
(3, 'MEN-SNK-10-BLK', 'UK 10', 'Obsidian', '#0f172a', 16),
(4, 'MEN-JKT-M-BLK', 'M', 'Black', '#0f172a', 14),
(4, 'MEN-JKT-L-OLV', 'L', 'Olive', '#4d7c0f', 18),
(4, 'MEN-JKT-XL-BLK', 'XL', 'Black', '#0f172a', 10),
-- Women
(5, 'WMN-DRS-S-RS', 'S', 'Rose Print', '#f43f5e', 18),
(5, 'WMN-DRS-M-RS', 'M', 'Rose Print', '#f43f5e', 24),
(5, 'WMN-DRS-L-IVR', 'L', 'Ivory Floral', '#fef3c7', 16),
(6, 'WMN-KRT-S-PNK', 'S', 'Rani Pink', '#db2777', 12),
(6, 'WMN-KRT-M-PNK', 'M', 'Rani Pink', '#db2777', 20),
(6, 'WMN-KRT-L-GLD', 'L', 'Marigold', '#f59e0b', 15),
(7, 'WMN-BLZ-S-BG', 'S', 'Beige', '#d6d3d1', 10),
(7, 'WMN-BLZ-M-BG', 'M', 'Beige', '#d6d3d1', 14),
(7, 'WMN-BLZ-L-BLK', 'L', 'Black', '#0f172a', 12),
(8, 'WMN-CRG-28-KH', '28', 'Khaki', '#a8a29e', 20),
(8, 'WMN-CRG-30-KH', '30', 'Khaki', '#a8a29e', 25),
(8, 'WMN-CRG-32-OLV', '32', 'Olive', '#3f6212', 16),
-- Kids
(9, 'KID-TEE-4Y-MLT', '4-5Y', 'Multi Pack', '#38bdf8', 30),
(9, 'KID-TEE-6Y-MLT', '6-7Y', 'Multi Pack', '#38bdf8', 25),
(9, 'KID-TEE-8Y-MLT', '8-9Y', 'Multi Pack', '#38bdf8', 20),
(10, 'KID-DNG-4Y-BLU', '4-5Y', 'Denim Blue', '#2563eb', 15),
(10, 'KID-DNG-6Y-BLU', '6-7Y', 'Denim Blue', '#2563eb', 18),
(11, 'KID-FRK-3Y-PNK', '3-4Y', 'Blush Pink', '#f9a8d4', 12),
(11, 'KID-FRK-5Y-PNK', '5-6Y', 'Blush Pink', '#f9a8d4', 16),
(12, 'KID-SNK-1-NVY', 'UK 1', 'Navy/Neon', '#1d4ed8', 14),
(12, 'KID-SNK-2-PNK', 'UK 2', 'Berry', '#e11d48', 16),
-- Beauty
(13, 'BTY-SRM-30-CLR', '30ml', 'Clear', '#fde68a', 40),
(14, 'BTY-LIP-SET-RS', '3x4ml', 'Nude & Rose', '#be123c', 35),
(15, 'BTY-PRF-50-AMB', '50ml', 'Amber Gold', '#b45309', 22),
(16, 'BTY-MST-50-WHT', '50g', 'Fragrance Free', '#e2e8f0', 38),
-- Lifestyle
(17, 'LIF-WTC-OS-TAN', 'One Size', 'Tan Leather', '#92400e', 14),
(17, 'LIF-WTC-OS-BLK', 'One Size', 'Classic Black', '#0f172a', 18),
(18, 'LIF-BAG-OS-BRN', 'One Size', 'Cognac', '#7c2d12', 20),
(18, 'LIF-BAG-OS-BLK', 'One Size', 'Jet Black', '#0f172a', 24),
(19, 'LIF-SGL-OS-GLD', 'One Size', 'Gold/Green', '#ca8a04', 25),
(20, 'LIF-TMB-900-SAG', '900ml', 'Sage Green', '#64748b', 30),
(20, 'LIF-TMB-900-ROS', '900ml', 'Dusty Rose', '#fb7185', 28)
ON DUPLICATE KEY UPDATE stock_qty = VALUES(stock_qty);

-- 6. REVIEWS
INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase) VALUES
(1, 2, 5, 'Crisp fabric & perfect fit', 'Gifted this to my brother and the Oxford cotton feels genuinely premium after washes.', TRUE),
(1, 3, 4, 'Great office shirt', 'True to size and super comfortable for Mumbai weather.', TRUE),
(2, 2, 4, 'Stretchy and neat', 'Great taper without feeling too tight around the calves.', TRUE),
(3, 3, 5, 'Super lightweight!', 'Wore them for a 5km jog right out of the box. Zero discomfort.', TRUE),
(5, 2, 5, 'My favorite brunch dress', 'The wrap waist flatters really well and the print looks vibrant in sunlight.', TRUE),
(13, 2, 5, 'Visible glow in 2 weeks', 'Lightweight and non-sticky under sunscreen. Repurchasing!', TRUE),
(17, 3, 5, 'Looks twice the price', 'Minimalist dial and sturdy leather strap. Gets compliments at work.', TRUE)
ON DUPLICATE KEY UPDATE rating = VALUES(rating);

-- 7. COUPONS
INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, expires_at, is_active) VALUES
('WELCOME10', '10% off your first order (up to ₹500)', 'percent', 10.00, 799.00, 500.00, 1000, '2027-12-31 23:59:59', TRUE),
('FLAT300', 'Flat ₹300 off on orders above ₹1,999', 'flat', 300.00, 1999.00, 300.00, 500, '2027-12-31 23:59:59', TRUE),
('FESTIVE20', '20% festive discount (up to ₹1,000)', 'percent', 20.00, 2999.00, 1000.00, 500, '2027-12-31 23:59:59', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- 8. SAMPLE ADDRESS FOR DEMO CUSTOMER
INSERT INTO addresses (id, user_id, full_name, phone, line1, line2, city, state, pincode, label, is_default) VALUES
(1, 2, 'Priya Sharma', '9876543210', '402 Lotus Residency, MG Road', 'Indiranagar', 'Bengaluru', 'Karnataka', '560038', 'Home', TRUE)
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

-- 9. SAMPLE ORDER (gives Admin Dashboard & Order History real data right away)
INSERT INTO orders (id, order_number, user_id, address_id, coupon_id, subtotal, discount_amount, shipping_fee, tax_amount, total_amount, payment_method, payment_status, order_status, shipping_snapshot_json, coupon_code_snapshot, created_at) VALUES
(1, 'SHP-2026-1001', 2, 1, 1, 2398.00, 239.80, 0.00, 107.91, 2266.11, 'razorpay', 'paid', 'delivered',
 JSON_OBJECT('full_name','Priya Sharma','phone','9876543210','line1','402 Lotus Residency, MG Road','line2','Indiranagar','city','Bengaluru','state','Karnataka','pincode','560038','label','Home'),
 'WELCOME10', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(2, 'SHP-2026-1002', 3, NULL, NULL, 2499.00, 0.00, 0.00, 124.95, 2623.95, 'cod', 'pending', 'shipped',
 JSON_OBJECT('full_name','Rahul Verma','phone','9876543211','line1','18 Palm Avenue','city','Mumbai','state','Maharashtra','pincode','400050','label','Work'),
 NULL, DATE_SUB(NOW(), INTERVAL 1 DAY))
ON DUPLICATE KEY UPDATE order_status = VALUES(order_status);

INSERT INTO order_items (order_id, product_id, variant_id, title_snapshot, brand_snapshot, image_snapshot, size_snapshot, color_snapshot, unit_price, qty, line_total) VALUES
(1, 5, 15, 'Floral Wrap Midi Dress', 'Vero Moda', 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=900&q=80', 'M', 'Rose Print', 1799.00, 1, 1799.00),
(1, 13, 35, 'Vitamin C 15% Glow Face Serum (30ml)', 'Minimalist', 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80', '30ml', 'Clear', 599.00, 1, 599.00),
(2, 3, 9, 'Urban Knit Running Sneakers', 'StrideX', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80', 'UK 9', 'Crimson Red', 2499.00, 1, 2499.00);

INSERT INTO payments (order_id, gateway, razorpay_order_id, razorpay_payment_id, method_detail, amount, status, paid_at) VALUES
(1, 'razorpay', 'order_demo_1001', 'pay_demo_1001', 'UPI', 2266.11, 'captured', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(2, 'cod', NULL, NULL, 'Cash on Delivery', 2623.95, 'created', NULL);

INSERT INTO order_tracking_events (order_id, status, note, created_at) VALUES
(1, 'placed', 'Order placed successfully', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(1, 'confirmed', 'Payment verified via Razorpay', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(1, 'packed', 'Packed at Bengaluru fulfillment center', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 'shipped', 'Handed over to courier partner', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(1, 'delivered', 'Delivered to customer', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 'placed', 'COD order placed successfully', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 'confirmed', 'Order confirmed by ShopSphere', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 'shipped', 'In transit to Mumbai hub', NOW());
