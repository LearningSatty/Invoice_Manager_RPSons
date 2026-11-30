import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { apiFetch, usernameToAuthEmail } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameToAuthEmail(username),
        password
      });
      if (error) throw new Error('Invalid username or password');

      const response = await apiFetch('/api/auth/me');
      const profile = await response.json();
      if (!response.ok) throw new Error(profile.error || 'Unable to verify this account');
      const requestedPath = location.state?.from?.pathname;
      navigate(requestedPath && requestedPath !== '/login'
        ? requestedPath
        : ['admin', 'super_admin'].includes(profile.role) ? '/' : '/create-invoice', { replace: true });
    } catch (error) {
      await supabase.auth.signOut();
      addToast(error.message || 'Unable to sign in', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="card login-card">
        <div className="login-heading">
          <img className="login-brand-icon" src="/invoice-manager-icon.svg" alt="" />
          <div>
            <h1>Invoice Manager</h1>
            <p className="muted">Sign in to continue</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="login-form">
          <div className="field">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              name="username"
              autoComplete="username"
              required
              value={username}
              onChange={event => setUsername(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div className="password-input-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="password-visibility-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword(visible => !visible)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <LogIn size={18} /> {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
