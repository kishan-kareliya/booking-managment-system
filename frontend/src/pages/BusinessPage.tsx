import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { Building2, Save, Plus, Loader2, Clock, X } from 'lucide-react';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function BusinessPage() {
  const [business, setBusiness] = useState<any>(null);
  const [form, setForm] = useState({ name: '', description: '', category: '', address: '', phone: '', email: '', timezone: 'Asia/Kolkata', buffer_time_minutes: 0 });
  const [hours, setHours] = useState(DAYS.map((_, i) => ({ day_of_week: i, start_time: '09:00', end_time: '18:00', is_open: i >= 1 && i <= 6 })));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const bizRes = await api.get('/businesses/mine');
        if (bizRes.data.length > 0) {
          const biz = bizRes.data[0];
          setBusiness(biz);
          setForm({ name: biz.name, description: biz.description || '', category: biz.category || '', address: biz.address || '', phone: biz.phone || '', email: biz.email || '', timezone: biz.timezone, buffer_time_minutes: biz.buffer_time_minutes });
          const hoursRes = await api.get(`/businesses/${biz.id}/working-hours`);
          if (hoursRes.data.length > 0) {
            const dbHours = hoursRes.data;
            setHours(DAYS.map((_, i) => {
              const found = dbHours.find((h: any) => h.day_of_week === i);
              return found || { day_of_week: i, start_time: '09:00', end_time: '18:00', is_open: false };
            }));
          }
        }
      } finally { setLoading(false); }
    })();
  }, []);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (business) {
        await api.put(`/businesses/${business.id}`, form);
        toast.success('Business profile updated!');
      } else {
        const res = await api.post('/businesses', form);
        setBusiness(res.data);
        toast.success('Business created!');
      }
    } catch (err: any) { toast.error(err.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };

  const handleSaveHours = async () => {
    if (!business) { toast.error('Save business profile first'); return; }
    try {
      await api.post('/businesses/working-hours', { business_id: business.id, hours });
      toast.success('Working hours saved!');
    } catch { toast.error('Error saving hours'); }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in-up">
      <div><h1 className="text-2xl font-bold text-white">Business Profile</h1><p className="text-slate-400 mt-0.5">Manage your business settings and working hours</p></div>

      {/* Business form */}
      <div className="card">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-9 h-9 bg-indigo-600/20 rounded-xl flex items-center justify-center"><Building2 className="w-4.5 h-4.5 text-indigo-400" /></div>
          <h2 className="font-semibold text-white">Business Information</h2>
        </div>
        <form onSubmit={handleSaveBusiness} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Business Name *</label><input className="input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><label className="label">Category</label><input className="input" placeholder="e.g. Salon, Clinic..." value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} /></div>
          </div>
          <div><label className="label">Description</label><textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
            <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
          </div>
          <div><label className="label">Address</label><input className="input" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Timezone</label>
              <select className="input" value={form.timezone} onChange={e => setForm(f => ({ ...f, timezone: e.target.value }))}>
                {['Asia/Kolkata', 'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Tokyo'].map(tz => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
            <div><label className="label">Buffer Between Bookings (min)</label><input className="input" type="number" min={0} max={60} step={5} value={form.buffer_time_minutes} onChange={e => setForm(f => ({ ...f, buffer_time_minutes: +e.target.value }))} /></div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {business ? 'Update Business' : 'Create Business'}
          </button>
        </form>
      </div>

      {/* Working hours */}
      <div className="card">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-9 h-9 bg-amber-500/20 rounded-xl flex items-center justify-center"><Clock className="w-4.5 h-4.5 text-amber-400" /></div>
          <h2 className="font-semibold text-white">Working Hours</h2>
        </div>
        <div className="space-y-3">
          {hours.map((h, i) => (
            <div key={i} className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${h.is_open ? 'border-slate-600 bg-slate-700/30' : 'border-slate-700/50 opacity-50'}`}>
              <label className="flex items-center gap-2 w-24 flex-shrink-0 cursor-pointer">
                <input type="checkbox" checked={h.is_open} onChange={e => setHours(hs => hs.map((x, j) => j === i ? { ...x, is_open: e.target.checked } : x))} className="rounded" />
                <span className="text-sm text-slate-300 font-medium">{DAYS[i].slice(0, 3)}</span>
              </label>
              {h.is_open ? (
                <div className="flex items-center gap-2 flex-1">
                  <input type="time" className="input text-sm py-1.5 flex-1" value={h.start_time} onChange={e => setHours(hs => hs.map((x, j) => j === i ? { ...x, start_time: e.target.value } : x))} />
                  <span className="text-slate-500 text-sm">to</span>
                  <input type="time" className="input text-sm py-1.5 flex-1" value={h.end_time} onChange={e => setHours(hs => hs.map((x, j) => j === i ? { ...x, end_time: e.target.value } : x))} />
                </div>
              ) : (
                <span className="text-slate-500 text-sm">Closed</span>
              )}
            </div>
          ))}
        </div>
        <button onClick={handleSaveHours} className="btn-primary flex items-center gap-2 mt-4">
          <Save className="w-4 h-4" /> Save Working Hours
        </button>
      </div>
    </div>
  );
}
