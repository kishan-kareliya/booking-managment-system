import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Loader2, Info, XCircle, Calendar, AlertCircle, CheckCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Notification {
  id: string; type: string; title: string; message: string; is_read: boolean; created_at: string;
}

const TYPE_ICONS: Record<string, any> = {
  confirmation: CheckCircle, cancellation: XCircle, reminder: Bell, update: AlertCircle, general: Info,
};
const TYPE_COLORS: Record<string, string> = {
  confirmation: 'text-green-400', cancellation: 'text-red-400', reminder: 'text-amber-400', update: 'text-indigo-400', general: 'text-slate-400',
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try { const res = await api.get('/bookings/notifications'); setNotifications(res.data); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const markRead = async (id: string) => {
    await api.put(`/bookings/notifications/${id}/read`);
    setNotifications(n => n.map(x => x.id === id ? { ...x, is_read: true } : x));
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.is_read);
    await Promise.all(unread.map(n => api.put(`/bookings/notifications/${n.id}/read`)));
    setNotifications(n => n.map(x => ({ ...x, is_read: true })));
    toast.success('All marked as read');
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Notifications {unreadCount > 0 && <span className="text-sm bg-indigo-600 text-white px-2 py-0.5 rounded-full">{unreadCount}</span>}
          </h1>
          <p className="text-slate-400 mt-0.5">Your booking updates and alerts</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary flex items-center gap-2 text-sm">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="card text-center py-14">
          <Bell className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map(n => {
            const Icon = TYPE_ICONS[n.type] || Info;
            const color = TYPE_COLORS[n.type] || 'text-slate-400';
            return (
              <div key={n.id} onClick={() => !n.is_read && markRead(n.id)}
                className={`card flex items-start gap-4 cursor-pointer hover:border-slate-600 transition-all ${!n.is_read ? 'border-indigo-600/30 bg-indigo-600/5' : ''}`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${n.is_read ? 'bg-slate-700' : 'bg-indigo-600/20'}`}>
                  <Icon className={`w-4.5 h-4.5 ${color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-semibold ${n.is_read ? 'text-slate-300' : 'text-white'}`}>{n.title}</p>
                    {!n.is_read && <span className="w-2 h-2 bg-indigo-500 rounded-full flex-shrink-0" />}
                  </div>
                  <p className="text-sm text-slate-400 mt-0.5">{n.message}</p>
                  <p className="text-xs text-slate-500 mt-1">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
