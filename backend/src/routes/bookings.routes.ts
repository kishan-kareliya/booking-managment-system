import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getAvailableSlots, getAISuggestions, createBooking, getBookings,
  updateBookingStatus, rescheduleBooking, getDashboardStats,
  getCalendarBookings, getNotifications, markNotificationRead, chatbotSuggest
} from '../controllers/bookings.controller';

const router = Router();
// Availability
router.get('/slots', authenticate, getAvailableSlots);
router.get('/ai-suggestions', authenticate, getAISuggestions);
// Chat assistant
router.post('/chatbot', authenticate, chatbotSuggest);
// Bookings CRUD
router.get('/', authenticate, getBookings);
router.post('/', authenticate, createBooking);
router.put('/:id/status', authenticate, updateBookingStatus);
router.put('/:id/reschedule', authenticate, rescheduleBooking);
// Dashboard
router.get('/dashboard/:businessId', authenticate, requireRole('admin', 'staff'), getDashboardStats);
// Calendar
router.get('/calendar', authenticate, getCalendarBookings);
// Notifications
router.get('/notifications', authenticate, getNotifications);
router.put('/notifications/:id/read', authenticate, markNotificationRead);
export default router;
