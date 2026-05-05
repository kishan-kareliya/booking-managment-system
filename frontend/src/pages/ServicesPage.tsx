import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Loader2, Sparkles, Clock, DollarSign } from 'lucide-react';

interface Service {
  id: string; name: string; description?: string; duration_minutes: number;
  price: number; color: string; is_active: boolean;
}

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#22c55e', '#3b82f6', '#14b8a6', '#f97316'];

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [business, setBusiness] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState({ name: '', description: '', duration_minutes: 60, price: 0, color: '#6366f1', max_concurrent_bookings: 1 });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const bizRes = await api.get('/businesses/mine');
      if (bizRes.data.length > 0) {
        setBusiness(bizRes.data[0]);
        const svcRes = await api.get(`/services/business/${bizRes.data[0].id}`);
        setServices(svcRes.data);
      }
    } finally { setLoading(false); }
  };

  const openCreate = () => { setEditing(null); setForm({ name: '', description: '', duration_minutes: 60, price: 0, color: '#6366f1', max_concurrent_bookings: 1 }); setShowModal(true); };
  const openEdit = (s: Service) => { setEditing(s); setForm({ name: s.name, description: s.description || '', duration_minutes: s.duration_minutes, price: s.price, color: s.color, max_concurrent_bookings: 1 }); setShowModal(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/services/${editing.id}`, form);
        toast.success('Service updated!');
      } else {
        await api.post('/services', { ...form, business_id: business.id });
        toast.success('Service created!');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) { toast.error(err.response?.data?.error || 'Error'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this service?')) return;
    try {
      await api.delete(`/services/${id}`);
      toast.success('Service deleted');
      loadData();
    } catch { toast.error('Error deleting service'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Services</h1>
          <p className="text-slate-400 mt-0.5">Manage your business offerings</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Service
        </button>
      </div>

      {services.length === 0 ? (
        <div className="card text-center py-16">
          <Sparkles className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
          <p className="text-white font-semibold text-lg">No services yet</p>
          <p className="text-slate-400 mb-5">Add your first service to start accepting bookings</p>
          <button onClick={openCreate} className="btn-primary inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Add Service</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map(s => (
            <div key={s.id} className="card hover:border-slate-600 transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: s.color + '33' }}>
                  <Sparkles className="w-5 h-5" style={{ color: s.color }} />
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(s)} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <h3 className="font-semibold text-white mb-1">{s.name}</h3>
              {s.description && <p className="text-slate-400 text-sm mb-3 line-clamp-2">{s.description}</p>}
              <div className="flex items-center gap-3 mt-auto pt-3 border-t border-slate-700">
                <span className="flex items-center gap-1 text-slate-300 text-sm"><Clock className="w-3.5 h-3.5" /> {s.duration_minutes}min</span>
                <span className="flex items-center gap-1 text-green-400 text-sm font-medium"><DollarSign className="w-3.5 h-3.5" /> ₹{s.price}</span>
                <div className="w-3 h-3 rounded-full ml-auto border-2 border-white/20" style={{ backgroundColor: s.color }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md animate-fade-in-up">
            <h2 className="text-lg font-bold text-white mb-4">{editing ? 'Edit Service' : 'New Service'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input className="input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Haircut & Styling" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Duration (min)</label>
                  <input className="input" type="number" min={15} step={15} value={form.duration_minutes} onChange={e => setForm(f => ({ ...f, duration_minutes: +e.target.value }))} />
                </div>
                <div>
                  <label className="label">Price (₹)</label>
                  <input className="input" type="number" min={0} value={form.price} onChange={e => setForm(f => ({ ...f, price: +e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setForm(f => ({ ...f, color: c }))}
                      className="w-7 h-7 rounded-full transition-all"
                      style={{ backgroundColor: c, outline: form.color === c ? '3px solid white' : 'none', outlineOffset: '2px' }} />
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">{editing ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
