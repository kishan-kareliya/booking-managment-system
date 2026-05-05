import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { Sparkles, Clock, DollarSign, ChevronRight, Loader2, Bot, Send, Calendar, CheckCircle, Users } from 'lucide-react';
import { format, addDays } from 'date-fns';

interface Business { id: string; name: string; description?: string; category?: string; }
interface Service { id: string; name: string; duration_minutes: number; price: number; color: string; description?: string; }
interface StaffMember { id: string; full_name: string; service_ids: string[]; }
interface TimeSlot { start_time: string; end_time: string; available: boolean; }
interface ChatMsg { role: 'user' | 'bot'; text: string; }

const NEXT_7_DAYS = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));

export default function BookAppointmentPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [aiSlots, setAiSlots] = useState<TimeSlot[]>([]);
  const [selectedBiz, setSelectedBiz] = useState<Business | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState(1);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    { role: 'bot', text: "Hi! 👋 I'm your BookEase assistant. I can help you find the best slots, answer questions about services, and assist with bookings!" }
  ]);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    api.get('/businesses').then(r => setBusinesses(r.data)).catch(() => {});
  }, []);

  const selectBusiness = async (biz: Business) => {
    setSelectedBiz(biz);
    const [svcRes, staffRes] = await Promise.all([
      api.get(`/services/business/${biz.id}`),
      api.get(`/staff/business/${biz.id}`),
    ]);
    setServices(svcRes.data);
    setStaff(staffRes.data);
    setStep(2);
  };

  const selectService = async (svc: Service) => {
    setSelectedService(svc);
    setStep(3);
    await loadSlots(svc, selectedDate, selectedStaff);
  };

  const loadSlots = async (svc: Service, date: Date, staffId: string) => {
    if (!selectedBiz || !svc) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    const dateStr = format(date, 'yyyy-MM-dd');
    try {
      const [slotsRes, aiRes] = await Promise.all([
        api.get('/bookings/slots', { params: { businessId: selectedBiz.id, serviceId: svc.id, date: dateStr, staffId: staffId || undefined } }),
        api.get('/bookings/ai-suggestions', { params: { businessId: selectedBiz.id, serviceId: svc.id, date: dateStr, staffId: staffId || undefined } }),
      ]);
      setSlots(slotsRes.data);
      setAiSlots(aiRes.data.suggestions || []);
    } catch { toast.error('Failed to load slots'); }
    finally { setLoadingSlots(false); }
  };

  const handleDateChange = (date: Date) => {
    setSelectedDate(date);
    if (selectedService) loadSlots(selectedService, date, selectedStaff);
  };

  const handleStaffChange = (staffId: string) => {
    setSelectedStaff(staffId);
    if (selectedService) loadSlots(selectedService, selectedDate, staffId);
  };

  const handleBook = async () => {
    if (!selectedBiz || !selectedService || !selectedSlot) return;
    setBooking(true);
    try {
      await api.post('/bookings', {
        business_id: selectedBiz.id, service_id: selectedService.id,
        staff_id: selectedStaff || undefined, booking_date: format(selectedDate, 'yyyy-MM-dd'),
        start_time: selectedSlot.start_time, notes,
      });
      toast.success('🎉 Booking confirmed!');
      setStep(5);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Booking failed');
    } finally { setBooking(false); }
  };

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatMessages(m => [...m, { role: 'user', text: msg }]);
    try {
      const res = await api.post('/bookings/chatbot', {
        message: msg, businessId: selectedBiz?.id, serviceId: selectedService?.id,
      });
      setChatMessages(m => [...m, { role: 'bot', text: res.data.response }]);
    } catch {
      setChatMessages(m => [...m, { role: 'bot', text: 'Sorry, I had trouble processing that. Please try again.' }]);
    }
  };

  const isAiSuggested = (slot: TimeSlot) => aiSlots.some(a => a.start_time === slot.start_time);

  const availableSlots = slots.filter(s => s.available);
  const filteredStaff = selectedService ? staff.filter(s => !s.service_ids?.length || s.service_ids.includes(selectedService.id)) : staff;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-white">Book an Appointment</h1>
        <p className="text-slate-400 mt-0.5">Follow the steps to book your appointment</p>
      </div>

      {/* Progress steps */}
      <div className="flex items-center gap-0">
        {['Business', 'Service', 'Date & Time', 'Confirm', 'Done'].map((label, i) => {
          const stepNum = i + 1;
          const active = step === stepNum;
          const done = step > stepNum;
          return (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all
                  ${done ? 'bg-green-500 text-white' : active ? 'bg-indigo-600 text-white ring-4 ring-indigo-600/30' : 'bg-slate-700 text-slate-400'}`}>
                  {done ? '✓' : stepNum}
                </div>
                <span className={`text-xs mt-1 hidden sm:block ${active ? 'text-indigo-400' : 'text-slate-500'}`}>{label}</span>
              </div>
              {i < 4 && <div className={`flex-1 h-0.5 mx-1 ${step > stepNum ? 'bg-green-500' : 'bg-slate-700'}`} />}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step 1: Business */}
      {step === 1 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Select a Business</h2>
          {businesses.length === 0 ? (
            <div className="card text-center py-10"><p className="text-slate-400">No businesses available</p></div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {businesses.map(b => (
                <button key={b.id} onClick={() => selectBusiness(b)}
                  className="card text-left hover:border-indigo-500/50 hover:bg-slate-700/50 transition-all group">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-white group-hover:text-indigo-300">{b.name}</h3>
                      {b.category && <p className="text-xs text-indigo-400 mt-0.5">{b.category}</p>}
                      {b.description && <p className="text-sm text-slate-400 mt-1 line-clamp-2">{b.description}</p>}
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-indigo-400 flex-shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Service */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button onClick={() => setStep(1)} className="text-sm text-slate-400 hover:text-white">← Back</button>
            <h2 className="text-lg font-semibold text-white">Select a Service</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {services.map(s => (
              <button key={s.id} onClick={() => selectService(s)}
                className="card text-left hover:border-indigo-500/50 transition-all group">
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-2" style={{ backgroundColor: s.color + '33' }}>
                    <Sparkles className="w-5 h-5" style={{ color: s.color }} />
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" />
                </div>
                <h3 className="font-semibold text-white">{s.name}</h3>
                {s.description && <p className="text-sm text-slate-400 mt-1 line-clamp-2">{s.description}</p>}
                <div className="flex gap-4 mt-3 pt-3 border-t border-slate-700">
                  <span className="flex items-center gap-1 text-sm text-slate-300"><Clock className="w-3.5 h-3.5" />{s.duration_minutes}min</span>
                  <span className="flex items-center gap-1 text-sm text-green-400 font-medium"><DollarSign className="w-3.5 h-3.5" />₹{s.price}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 3: Date & Time */}
      {step === 3 && selectedService && (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <button onClick={() => setStep(2)} className="text-sm text-slate-400 hover:text-white">← Back</button>
            <h2 className="text-lg font-semibold text-white">Choose Date & Time</h2>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="card space-y-4">
              {/* Date picker */}
              <div>
                <h3 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2"><Calendar className="w-4 h-4" /> Pick a Date</h3>
                <div className="flex gap-2 flex-wrap">
                  {NEXT_7_DAYS.map(day => {
                    const isSelected = format(day, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
                    const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                    return (
                      <button key={day.toISOString()} onClick={() => handleDateChange(day)}
                        className={`flex flex-col items-center px-3 py-2 rounded-xl border transition-all
                          ${isSelected ? 'bg-indigo-600 border-indigo-500 text-white' : 'border-slate-700 text-slate-400 hover:border-indigo-500/50 hover:text-white'}`}>
                        <span className="text-xs font-medium">{format(day, 'EEE')}</span>
                        <span className="text-lg font-bold">{format(day, 'd')}</span>
                        {isToday && <span className="text-xs mt-0.5 text-indigo-300">Today</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Staff picker */}
              {filteredStaff.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-slate-300 mb-2 flex items-center gap-2"><Users className="w-4 h-4" /> Preferred Staff (optional)</h3>
                  <select className="input" value={selectedStaff} onChange={e => handleStaffChange(e.target.value)}>
                    <option value="">Any available staff</option>
                    {filteredStaff.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-slate-300">Available Slots</h3>
                {aiSlots.length > 0 && (
                  <span className="flex items-center gap-1 text-xs text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full">
                    <Sparkles className="w-3 h-3" /> AI Suggested
                  </span>
                )}
              </div>

              {loadingSlots ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                </div>
              ) : slots.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-8">No slots available for this date</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                  {slots.map(slot => {
                    const isSelected = selectedSlot?.start_time === slot.start_time;
                    const suggested = isAiSuggested(slot);
                    return (
                      <button key={slot.start_time} disabled={!slot.available}
                        onClick={() => { setSelectedSlot(slot); setStep(4); }}
                        className={`slot-btn relative ${!slot.available ? 'unavailable' : isSelected ? 'selected' : suggested ? 'ai-suggested' : 'available'}`}>
                        {suggested && slot.available && (
                          <span className="absolute -top-1 -right-1 w-2 h-2 bg-purple-500 rounded-full" />
                        )}
                        {slot.start_time}
                      </button>
                    );
                  })}
                </div>
              )}
              {availableSlots.length > 0 && (
                <p className="text-xs text-slate-500 mt-3">{availableSlots.length} slots available · Purple = AI suggested</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Confirm */}
      {step === 4 && selectedBiz && selectedService && selectedSlot && (
        <div className="max-w-md animate-fade-in-up">
          <div className="flex items-center gap-2 mb-5">
            <button onClick={() => setStep(3)} className="text-sm text-slate-400 hover:text-white">← Back</button>
            <h2 className="text-lg font-semibold text-white">Confirm Booking</h2>
          </div>
          <div className="card space-y-4">
            <div className="p-4 bg-indigo-600/10 border border-indigo-600/30 rounded-xl space-y-2">
              <div className="flex justify-between text-sm"><span className="text-slate-400">Business</span><span className="text-white font-medium">{selectedBiz.name}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-400">Service</span><span className="text-white font-medium">{selectedService.name}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-400">Date</span><span className="text-white font-medium">{format(selectedDate, 'EEE, MMM d, yyyy')}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-400">Time</span><span className="text-white font-medium">{selectedSlot.start_time} – {selectedSlot.end_time}</span></div>
              <div className="flex justify-between text-sm border-t border-indigo-600/20 pt-2 mt-2"><span className="text-slate-400">Total</span><span className="text-green-400 font-bold text-base">₹{selectedService.price}</span></div>
            </div>
            <div>
              <label className="label">Notes (optional)</label>
              <textarea className="input resize-none" rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special requests?" />
            </div>
            <button onClick={handleBook} disabled={booking} className="btn-primary w-full flex items-center justify-center gap-2">
              {booking ? <><Loader2 className="w-4 h-4 animate-spin" /> Booking...</> : 'Confirm Booking'}
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Success */}
      {step === 5 && (
        <div className="max-w-md mx-auto text-center animate-fade-in-up">
          <div className="card py-12">
            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Booking Confirmed!</h2>
            <p className="text-slate-400 mb-2">{selectedService?.name} at {selectedBiz?.name}</p>
            <p className="text-indigo-400 font-medium">{format(selectedDate, 'EEE, MMM d')} at {selectedSlot?.start_time}</p>
            <p className="text-slate-400 text-sm mt-3">A confirmation has been sent to your email.</p>
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setStep(1); setSelectedBiz(null); setSelectedService(null); setSelectedSlot(null); }} className="btn-secondary flex-1">New Booking</button>
              <a href="/my-bookings" className="btn-primary flex-1 text-center">View Bookings</a>
            </div>
          </div>
        </div>
      )}

      {/* AI Chatbot */}
      <div className="fixed bottom-6 right-6 z-40">
        {chatOpen && (
          <div className="mb-3 w-80 card border-slate-600 shadow-2xl animate-fade-in-up flex flex-col" style={{ maxHeight: '420px' }}>
            <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-700">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center"><Bot className="w-4 h-4 text-white" /></div>
              <div><p className="text-sm font-semibold text-white">BookEase Assistant</p><p className="text-xs text-green-400">● Online</p></div>
              <button onClick={() => setChatOpen(false)} className="ml-auto text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1" style={{ maxHeight: '260px' }}>
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed
                    ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-200'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input className="input flex-1 text-sm py-2" placeholder="Ask me anything..." value={chatInput}
                onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendChat()} />
              <button onClick={sendChat} className="p-2 bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors">
                <Send className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        )}
        <button onClick={() => setChatOpen(!chatOpen)}
          className="w-14 h-14 bg-indigo-600 hover:bg-indigo-700 rounded-full flex items-center justify-center shadow-lg shadow-indigo-600/30 transition-all active:scale-95">
          <Bot className="w-7 h-7 text-white" />
        </button>
      </div>
    </div>
  );
}
