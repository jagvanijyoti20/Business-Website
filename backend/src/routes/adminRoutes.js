const path = require('path');
const express = require('express');
const multer = require('multer');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const admin = require('../controllers/adminController');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '.jpg').toLowerCase();
    cb(null, `prod_${Date.now()}${safeExt}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Only image files are allowed.'));
  },
});

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/analytics', admin.getAnalytics);

// Products & Inventory
router.get('/products', admin.listAdminProducts);
router.post('/products', upload.single('image'), admin.createProduct);
router.put('/products/:id', admin.updateProduct);
router.delete('/products/:id', admin.deleteProduct);
router.patch('/variants/:variantId/stock', admin.updateVariantStock);

// Orders & Returns
router.get('/orders', admin.listAllOrders);
router.patch('/orders/:id/status', admin.updateOrderStatus);
router.get('/returns', admin.listReturns);
router.patch('/returns/:id', admin.updateReturnStatus);

// Customers & Payments
router.get('/customers', admin.listCustomers);
router.patch('/customers/:id/toggle', admin.toggleCustomerStatus);
router.get('/payments', admin.listPayments);

// Coupons
router.get('/coupons', admin.listCoupons);
router.post('/coupons', admin.createCoupon);
router.patch('/coupons/:id/toggle', admin.toggleCoupon);
router.delete('/coupons/:id', admin.deleteCoupon);

module.exports = router;
