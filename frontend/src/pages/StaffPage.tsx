import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Loader2, Users, Mail, Phone } from 'lucide-react';

interface Staff { id: string; full_name: string; email?: string; phone?: string; role: string; service_ids: string[]; }
interface Service { id: string; name: string; color: string; }

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [business, setBusiness] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', role: 'staff', service_ids: [] as string[] });

  const loadData = async () => {
    try {
      const bizRes = await api.get('/businesses/mine');
      if (bizRes.data.length > 0) {
        setBusiness(bizRes.data[0]);
        const [staffRes, svcRes] = await Promise.all([
          api.get(`/staff/business/${bizRes.data[0].id}`),
          api.get(`/services/business/${bizRes.data[0].id}`),
        ]);
        setStaff(staffRes.data);
        setServices(svcRes.data);
      }
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const openCreate = () => { setEditing(null); setForm({ full_name: '', email: '', phone: '', role: 'staff', service_ids: [] }); setShowModal(true); };
  const openEdit = (s: Staff) => { setEditing(s); setForm({ full_name: s.full_name, email: s.email || '', phone: s.phone || '', role: s.role, service_ids: s.service_ids || [] }); setShowModal(true); };
  
  const toggleService = (id: string) => {
    setForm(f => ({ ...f, service_ids: f.service_ids.includes(id) ? f.service_ids.filter(x => x !== id) : [...f.service_ids, id] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/staff/${editing.id}`, form);
        toast.success('Staff updated!');
      } else {
        await api.post('/staff', { ...form, business_id: business.id });
        toast.success('Staff added!');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) { toast.error(err.response?.data?.error || 'Error'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this staff member?')) return;
    try { await api.delete(`/staff/${id}`); toast.success('Staff removed'); loadData(); }
    catch { toast.error('Error'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Staff</h1><p className="text-slate-400 mt-0.5">Manage your team members</p></div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus className="w-4 h-4" /> Add Staff</button>
      </div>

      {staff.length === 0 ? (
        <div className="card text-center py-16">
          <Users className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
          <p className="text-white font-semibold text-lg">No staff members yet</p>
          <p className="text-slate-400 mb-5">Add staff to assign bookings to specific team members</p>
          <button onClick={openCreate} className="btn-primary inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Add Staff</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map(s => {
            const assignedServices = services.filter(sv => (s.service_ids || []).includes(sv.id));
            return (
              <div key={s.id} className="card hover:border-slate-600 transition-all group">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
                    {s.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(s)} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <h3 className="font-semibold text-white">{s.full_name}</h3>
                <p className="text-xs text-indigo-400 capitalize mb-2">{s.role}</p>
                {s.email && <p className="flex items-center gap-1.5 text-xs text-slate-400 mb-1"><Mail className="w-3 h-3" />{s.email}</p>}
                {s.phone && <p className="flex items-center gap-1.5 text-xs text-slate-400"><Phone className="w-3 h-3" />{s.phone}</p>}
                {assignedServices.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-700">
                    <p className="text-xs text-slate-500 mb-2">Services</p>
                    <div className="flex flex-wrap gap-1">
                      {assignedServices.map(sv => (
                        <span key={sv.id} className="text-xs px-2 py-0.5 rounded-full border" style={{ color: sv.color, borderColor: sv.color + '50', backgroundColor: sv.color + '15' }}>{sv.name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md animate-fade-in-up">
            <h2 className="text-lg font-bold text-white mb-4">{editing ? 'Edit Staff' : 'Add Staff Member'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div><label className="label">Full Name *</label><input className="input" required value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
              </div>
              <div><label className="label">Role</label>
                <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  <option value="staff">Staff</option><option value="manager">Manager</option><option value="therapist">Therapist</option>
                </select>
              </div>
              {services.length > 0 && (
                <div>
                  <label className="label">Assigned Services</label>
                  <div className="space-y-2 max-h-36 overflow-y-auto">
                    {services.map(sv => (
                      <label key={sv.id} className="flex items-center gap-2 cursor-pointer group">
                        <input type="checkbox" checked={form.service_ids.includes(sv.id)} onChange={() => toggleService(sv.id)} className="rounded" />
                        <span className="text-sm text-slate-300 group-hover:text-white">{sv.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">{editing ? 'Update' : 'Add'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
