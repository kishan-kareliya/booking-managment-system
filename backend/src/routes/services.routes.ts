import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { createService, getServicesByBusiness, updateService, deleteService } from '../controllers/services.controller';

const router = Router();
router.post('/', authenticate, requireRole('admin'), createService);
router.get('/business/:businessId', authenticate, getServicesByBusiness);
router.put('/:id', authenticate, requireRole('admin'), updateService);
router.delete('/:id', authenticate, requireRole('admin'), deleteService);
export default router;
