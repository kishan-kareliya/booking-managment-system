export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone?: string;
  role: 'admin' | 'staff' | 'customer';
  avatar_url?: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  description?: string;
  category?: string;
  address?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  timezone: string;
  buffer_time_minutes: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  description?: string;
  duration_minutes: number;
  price: number;
  color: string;
  is_active: boolean;
  max_concurrent_bookings: number;
  created_at: Date;
  updated_at: Date;
}

export interface Staff {
  id: string;
  business_id: string;
  user_id?: string;
  full_name: string;
  email?: string;
  phone?: string;
  role: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface WorkingHour {
  id: string;
  business_id?: string;
  staff_id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_open: boolean;
}

export interface UnavailableDate {
  id: string;
  business_id?: string;
  staff_id?: string;
  date: string;
  reason?: string;
  full_day: boolean;
  start_time?: string;
  end_time?: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export interface Booking {
  id: string;
  business_id: string;
  customer_id: string;
  service_id: string;
  staff_id?: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  notes?: string;
  cancellation_reason?: string;
  total_price: number;
  payment_status: PaymentStatus;
  reminder_sent: boolean;
  confirmation_sent: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Notification {
  id: string;
  user_id: string;
  booking_id?: string;
  type: 'confirmation' | 'cancellation' | 'reminder' | 'update' | 'general';
  title: string;
  message: string;
  is_read: boolean;
  created_at: Date;
}

export interface TimeSlot {
  start_time: string;
  end_time: string;
  available: boolean;
  staff_id?: string;
  staff_name?: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}
