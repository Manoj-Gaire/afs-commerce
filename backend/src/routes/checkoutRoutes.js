import { Router } from 'express';
import { validateCheckout } from '../controllers/checkoutController.js';
import protect from '../middleware/authMiddleware.js';

const router = Router();

// All checkout routes require authentication.
router.use(protect);

// POST /api/checkout/validate — validate cart, prices, and stock without
// creating an order. Returns a server-computed order summary.
router.post('/validate', validateCheckout);

export default router;