import { Router } from 'express';
import {
  createOrder,
  getAllOrders,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
} from '../controllers/orderController.js';
import protect, { authorizeAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', protect, createOrder);
// Spec endpoint name plus the legacy /mine alias.
router.get('/my-orders', protect, getMyOrders);
router.get('/mine', protect, getMyOrders);
router.get('/', protect, authorizeAdmin, getAllOrders);
router.get('/:id', protect, getOrderById);
// Legacy admin routes (kept so older clients keep working).
router.patch('/:id/status', protect, authorizeAdmin, updateOrderStatus);
router.put('/:id/status', protect, authorizeAdmin, updateOrderStatus);

export default router;
