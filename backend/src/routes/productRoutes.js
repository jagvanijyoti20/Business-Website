const express = require('express');
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const productCtrl = require('../controllers/productController');

const router = express.Router();

router.get('/categories', productCtrl.listCategories);
router.get('/products/filters', productCtrl.getFilters);
router.get('/products', productCtrl.listProducts);
router.get('/products/:slug', productCtrl.getProductBySlugOrId);

router.post(
  '/products/:id/reviews',
  requireAuth,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
    body('title').optional().trim().isLength({ max: 120 }),
    body('comment').optional().trim().isLength({ max: 1500 }),
  ],
  handleValidation,
  productCtrl.addOrUpdateReview
);

module.exports = router;
