import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { addStaff, getStaffByBusiness, updateStaff, deleteStaff, setStaffAvailability } from '../controllers/staff.controller';

const router = Router();
router.post('/', authenticate, requireRole('admin'), addStaff);
router.get('/business/:businessId', authenticate, getStaffByBusiness);
router.put('/:id', authenticate, requireRole('admin'), updateStaff);
router.delete('/:id', authenticate, requireRole('admin'), deleteStaff);
router.post('/availability', authenticate, requireRole('admin'), setStaffAvailability);
export default router;
