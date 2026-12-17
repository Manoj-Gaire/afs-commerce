import { Router } from 'express';
import { sendContactMessage, subscribeNewsletter } from '../controllers/siteController.js';

const router = Router();

router.post('/newsletter/subscribe', subscribeNewsletter);
router.post('/contact', sendContactMessage);

export default router;
