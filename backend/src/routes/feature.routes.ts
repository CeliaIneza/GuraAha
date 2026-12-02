import { Router } from 'express';
import { FeatureController } from '../controllers/feature.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';

const router = Router();
const controller = new FeatureController();

// Public endpoint
router.get('/', controller.getAll);

// Admin management endpoints
router.post('/', authenticate, requireRole('ADMIN'), controller.create);
router.patch('/:id', authenticate, requireRole('ADMIN'), controller.update);
router.delete('/:id', authenticate, requireRole('ADMIN'), controller.delete);

export default router;
