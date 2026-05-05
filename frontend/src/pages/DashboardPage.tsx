import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { TrendingUp, Calendar, DollarSign, Clock, Users, Loader2, BookOpen, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';

interface DashboardStats {
  totalBookings: number;
  todayBookings: number;
  totalRevenue: number;
  upcomingBookings: any[];
  recentBookings: any[];
  bookingsByService: { name: string; count: number }[];
  bookingsByStatus: { status: string; count: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b', confirmed: '#6366f1', cancelled: '#ef4444',
  completed: '#22c55e', no_show: '#64748b',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [business, setBusiness] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const bizRes = await api.get('/businesses/mine');
        if (bizRes.data.length > 0) {
          setBusiness(bizRes.data[0]);
          const statsRes = await api.get(`/bookings/dashboard/${bizRes.data[0].id}`);
          setStats(statsRes.data);
        }
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );

  if (!business) return (
    <div className="max-w-md mx-auto text-center py-20">
      <div className="w-20 h-20 bg-indigo-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
        <BookOpen className="w-10 h-10 text-indigo-400" />
      </div>
      <h2 className="text-2xl font-bold text-white mb-2">No Business Profile</h2>
      <p className="text-slate-400 mb-6">Create your business profile to start managing bookings.</p>
      <a href="/business" className="btn-primary inline-block">Set Up Business</a>
    </div>
  );

  const statCards = [
    { label: 'Total Bookings', value: stats?.totalBookings || 0, icon: BookOpen, color: 'bg-indigo-600/20', iconColor: 'text-indigo-400' },
    { label: "Today's Bookings", value: stats?.todayBookings || 0, icon: Calendar, color: 'bg-amber-500/20', iconColor: 'text-amber-400' },
    { label: 'Total Revenue', value: `₹${(stats?.totalRevenue || 0).toLocaleString()}`, icon: DollarSign, color: 'bg-green-500/20', iconColor: 'text-green-400' },
    { label: 'Upcoming', value: stats?.upcomingBookings?.length || 0, icon: Clock, color: 'bg-purple-500/20', iconColor: 'text-purple-400' },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-slate-400 mt-0.5">{business.name} · {format(new Date(), 'EEEE, MMMM d')}</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-1.5">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          <span className="text-green-400 text-sm font-medium">Live</span>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, iconColor }) => (
          <div key={label} className="card">
            <div className={`w-10 h-10 ${color} rounded-xl flex items-center justify-center mb-3`}>
              <Icon className={`w-5 h-5 ${iconColor}`} />
            </div>
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-slate-400 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Upcoming bookings */}
        <div className="card">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" /> Upcoming Bookings
          </h2>
          {stats?.upcomingBookings?.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-6">No upcoming bookings</p>
          ) : (
            <div className="space-y-3">
              {stats?.upcomingBookings?.slice(0, 6).map((b: any) => (
                <div key={b.id} className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-lg hover:bg-slate-700 transition-colors">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: b.service_color || '#6366f1' }}>
                    {format(new Date(b.booking_date), 'dd')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{b.customer_name}</p>
                    <p className="text-xs text-slate-400">{b.service_name} · {b.start_time?.slice(0, 5)}</p>
                  </div>
                  <span className={`badge-${b.status}`}>{b.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bookings by service */}
        <div className="card">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-400" /> Top Services
          </h2>
          {stats?.bookingsByService?.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-6">No data yet</p>
          ) : (
            <div className="space-y-3">
              {stats?.bookingsByService?.map((s, i) => {
                const max = stats.bookingsByService[0]?.count || 1;
                const pct = Math.round((s.count / max) * 100);
                return (
                  <div key={s.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-300">{s.name}</span>
                      <span className="text-slate-400">{s.count} bookings</span>
                    </div>
                    <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                        style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Status breakdown */}
          <div className="mt-5 pt-4 border-t border-slate-700">
            <h3 className="text-sm font-medium text-slate-300 mb-3">By Status</h3>
            <div className="flex flex-wrap gap-2">
              {stats?.bookingsByStatus?.map(s => (
                <div key={s.status} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s.status] || '#64748b' }} />
                  <span className="text-xs text-slate-400 capitalize">{s.status}: <span className="text-white font-medium">{s.count}</span></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent bookings table */}
      <div className="card">
        <h2 className="text-base font-semibold text-white mb-4">Recent Bookings</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                {['Customer', 'Service', 'Date', 'Time', 'Status', 'Amount'].map(h => (
                  <th key={h} className="text-left py-2 px-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats?.recentBookings?.map(b => (
                <tr key={b.id} className="table-row">
                  <td className="py-2.5 px-3 text-white">{b.customer_name}</td>
                  <td className="py-2.5 px-3 text-slate-300">{b.service_name}</td>
                  <td className="py-2.5 px-3 text-slate-300">{format(new Date(b.booking_date), 'MMM d, yyyy')}</td>
                  <td className="py-2.5 px-3 text-slate-300">{b.start_time?.slice(0, 5)}</td>
                  <td className="py-2.5 px-3"><span className={`badge-${b.status}`}>{b.status}</span></td>
                  <td className="py-2.5 px-3 text-green-400 font-medium">₹{b.total_price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
