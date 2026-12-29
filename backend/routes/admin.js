const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const couponController = require('../controllers/couponController');
const reviewController = require('../controllers/reviewController');
const settingsController = require('../controllers/settingsController');
const { authedRateLimiter } = require('../middleware/rateLimiter');
const { validateUpdateOrderStatus, validateParamObjectId } = require('../middleware/inputValidator');
const { validateCreateProduct, validateUpdateProduct } = require('../middleware/productValidator');
const { validateCreateCoupon, validateUpdateCoupon } = require('../middleware/couponValidator');

// Admin only
const isAdmin = (req, res, next) => {
  if (req.user && req.user.isAdmin) return next();
  return res.status(403).json({ message: 'Access denied, admin only' });
};

router.use(isAdmin);
router.use(authedRateLimiter);

router.get('/stats', adminController.getStats);
router.get('/users', adminController.getUsers);

router.get('/products', adminController.getProducts);
router.post('/products', validateCreateProduct, adminController.addProduct);
router.put('/products/reorder', adminController.reorderProducts);
router.put('/products/:id', validateParamObjectId, validateUpdateProduct, adminController.updateProduct);
router.delete('/products/:id', validateParamObjectId, adminController.deleteProduct);

router.get('/coupons', couponController.listCoupons);
router.post('/coupons', validateCreateCoupon, couponController.createCoupon);
router.put('/coupons/:id', validateParamObjectId, validateUpdateCoupon, couponController.updateCoupon);
router.delete('/coupons/:id', validateParamObjectId, couponController.deleteCoupon);

router.get('/reviews', reviewController.listReviews);
router.put('/reviews/:id', reviewController.checkReviewId, reviewController.updateReview);
router.delete('/reviews/:id', reviewController.checkReviewId, reviewController.deleteReview);

router.get('/settings', settingsController.getAdminSettings);
router.put('/settings', settingsController.updateSettings);

router.get('/media', adminController.listMedia);
router.post('/media', adminController.uploadMedia);

router.get('/orders', adminController.getOrders);
router.put('/orders/:id/status', validateParamObjectId, validateUpdateOrderStatus, adminController.updateOrderStatus);

module.exports = router;
