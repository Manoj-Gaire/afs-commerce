import { Router } from 'express';
import {
  getWishlist,
  removeWishlistItem,
  syncWishlist,
  toggleWishlistItem,
} from '../controllers/wishlistController.js';
import protect from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getWishlist);
router.put('/', syncWishlist);
router.post('/toggle', toggleWishlistItem);
router.delete('/items/:productId', removeWishlistItem);

export default router;
