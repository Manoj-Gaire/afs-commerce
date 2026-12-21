import { Router } from 'express';
import {
  getAllOrders,
  getOrderById,
  getOrderStats,
  updateOrderStatus,
} from '../controllers/orderController.js';
import protect, { authorizeAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// Every admin order endpoint requires a valid JWT and the admin role.
router.use(protect, authorizeAdmin);

router.get('/', getAllOrders);
router.get('/stats', getOrderStats);
router.get('/:id', getOrderById);
router.put('/:id/status', updateOrderStatus);
router.patch('/:id/status', updateOrderStatus);

export default router;
