import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { format, startOfWeek, addDays, isSameDay } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2, Clock } from 'lucide-react';

interface CalendarBooking {
  id: string; booking_date: string; start_time: string; end_time: string;
  status: string; customer_name: string; service_name: string; color: string; staff_name?: string;
}

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8am - 8pm

export default function CalendarPage() {
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [business, setBusiness] = useState<any>(null);
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CalendarBooking | null>(null);

  useEffect(() => {
    (async () => {
      const bizRes = await api.get('/businesses/mine');
      if (bizRes.data.length) setBusiness(bizRes.data[0]);
    })();
  }, []);

  useEffect(() => {
    if (!business) return;
    loadBookings();
  }, [business, currentWeekStart]);

  const loadBookings = async () => {
    setLoading(true);
    const endDate = addDays(currentWeekStart, 6);
    try {
      const res = await api.get('/bookings/calendar', {
        params: { businessId: business.id, startDate: format(currentWeekStart, 'yyyy-MM-dd'), endDate: format(endDate, 'yyyy-MM-dd') },
      });
      setBookings(res.data);
    } finally { setLoading(false); }
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));

  const getBookingsForDayHour = (day: Date, hour: number) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    return bookings.filter(b => {
      if (b.booking_date !== dateStr) return false;
      const startHour = parseInt(b.start_time?.split(':')[0] || '0');
      return startHour === hour;
    });
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Calendar</h1><p className="text-slate-400 mt-0.5">Weekly booking overview</p></div>
        <div className="flex items-center gap-3">
          <button onClick={() => setCurrentWeekStart(w => addDays(w, -7))} className="btn-secondary p-2"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm text-slate-300 font-medium">
            {format(currentWeekStart, 'MMM d')} – {format(addDays(currentWeekStart, 6), 'MMM d, yyyy')}
          </span>
          <button onClick={() => setCurrentWeekStart(w => addDays(w, 7))} className="btn-secondary p-2"><ChevronRight className="w-4 h-4" /></button>
          <button onClick={() => setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))} className="btn-secondary text-sm px-3 py-2">Today</button>
        </div>
      </div>

      {!business ? (
        <div className="card text-center py-10"><p className="text-slate-400">No business profile found</p></div>
      ) : loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>
      ) : (
        <div className="card p-0 overflow-hidden">
          {/* Day headers */}
          <div className="grid gap-0 border-b border-slate-700" style={{ gridTemplateColumns: '60px repeat(7, 1fr)' }}>
            <div className="p-2" />
            {weekDays.map(day => {
              const isToday = isSameDay(day, new Date());
              return (
                <div key={day.toISOString()} className={`p-3 text-center border-l border-slate-700 ${isToday ? 'bg-indigo-600/10' : ''}`}>
                  <p className="text-xs text-slate-400">{format(day, 'EEE')}</p>
                  <p className={`text-lg font-bold mt-0.5 ${isToday ? 'text-indigo-400' : 'text-white'}`}>{format(day, 'd')}</p>
                </div>
              );
            })}
          </div>

          {/* Time grid */}
          <div className="overflow-y-auto max-h-[560px]">
            {HOURS.map(hour => (
              <div key={hour} className="grid border-b border-slate-700/50" style={{ gridTemplateColumns: '60px repeat(7, 1fr)', minHeight: '64px' }}>
                <div className="px-2 py-1 text-xs text-slate-500 flex items-start justify-end pt-1">
                  {hour}:00
                </div>
                {weekDays.map(day => {
                  const dayBookings = getBookingsForDayHour(day, hour);
                  const isToday = isSameDay(day, new Date());
                  return (
                    <div key={day.toISOString()} className={`border-l border-slate-700/50 p-1 ${isToday ? 'bg-indigo-600/5' : ''}`}>
                      {dayBookings.map(b => (
                        <button key={b.id} onClick={() => setSelected(b)}
                          className="w-full text-left text-xs p-1.5 rounded-md mb-1 hover:opacity-90 transition-opacity"
                          style={{ backgroundColor: (b.color || '#6366f1') + '30', borderLeft: `3px solid ${b.color || '#6366f1'}` }}>
                          <p className="font-medium truncate" style={{ color: b.color || '#6366f1' }}>{b.customer_name || 'Unknown'}</p>
                          <p className="text-slate-400 truncate">{b.service_name}</p>
                          <p className="text-slate-500 flex items-center gap-0.5"><Clock className="w-2.5 h-2.5" />{b.start_time?.slice(0,5)}</p>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detail popup */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setSelected(null)}>
          <div className="card w-full max-w-sm animate-fade-in-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-white">Booking Detail</h3>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-3 rounded-lg mb-3" style={{ backgroundColor: (selected.color || '#6366f1') + '20', borderLeft: `4px solid ${selected.color || '#6366f1'}` }}>
              <p className="font-semibold text-white">{selected.customer_name}</p>
              <p className="text-sm" style={{ color: selected.color || '#6366f1' }}>{selected.service_name}</p>
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-400">Date</span><span className="text-white">{format(new Date(selected.booking_date + 'T00:00'), 'EEE, MMM d')}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Time</span><span className="text-white">{selected.start_time?.slice(0,5)} – {selected.end_time?.slice(0,5)}</span></div>
              {selected.staff_name && <div className="flex justify-between"><span className="text-slate-400">Staff</span><span className="text-white">{selected.staff_name}</span></div>}
              <div className="flex justify-between"><span className="text-slate-400">Status</span><span className={`badge-${selected.status}`}>{selected.status}</span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
