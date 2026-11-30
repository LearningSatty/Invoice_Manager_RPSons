import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { apiFetch } from './lib/api';
import { AuthContext, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import HomePage from './components/HomePage';
import BuyersPage from './components/BuyersPage';
import SellersPage from './components/SellersPage';
import ItemsPage from './components/ItemsPage';
import CreateInvoicePage from './components/CreateInvoicePage';
import InvoicesPage from './components/InvoicesPage';
import LoginPage from './components/LoginPage';
import UsersPage from './components/UsersPage';
import Toast from './components/Toast';
import { ToastProvider, useToast } from './context/ToastContext';
import './App.css';

function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setProfile(null);
      setProfileError('');
      setProfileLoading(Boolean(nextSession));
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setProfileError(error.message);
      setSession(data.session);
      setProfileLoading(Boolean(data.session));
      setLoading(false);
    }).catch(error => {
      if (!active) return;
      setProfileError(error.message || 'Unable to restore the login session');
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfileLoading(true);
    apiFetch('/api/auth/me')
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load account');
        if (active) setProfile(result);
      })
      .catch(error => {
        if (active) setProfileError(error.message || 'Unable to load account');
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => { active = false; };
  }, [session]);

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setProfile(null);
    setProfileError('');
  }

  return (
    <AuthContext.Provider value={{ session, profile, loading, profileLoading, profileError, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

function RequireAuth({ children }) {
  const { session, profile, loading, profileLoading, profileError } = useAuth();
  const location = useLocation();

  if (loading || (session && profileLoading)) {
    return <div className="page"><p className="muted">Checking your account...</p></div>;
  }
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;
  if (profileError || !profile) {
    return (
      <div className="page">
        <div className="card">
          <h2>Unable to verify your account</h2>
          <p className="muted">{profileError || 'Your account is not configured. Contact an Admin.'}</p>
        </div>
      </div>
    );
  }
  return children;
}

function AdminRoute({ children }) {
  const { profile } = useAuth();
  return ['admin', 'super_admin'].includes(profile?.role)
    ? children
    : <Navigate to="/create-invoice" replace />;
}

function SuperAdminRoute({ children }) {
  const { profile } = useAuth();
  return profile?.role === 'super_admin'
    ? children
    : <Navigate to="/" replace />;
}

function LoginRoute() {
  const { session, profile, loading, profileLoading } = useAuth();
  if (loading || (session && profileLoading)) return <div className="page"><p className="muted">Checking your account...</p></div>;
  if (session && profile) {
    return <Navigate to={['admin', 'super_admin'].includes(profile.role) ? '/' : '/create-invoice'} replace />;
  }
  return <LoginPage />;
}

function ProtectedRoutes() {
  const { profile } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes(profile.role);
  const homePath = isAdmin ? '/' : '/create-invoice';

  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={isAdmin ? <HomePage /> : <Navigate to="/create-invoice" replace />} />
          <Route path="/buyers" element={<AdminRoute><BuyersPage /></AdminRoute>} />
          <Route path="/sellers" element={<AdminRoute><SellersPage /></AdminRoute>} />
          <Route path="/items" element={<AdminRoute><ItemsPage /></AdminRoute>} />
          <Route path="/users" element={<SuperAdminRoute><UsersPage /></SuperAdminRoute>} />
          <Route path="/create-invoice" element={<CreateInvoicePage />} />
          <Route path="/invoices/:id/edit" element={<CreateInvoicePage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="*" element={<Navigate to={homePath} replace />} />
        </Routes>
      </main>
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <div className="app">
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route path="*" element={<RequireAuth><ProtectedRoutes /></RequireAuth>} />
          </Routes>
          <ToastContainer />
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}

function ToastContainer() {
  const { toasts, removeToast } = useToast();
  return (
    <div className="toast-container">
      {toasts.map(toast => (
        <Toast key={toast.id} toast={toast} onRemove={removeToast} />
      ))}
    </div>
  );
}
