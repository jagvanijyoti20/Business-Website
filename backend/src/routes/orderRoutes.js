const express = require('express');
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const order = require('../controllers/orderController');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/orders',
  [
    body('addressId').isInt({ min: 1 }).withMessage('Select a delivery address.'),
    body('paymentMethod').isIn(['cod', 'razorpay']).withMessage('Select COD or Razorpay.'),
  ],
  handleValidation,
  order.placeOrder
);

router.post('/payments/razorpay/verify', order.verifyRazorpayPayment);
router.get('/orders', order.getMyOrders);
router.get('/orders/:id', order.getOrderDetail);
router.post('/orders/:id/cancel', order.cancelOrder);
router.post(
  '/orders/:id/return',
  [body('reason').trim().isLength({ min: 5 }).withMessage('Please share a short reason for return.')],
  handleValidation,
  order.requestReturn
);
router.get('/orders/:id/invoice', order.downloadInvoice);
router.get('/notifications', order.getMyNotifications);

module.exports = router;
