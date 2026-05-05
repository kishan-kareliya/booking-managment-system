import { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { Search, Filter, Loader2, BookOpen, XCircle, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface Booking {
  id: string; customer_name: string; customer_email: string; service_name: string;
  service_color: string; staff_name?: string; booking_date: string; start_time: string;
  end_time: string; status: string; total_price: number; notes?: string; business_name: string;
}

const STATUSES = ['', 'pending', 'confirmed', 'cancelled', 'completed', 'no_show'];

export default function BookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState<any>(null);
  const [filters, setFilters] = useState({ status: '', search: '', date_from: '', date_to: '' });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [selected, setSelected] = useState<Booking | null>(null);

  const loadBusiness = async () => {
    if (user?.role === 'admin') {
      const res = await api.get('/businesses/mine');
      if (res.data.length) setBusiness(res.data[0]);
    }
  };

  const loadBookings = async (page = 1) => {
    setLoading(true);
    try {
      const params: any = { page, limit: 15, ...filters };
      if (business?.id) params.business_id = business.id;
      const res = await api.get('/bookings', { params });
      setBookings(res.data.bookings);
      setPagination(res.data.pagination);
    } finally { setLoading(false); }
  };

  useEffect(() => { loadBusiness(); }, []);
  useEffect(() => { if (user?.role !== 'admin' || business) loadBookings(1); }, [business, filters]);

  const updateStatus = async (id: string, status: string, reason?: string) => {
    try {
      await api.put(`/bookings/${id}/status`, { status, cancellation_reason: reason });
      toast.success(`Booking ${status}`);
      loadBookings(pagination.page);
      setSelected(null);
    } catch (err: any) { toast.error(err.response?.data?.error || 'Error'); }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-white">Bookings</h1><p className="text-slate-400 mt-0.5">{pagination.total} total bookings</p></div>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-slate-700 rounded-lg px-3 py-2 flex-1 min-w-48">
          <Search className="w-4 h-4 text-slate-400" />
          <input className="bg-transparent text-sm text-white placeholder-slate-400 outline-none w-full" placeholder="Search customer..."
            value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} />
        </div>
        <select className="input text-sm flex-1 min-w-40" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          {STATUSES.map(s => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
        <input type="date" className="input text-sm flex-1 min-w-36" value={filters.date_from} onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))} />
        <input type="date" className="input text-sm flex-1 min-w-36" value={filters.date_to} onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))} />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>
      ) : bookings.length === 0 ? (
        <div className="card text-center py-14"><BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" /><p className="text-slate-400">No bookings found</p></div>
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-700">
                <tr className="text-slate-400">
                  {['Customer', 'Service', 'Date', 'Time', 'Staff', 'Status', 'Amount', ''].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bookings.map(b => (
                  <tr key={b.id} className="table-row cursor-pointer" onClick={() => setSelected(b)}>
                    <td className="px-4 py-3">
                      <p className="text-white font-medium">{b.customer_name}</p>
                      <p className="text-xs text-slate-400">{b.customer_email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: b.service_color || '#6366f1' }} />
                        <span className="text-slate-300">{b.service_name}</span>
                      </span>
                    </td>
                    {/* <td className="px-4 py-3 text-slate-300">{format(new Date(b.booking_date + 'T00:00'), 'MMM d, yyyy')}</td> */}
                    <td className="px-4 py-3 text-slate-300">{b.start_time?.slice(0, 5)}</td>
                    <td className="px-4 py-3 text-slate-400">{b.staff_name || '—'}</td>
                    <td className="px-4 py-3"><span className={`badge-${b.status}`}>{b.status}</span></td>
                    <td className="px-4 py-3 text-green-400 font-medium">₹{b.total_price}</td>
                    <td className="px-4 py-3">
                      {['pending', 'confirmed'].includes(b.status) && (
                        <button onClick={e => { e.stopPropagation(); updateStatus(b.id, 'cancelled'); }}
                          className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-400">Page {pagination.page} of {pagination.totalPages}</p>
              <div className="flex gap-2">
                <button disabled={pagination.page === 1} onClick={() => loadBookings(pagination.page - 1)} className="btn-secondary p-2 disabled:opacity-50">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button disabled={pagination.page === pagination.totalPages} onClick={() => loadBookings(pagination.page + 1)} className="btn-secondary p-2 disabled:opacity-50">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Booking detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md animate-fade-in-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Booking Details</h2>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="space-y-2 text-sm mb-4">
              {[
                ['Customer', selected.customer_name],
                ['Email', selected.customer_email],
                ['Service', selected.service_name],
                ['Date', format(new Date(selected.booking_date + 'T00:00'), 'EEEE, MMM d, yyyy')],
                ['Time', `${selected.start_time?.slice(0, 5)} – ${selected.end_time?.slice(0, 5)}`],
                ['Staff', selected.staff_name || 'Any'],
                ['Amount', `₹${selected.total_price}`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-slate-400">{k}</span><span className="text-white font-medium">{v}</span>
                </div>
              ))}
              {selected.notes && <div className="pt-2 border-t border-slate-700"><p className="text-slate-400">Notes:</p><p className="text-slate-300 mt-1">{selected.notes}</p></div>}
            </div>
            <div className="flex gap-2 flex-wrap">
              <span className={`badge-${selected.status} text-sm`}>{selected.status}</span>
              {selected.status === 'pending' && user?.role === 'admin' && (
                <button onClick={() => updateStatus(selected.id, 'confirmed')} className="btn-primary text-xs py-1.5">Confirm</button>
              )}
              {['pending', 'confirmed'].includes(selected.status) && (
                <button onClick={() => updateStatus(selected.id, 'cancelled')} className="btn-danger text-xs py-1.5">Cancel</button>
              )}
              {selected.status === 'confirmed' && user?.role === 'admin' && (
                <button onClick={() => updateStatus(selected.id, 'completed')} className="btn-secondary text-xs py-1.5 flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" /> Complete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
