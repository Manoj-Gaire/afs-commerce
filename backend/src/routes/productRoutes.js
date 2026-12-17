import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProductSuggestions,
  getProductMeta,
  getProducts,
  updateProduct,
  updateProductStock,
  toggleProductActive,
} from '../controllers/productController.js';
import {
  addProductImages,
  removeProductImage,
  removeProductImages,
  setProductPrimaryImage,
} from '../controllers/productImageController.js';
import protect, { authorizeAdmin, protectOptional } from '../middleware/authMiddleware.js';
import { uploadProductImages } from '../middleware/uploadMiddleware.js';

const router = Router();
// Public catalog read. `protectOptional` attaches req.user when an admin
// session is present so admins can include inactive products; anonymous and
// customer requests always get active products only.
router.get('/', protectOptional, getProducts);
router.get('/search/suggestions', getProductSuggestions);
router.get('/meta', getProductMeta);
router.get('/:id', getProductById);
router.patch('/:id/stock', protect, authorizeAdmin, updateProductStock);
router.patch('/:id/toggle-active', protect, authorizeAdmin, toggleProductActive);
router.post('/', protect, authorizeAdmin, uploadProductImages, createProduct);
router.put('/:id', protect, authorizeAdmin, uploadProductImages, updateProduct);
router.delete('/:id', protect, authorizeAdmin, deleteProduct);
// Image management (admin only). These use Cloudinary when configured.
router.post('/:id/images', protect, authorizeAdmin, uploadProductImages, addProductImages);
router.put('/:id/images', protect, authorizeAdmin, removeProductImages);
router.delete('/:id/images/:imageId', protect, authorizeAdmin, removeProductImage);
router.patch('/:id/images/:imageId/primary', protect, authorizeAdmin, setProductPrimaryImage);

export default router;
