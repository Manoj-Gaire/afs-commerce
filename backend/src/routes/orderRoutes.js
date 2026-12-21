import { Router } from 'express';
import {
  cancelOrder,
  createOrder,
  getAllOrders,
  getMyOrders,
  getOrderById,
  getOrderStats,
  updateOrderStatus,
} from '../controllers/orderController.js';
import protect, { authorizeAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// --- Customer endpoints ----------------------------------------------------
router.post('/', protect, createOrder);
// Spec endpoint name plus the legacy /mine alias.
router.get('/my-orders', protect, getMyOrders);
router.get('/mine', protect, getMyOrders);
router.patch('/:id/cancel', protect, cancelOrder);

// --- Admin endpoints (spec paths) ------------------------------------------
router.get('/admin/all', protect, authorizeAdmin, getAllOrders);
router.get('/admin/stats', protect, authorizeAdmin, getOrderStats);
router.patch('/admin/:id/status', protect, authorizeAdmin, updateOrderStatus);
router.put('/admin/:id/status', protect, authorizeAdmin, updateOrderStatus);
router.get('/admin/:id', protect, authorizeAdmin, getOrderById);

// --- Legacy admin aliases (kept so older clients keep working) -------------
router.get('/', protect, authorizeAdmin, getAllOrders);
router.patch('/:id/status', protect, authorizeAdmin, updateOrderStatus);
router.put('/:id/status', protect, authorizeAdmin, updateOrderStatus);

// Individual order (owner or admin). Declared last so the static admin routes
// above are always matched first.
router.get('/:id', protect, getOrderById);

export default router;
