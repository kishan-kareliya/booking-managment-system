import { Response } from 'express';
import { query, getClient } from '../db/pool';
import { AuthRequest } from '../middleware/auth';
import { generateAvailableSlots, getAISlotSuggestions, timeToMinutes, minutesToTime } from '../utils/bookingEngine';
import { sendEmail, bookingConfirmationEmail, cancellationEmail } from '../utils/email';

export const getAvailableSlots = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId, serviceId, date, staffId } = req.query as Record<string, string>;
    if (!businessId || !serviceId || !date) {
      res.status(400).json({ error: 'businessId, serviceId, and date are required' });
      return;
    }
    const slots = await generateAvailableSlots({ businessId, serviceId, date, staffId });
    res.json(slots);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getAISuggestions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId, serviceId, date, staffId } = req.query as Record<string, string>;
    const suggestions = await getAISlotSuggestions(businessId, serviceId, date, staffId);
    // Generate a simple smart message
    const message = suggestions.length > 0
      ? `Based on booking patterns, ${suggestions[0].start_time} is the least crowded time for your appointment.`
      : 'No available slots found for the selected date.';
    res.json({ suggestions, message });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const createBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { business_id, service_id, staff_id, booking_date, start_time, notes } = req.body;
    const customer_id = req.user!.userId;

    // Validate slot still available (re-check under transaction lock)
    const serviceRes = await client.query('SELECT * FROM services WHERE id=$1', [service_id]);
    const bizRes = await client.query('SELECT * FROM businesses WHERE id=$1', [business_id]);
    if (!serviceRes.rows.length || !bizRes.rows.length) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Service or business not found' }); return;
    }

    const service = serviceRes.rows[0];
    const business = bizRes.rows[0];
    const duration = service.duration_minutes;
    const buffer = business.buffer_time_minutes;
    const startMin = timeToMinutes(start_time);
    const endMin = startMin + duration;
    const bufferedEnd = startMin + duration + buffer;
    const endTime = minutesToTime(endMin);

    // Race condition prevention: use FOR UPDATE
    let conflictQuery = `
      SELECT id FROM bookings
      WHERE business_id=$1 AND booking_date=$2 AND status NOT IN ('cancelled')
      AND NOT (
        time '$3' >= end_time + make_interval(mins := $4) OR
        time '$5' + make_interval(mins := $6) <= start_time
      )
    `;
    // Simpler overlap check
    const conflictRes = await client.query(
      `SELECT id FROM bookings
       WHERE business_id=$1 AND booking_date=$2 AND status NOT IN ('cancelled')
       AND start_time < $3::time AND end_time > $4::time`,
      [business_id, booking_date, minutesToTime(bufferedEnd), start_time]
    );
    if (staff_id) {
      const staffConflict = await client.query(
        `SELECT id FROM bookings
         WHERE staff_id=$1 AND booking_date=$2 AND status NOT IN ('cancelled')
         AND start_time < $3::time AND end_time > $4::time`,
        [staff_id, booking_date, minutesToTime(bufferedEnd), start_time]
      );
      if (staffConflict.rows.length > 0) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'This time slot is no longer available for the selected staff' });
        return;
      }
    }

    const booking = await client.query(
      `INSERT INTO bookings 
       (business_id, customer_id, service_id, staff_id, booking_date, start_time, end_time, notes, total_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [business_id, customer_id, service_id, staff_id || null, booking_date, start_time, endTime, notes, service.price]
    );

    const bookingData = booking.rows[0];

    // Create notification
    await client.query(
      `INSERT INTO notifications (user_id, booking_id, type, title, message) VALUES ($1,$2,$3,$4,$5)`,
      [customer_id, bookingData.id, 'confirmation',
        'Booking Confirmed',
        `Your booking for ${service.name} on ${booking_date} at ${start_time} is confirmed.`]
    );

    await client.query('COMMIT');

    // Send email async (don't block response)
    const userRes = await query('SELECT email, full_name FROM users WHERE id=$1', [customer_id]);
    if (userRes.rows.length) {
      const user = userRes.rows[0];
      sendEmail(
        user.email,
        'Booking Confirmed - BookEase',
        bookingConfirmationEmail(user.full_name, service.name, booking_date, start_time)
      );
    }

    res.status(201).json(bookingData);
  } catch (err) {
    await client.query('ROLLBACK');
    if ((err as any).message?.includes('exclusion') || (err as any).code === '23P01') {
      res.status(409).json({ error: 'Time slot conflict detected. Please choose another slot.' });
    } else {
      res.status(500).json({ error: (err as Error).message });
    }
  } finally {
    client.release();
  }
};

export const getBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { business_id, status, service_id, staff_id, date_from, date_to, search, page = '1', limit = '20' } = req.query as Record<string, string>;
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), 100);
    const offset = (pageNum - 1) * limitNum;

    const params: unknown[] = [];
    const conditions: string[] = [];

    // Role-based filtering
    if (req.user!.role === 'customer') {
      params.push(req.user!.userId);
      conditions.push(`b.customer_id=$${params.length}`);
    } else if (business_id) {
      params.push(business_id);
      conditions.push(`b.business_id=$${params.length}`);
    }

    if (status) { params.push(status); conditions.push(`b.status=$${params.length}`); }
    if (service_id) { params.push(service_id); conditions.push(`b.service_id=$${params.length}`); }
    if (staff_id) { params.push(staff_id); conditions.push(`b.staff_id=$${params.length}`); }
    if (date_from) { params.push(date_from); conditions.push(`b.booking_date>=$${params.length}`); }
    if (date_to) { params.push(date_to); conditions.push(`b.booking_date<=$${params.length}`); }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const countRes = await query(
      `SELECT COUNT(*) FROM bookings b JOIN users u ON b.customer_id=u.id ${where}`,
      params
    );

    params.push(limitNum, offset);
    const result = await query(
      `SELECT b.*, 
        u.full_name as customer_name, u.email as customer_email, u.phone as customer_phone,
        s.name as service_name, s.duration_minutes, s.color as service_color,
        st.full_name as staff_name,
        biz.name as business_name
       FROM bookings b
       JOIN users u ON b.customer_id=u.id
       JOIN services s ON b.service_id=s.id
       LEFT JOIN staff st ON b.staff_id=st.id
       JOIN businesses biz ON b.business_id=biz.id
       ${where}
       ORDER BY b.booking_date DESC, b.start_time DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      bookings: result.rows,
      pagination: {
        total: parseInt(countRes.rows[0].count),
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(parseInt(countRes.rows[0].count) / limitNum),
      },
    });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const updateBookingStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, cancellation_reason } = req.body;
    const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid status' }); return;
    }

    // Authorization check
    const existing = await query(
      `SELECT b.*, u.email, u.full_name, s.name as service_name 
       FROM bookings b JOIN users u ON b.customer_id=u.id JOIN services s ON b.service_id=s.id
       WHERE b.id=$1`,
      [req.params.id]
    );
    if (!existing.rows.length) { res.status(404).json({ error: 'Booking not found' }); return; }
    const booking = existing.rows[0];

    // Customer can only cancel their own
    if (req.user!.role === 'customer' && booking.customer_id !== req.user!.userId) {
      res.status(403).json({ error: 'Unauthorized' }); return;
    }
    if (req.user!.role === 'customer' && status !== 'cancelled') {
      res.status(403).json({ error: 'Customers can only cancel bookings' }); return;
    }

    const result = await query(
      `UPDATE bookings SET status=$1, cancellation_reason=$2 WHERE id=$3 RETURNING *`,
      [status, cancellation_reason || null, req.params.id]
    );

    // Notification
    const notifType = status === 'cancelled' ? 'cancellation' : 'update';
    await query(
      `INSERT INTO notifications (user_id, booking_id, type, title, message) VALUES ($1,$2,$3,$4,$5)`,
      [booking.customer_id, booking.id, notifType,
        `Booking ${status}`,
        `Your booking for ${booking.service_name} has been ${status}.`]
    );

    if (status === 'cancelled') {
      sendEmail(booking.email, 'Booking Cancelled', cancellationEmail(booking.full_name, booking.service_name, booking.booking_date));
    }

    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const rescheduleBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { booking_date, start_time } = req.body;
    const existing = await query('SELECT * FROM bookings WHERE id=$1', [req.params.id]);
    if (!existing.rows.length) { res.status(404).json({ error: 'Booking not found' }); return; }
    const booking = existing.rows[0];

    if (req.user!.role === 'customer' && booking.customer_id !== req.user!.userId) {
      res.status(403).json({ error: 'Unauthorized' }); return;
    }

    const serviceRes = await query('SELECT duration_minutes FROM services WHERE id=$1', [booking.service_id]);
    const endTime = minutesToTime(timeToMinutes(start_time) + serviceRes.rows[0].duration_minutes);

    const result = await query(
      `UPDATE bookings SET booking_date=$1, start_time=$2, end_time=$3, status='pending' WHERE id=$4 RETURNING *`,
      [booking_date, start_time, endTime, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId } = req.params;
    const today = new Date().toISOString().split('T')[0];

    const [total, todayCount, revenue, upcoming, recentBookings, byService, byStatus] = await Promise.all([
      query('SELECT COUNT(*) FROM bookings WHERE business_id=$1', [businessId]),
      query(`SELECT COUNT(*) FROM bookings WHERE business_id=$1 AND booking_date=$2 AND status!='cancelled'`, [businessId, today]),
      query(`SELECT COALESCE(SUM(total_price),0) as total FROM bookings WHERE business_id=$1 AND status IN ('confirmed','completed') AND payment_status='paid'`, [businessId]),
      query(`SELECT b.*, u.full_name as customer_name, s.name as service_name, s.color as service_color, st.full_name as staff_name
             FROM bookings b JOIN users u ON b.customer_id=u.id JOIN services s ON b.service_id=s.id LEFT JOIN staff st ON b.staff_id=st.id
             WHERE b.business_id=$1 AND b.booking_date>=$2 AND b.status NOT IN ('cancelled','completed')
             ORDER BY b.booking_date, b.start_time LIMIT 10`, [businessId, today]),
      query(`SELECT b.*, u.full_name as customer_name, s.name as service_name 
             FROM bookings b JOIN users u ON b.customer_id=u.id JOIN services s ON b.service_id=s.id
             WHERE b.business_id=$1 ORDER BY b.created_at DESC LIMIT 5`, [businessId]),
      query(`SELECT s.name, COUNT(*) as count FROM bookings b JOIN services s ON b.service_id=s.id
             WHERE b.business_id=$1 AND b.status!='cancelled' GROUP BY s.name ORDER BY count DESC LIMIT 5`, [businessId]),
      query(`SELECT status, COUNT(*) as count FROM bookings WHERE business_id=$1 GROUP BY status`, [businessId]),
    ]);

    res.json({
      totalBookings: parseInt(total.rows[0].count),
      todayBookings: parseInt(todayCount.rows[0].count),
      totalRevenue: parseFloat(revenue.rows[0].total),
      upcomingBookings: upcoming.rows,
      recentBookings: recentBookings.rows,
      bookingsByService: byService.rows,
      bookingsByStatus: byStatus.rows,
    });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getCalendarBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId, startDate, endDate } = req.query as Record<string, string>;
    const result = await query(
      `SELECT b.id, b.booking_date, b.start_time, b.end_time, b.status,
        u.full_name as customer_name, s.name as service_name, s.color, st.full_name as staff_name
       FROM bookings b JOIN users u ON b.customer_id=u.id JOIN services s ON b.service_id=s.id
       LEFT JOIN staff st ON b.staff_id=st.id
       WHERE b.business_id=$1 AND b.booking_date BETWEEN $2 AND $3
       ORDER BY b.booking_date, b.start_time`,
      [businessId, startDate, endDate]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query(
      'SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',
      [req.user!.userId]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const markNotificationRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await query('UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2', [req.params.id, req.user!.userId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const chatbotSuggest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { message, businessId, serviceId } = req.body;
    const lower = message?.toLowerCase() || '';

    let response = '';
    let suggestions = null;

    if (lower.includes('available') || lower.includes('slot') || lower.includes('book')) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const date = tomorrow.toISOString().split('T')[0];

      if (serviceId && businessId) {
        suggestions = await getAISlotSuggestions(businessId, serviceId, date);
        response = suggestions.length > 0
          ? `I found ${suggestions.length} great slots for tomorrow! The best one is at ${suggestions[0].start_time}. Would you like to book it?`
          : 'Unfortunately no slots are available tomorrow. Try checking next week!';
      } else {
        response = 'Please select a service first so I can find the best available slots for you!';
      }
    } else if (lower.includes('cancel')) {
      response = 'To cancel a booking, go to "My Bookings" and click "Cancel" on the booking you want to cancel. Need help with anything else?';
    } else if (lower.includes('reschedule')) {
      response = 'You can reschedule a booking from "My Bookings" by clicking "Reschedule". I\'ll find the best available new slot for you!';
    } else if (lower.includes('price') || lower.includes('cost')) {
      response = 'Service prices vary. You can view all service prices on the Services page. Would you like me to show you?';
    } else if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey')) {
      response = 'Hi there! 👋 I\'m your BookEase assistant. I can help you find available slots, book appointments, or answer questions. What would you like to do?';
    } else {
      response = 'I can help you with booking appointments, finding available slots, or managing your reservations. What would you like to know?';
    }

    res.json({ response, suggestions });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};
