const express = require('express');
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const shop = require('../controllers/shopController');

const router = express.Router();

// Public list of active promo codes
router.get('/coupons', shop.listActiveCoupons);

// Cart
router.get('/cart', requireAuth, shop.getCart);
router.post(
  '/cart',
  requireAuth,
  [
    body('variantId').isInt({ min: 1 }).withMessage('Choose a size/color option.'),
    body('qty').optional().isInt({ min: 1, max: 20 }),
  ],
  handleValidation,
  shop.addToCart
);
router.patch('/cart/:itemId', requireAuth, shop.updateCartItem);
router.delete('/cart/:itemId', requireAuth, shop.removeCartItem);

// Wishlist
router.get('/wishlist', requireAuth, shop.getWishlist);
router.post('/wishlist/:productId', requireAuth, shop.toggleWishlist);

// Addresses
router.get('/addresses', requireAuth, shop.listAddresses);
router.post(
  '/addresses',
  requireAuth,
  [
    body('full_name').trim().isLength({ min: 2 }).withMessage('Full name is required.'),
    body('phone').trim().matches(/^[0-9+\-\s]{10,15}$/).withMessage('Valid phone number is required.'),
    body('line1').trim().isLength({ min: 4 }).withMessage('Street address is required.'),
    body('city').trim().notEmpty().withMessage('City is required.'),
    body('state').trim().notEmpty().withMessage('State is required.'),
    body('pincode').trim().matches(/^[0-9]{5,10}$/).withMessage('Valid pincode is required.'),
  ],
  handleValidation,
  shop.createAddress
);
router.put('/addresses/:id', requireAuth, shop.updateAddress);
router.delete('/addresses/:id', requireAuth, shop.deleteAddress);

// Coupons
router.post(
  '/coupons/apply',
  requireAuth,
  [body('code').trim().notEmpty().withMessage('Enter a coupon code.')],
  handleValidation,
  shop.applyCoupon
);

module.exports = router;
