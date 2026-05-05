import { query } from '../db/pool';
import { TimeSlot } from '../types';

/**
 * Core Booking Engine
 * Generates available time slots for a business/service/staff on a given date.
 * Handles: buffer time, double-booking prevention, staff-specific availability.
 */

interface SlotGeneratorOptions {
  businessId: string;
  serviceId: string;
  date: string; // YYYY-MM-DD
  staffId?: string;
}

export async function generateAvailableSlots(opts: SlotGeneratorOptions): Promise<TimeSlot[]> {
  const { businessId, serviceId, date, staffId } = opts;

  // 1. Get service details (duration, concurrent bookings)
  const serviceRes = await query('SELECT * FROM services WHERE id=$1 AND is_active=true', [serviceId]);
  if (!serviceRes.rows.length) return [];
  const service = serviceRes.rows[0];

  // 2. Get business details (buffer time)
  const bizRes = await query('SELECT * FROM businesses WHERE id=$1', [businessId]);
  if (!bizRes.rows.length) return [];
  const business = bizRes.rows[0];

  const duration = service.duration_minutes;
  const buffer = business.buffer_time_minutes;
  const effectiveDuration = duration + buffer;

  // 3. Get day of week (0=Sun)
  const dayOfWeek = new Date(date + 'T12:00:00').getDay();

  // 4. Check unavailable dates
  const unavailRes = await query(
    `SELECT * FROM unavailable_dates WHERE (business_id=$1 OR staff_id=$2) AND date=$3`,
    [businessId, staffId || null, date]
  );
  const fullDayUnavail = unavailRes.rows.some(r => r.full_day);
  if (fullDayUnavail) return [];

  // 5. Get working hours (prefer staff hours if staffId provided)
  let workingRes;
  if (staffId) {
    workingRes = await query(
      'SELECT * FROM working_hours WHERE staff_id=$1 AND day_of_week=$2',
      [staffId, dayOfWeek]
    );
    // Fallback to business hours
    if (!workingRes.rows.length) {
      workingRes = await query(
        'SELECT * FROM working_hours WHERE business_id=$1 AND day_of_week=$2',
        [businessId, dayOfWeek]
      );
    }
  } else {
    workingRes = await query(
      'SELECT * FROM working_hours WHERE business_id=$1 AND day_of_week=$2',
      [businessId, dayOfWeek]
    );
  }

  if (!workingRes.rows.length || !workingRes.rows[0].is_open) return [];

  const workingHour = workingRes.rows[0];
  const openMinutes = timeToMinutes(workingHour.start_time);
  const closeMinutes = timeToMinutes(workingHour.end_time);

  // 6. Get all bookings for that date/staff/business
  let existingBookingsQuery = `
    SELECT start_time, end_time, status FROM bookings
    WHERE business_id=$1 AND booking_date=$2 AND status NOT IN ('cancelled')
  `;
  const params: unknown[] = [businessId, date];
  if (staffId) {
    params.push(staffId);
    existingBookingsQuery += ` AND staff_id=$${params.length}`;
  }

  const existingRes = await query(existingBookingsQuery, params);
  const existingSlots = existingRes.rows.map(b => ({
    start: timeToMinutes(b.start_time.substring(0, 5)),
    end: timeToMinutes(b.end_time.substring(0, 5)),
  }));

  // 7. Handle partial unavailability
  const partialUnavail = unavailRes.rows
    .filter(r => !r.full_day && r.start_time && r.end_time)
    .map(r => ({
      start: timeToMinutes(r.start_time.substring(0, 5)),
      end: timeToMinutes(r.end_time.substring(0, 5)),
    }));

  // 8. Generate slots every 15 minutes within working hours
  const slots: TimeSlot[] = [];
  const now = new Date();
  const isToday = date === now.toISOString().split('T')[0];
  const currentMinutes = isToday ? now.getHours() * 60 + now.getMinutes() : 0;

  for (let startMin = openMinutes; startMin + effectiveDuration <= closeMinutes; startMin += 15) {
    const endMin = startMin + effectiveDuration;

    // Skip past slots for today
    if (isToday && startMin <= currentMinutes) continue;

    // Check overlap with existing bookings
    const hasConflict = existingSlots.some(
      b => !(endMin <= b.start || startMin >= b.end)
    );

    // Check partial unavailability
    const isUnavailable = partialUnavail.some(
      u => !(endMin <= u.start || startMin >= u.end)
    );

    slots.push({
      start_time: minutesToTime(startMin),
      end_time: minutesToTime(startMin + duration), // End time without buffer
      available: !hasConflict && !isUnavailable,
      staff_id: staffId,
    });
  }

  return slots;
}

/**
 * AI Slot Recommendation Engine
 * Suggests best slots based on:
 * - Least booked time ranges (past 30 days)
 * - Morning/evening preference scoring
 * - Availability gaps
 */
export async function getAISlotSuggestions(
  businessId: string,
  serviceId: string,
  date: string,
  staffId?: string
): Promise<TimeSlot[]> {
  const allSlots = await generateAvailableSlots({ businessId, serviceId, date, staffId });
  const available = allSlots.filter(s => s.available);

  if (!available.length) return [];

  // Fetch booking frequency by time slot (last 30 days)
  const freqRes = await query(
    `SELECT start_time, COUNT(*) as count 
     FROM bookings 
     WHERE business_id=$1 AND booking_date >= NOW() - INTERVAL '30 days' AND status != 'cancelled'
     GROUP BY start_time ORDER BY count ASC`,
    [businessId]
  );
  const freqMap: Record<string, number> = {};
  for (const row of freqRes.rows) {
    freqMap[row.start_time.substring(0, 5)] = parseInt(row.count);
  }

  // Score: lower count = better; morning (9-12) and evening (16-19) preferred
  const scored = available.map(slot => {
    const minutes = timeToMinutes(slot.start_time);
    const count = freqMap[slot.start_time] || 0;
    let preference = 0;
    if (minutes >= 540 && minutes <= 720) preference = 2;   // 9am-12pm
    if (minutes >= 960 && minutes <= 1140) preference = 2;  // 4pm-7pm
    if (minutes >= 720 && minutes <= 960) preference = 1;   // 12pm-4pm
    return { ...slot, score: preference - count * 0.1 };
  });

  scored.sort((a, b) => (b as any).score - (a as any).score);

  // Return top 5 AI-suggested slots
  return scored.slice(0, 5).map(({ score, ...slot }) => slot as TimeSlot);
}

// Helper: "HH:MM" → minutes
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

// Helper: minutes → "HH:MM"
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}
