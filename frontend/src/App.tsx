import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import ServicesPage from './pages/ServicesPage';
import StaffPage from './pages/StaffPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import BookingsPage from './pages/BookingsPage';
import CalendarPage from './pages/CalendarPage';
import BusinessPage from './pages/BusinessPage';
import NotificationsPage from './pages/NotificationsPage';

function PrivateRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'customer' ? '/book' : '/dashboard'} replace />;
  return <Layout>{children}</Layout>;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={user.role === 'customer' ? '/book' : '/dashboard'} replace /> : <AuthPage />} />
      <Route path="/" element={<Navigate to={user ? (user.role === 'customer' ? '/book' : '/dashboard') : '/login'} replace />} />

      {/* Admin / Staff routes */}
      <Route path="/dashboard" element={<PrivateRoute roles={['admin', 'staff']}><DashboardPage /></PrivateRoute>} />
      <Route path="/services" element={<PrivateRoute roles={['admin']}><ServicesPage /></PrivateRoute>} />
      <Route path="/staff" element={<PrivateRoute roles={['admin']}><StaffPage /></PrivateRoute>} />
      <Route path="/business" element={<PrivateRoute roles={['admin']}><BusinessPage /></PrivateRoute>} />
      <Route path="/calendar" element={<PrivateRoute roles={['admin', 'staff']}><CalendarPage /></PrivateRoute>} />
      <Route path="/bookings" element={<PrivateRoute roles={['admin', 'staff']}><BookingsPage /></PrivateRoute>} />

      {/* Customer routes */}
      <Route path="/book" element={<PrivateRoute roles={['customer']}><BookAppointmentPage /></PrivateRoute>} />
      <Route path="/my-bookings" element={<PrivateRoute roles={['customer']}><BookingsPage /></PrivateRoute>} />

      {/* Shared */}
      <Route path="/notifications" element={<PrivateRoute><NotificationsPage /></PrivateRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" toastOptions={{
          style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' },
          success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }} />
      </BrowserRouter>
    </AuthProvider>
  );
}
