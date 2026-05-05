import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { createBusiness, getMyBusiness, getBusinessById, updateBusiness, setWorkingHours, getWorkingHours, addUnavailableDate, getAllBusinesses } from '../controllers/business.controller';

const router = Router();
router.get('/', authenticate, getAllBusinesses);
router.post('/', authenticate, requireRole('admin'), createBusiness);
router.get('/mine', authenticate, getMyBusiness);
router.get('/:id', authenticate, getBusinessById);
router.put('/:id', authenticate, requireRole('admin'), updateBusiness);
router.post('/working-hours', authenticate, requireRole('admin'), setWorkingHours);
router.get('/:businessId/working-hours', authenticate, getWorkingHours);
router.post('/unavailable-dates', authenticate, requireRole('admin'), addUnavailableDate);
export default router;
