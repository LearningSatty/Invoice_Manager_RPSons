import { Fragment, useEffect, useState } from 'react';
import { KeyRound, Plus, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const emptyForm = { username: '', password: '', role: 'supplier' };

export default function UsersPage() {
  const { addToast } = useToast();
  const { profile } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    try {
      const response = await apiFetch('/api/auth/users');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      setUsers(result);
    } catch (error) {
      addToast(`Error loading users: ${error.message || error}`, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function createUser(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiFetch('/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      setForm(emptyForm);
      setUsers(current => [...current, result]);
      addToast(`${result.role === 'admin' ? 'Admin' : 'Supplier'} account created`, 'success');
    } catch (error) {
      addToast(`Error creating user: ${error.message || error}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function resetUserPassword(event) {
    event.preventDefault();
    if (resetPassword.length < 10) {
      addToast('Password must be at least 10 characters', 'error');
      return;
    }
    if (resetPassword !== confirmPassword) {
      addToast('Passwords do not match', 'error');
      return;
    }

    setResetting(true);
    try {
      const response = await apiFetch(`/api/auth/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPassword })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      setResetTarget(null);
      setResetPassword('');
      setConfirmPassword('');
      addToast(`Password reset for ${resetTarget.username}`, 'success');
    } catch (error) {
      addToast(`Error resetting password: ${error.message || error}`, 'error');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header"><h2>User Management</h2></div>
      <section className="card">
        <h3>Add User</h3>
        <form onSubmit={createUser} className="form-grid">
          <div className="field">
            <label htmlFor="new-username">Username</label>
            <input
              id="new-username"
              required
              minLength={3}
              maxLength={32}
              pattern="[A-Za-z0-9._-]+"
              autoComplete="off"
              value={form.username}
              onChange={event => setForm({ ...form, username: event.target.value })}
            />
            <small className="muted">3–32 letters, numbers, dots, underscores, or hyphens.</small>
          </div>
          <div className="field">
            <label htmlFor="new-user-password">Password</label>
            <input
              id="new-user-password"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={form.password}
              onChange={event => setForm({ ...form, password: event.target.value })}
            />
            <small className="muted">At least 10 characters.</small>
          </div>
          <div className="field">
            <label htmlFor="new-user-role">Role</label>
            <select
              id="new-user-role"
              value={form.role}
              onChange={event => setForm({ ...form, role: event.target.value })}
            >
              <option value="supplier">Supplier</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="field actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={18} /> {saving ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Users</h3>
        {loading ? <p className="muted">Loading users...</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Created</th>{profile.role === 'super_admin' && <th>Actions</th>}</tr></thead>
              <tbody>
                {users.map(user => (
                  <Fragment key={user.id}>
                    <tr>
                      <td>{user.username}</td>
                      <td>{user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : 'Supplier'}</td>
                      <td>{user.is_active ? 'Active' : 'Inactive'}</td>
                      <td>{new Date(user.created_at).toLocaleDateString()}</td>
                      {profile.role === 'super_admin' && (
                        <td>
                          {user.id !== profile.id && (
                            <button
                              type="button"
                              className="btn small"
                              onClick={() => {
                                setResetTarget(user);
                                setResetPassword('');
                                setConfirmPassword('');
                              }}
                            >
                              <KeyRound size={15} /> Change password
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                    {resetTarget?.id === user.id && (
                      <tr>
                        <td colSpan={profile.role === 'super_admin' ? 5 : 4}>
                          <form className="user-password-reset" onSubmit={resetUserPassword}>
                            <strong>Set a new password for {user.username}</strong>
                            <div className="form-grid">
                              <div className="field">
                                <label htmlFor={`reset-password-${user.id}`}>New password</label>
                                <input
                                  id={`reset-password-${user.id}`}
                                  type="password"
                                  autoComplete="new-password"
                                  minLength={10}
                                  required
                                  value={resetPassword}
                                  onChange={event => setResetPassword(event.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label htmlFor={`confirm-password-${user.id}`}>Confirm new password</label>
                                <input
                                  id={`confirm-password-${user.id}`}
                                  type="password"
                                  autoComplete="new-password"
                                  minLength={10}
                                  required
                                  value={confirmPassword}
                                  onChange={event => setConfirmPassword(event.target.value)}
                                />
                              </div>
                            </div>
                            <div className="actions">
                              <button type="submit" className="btn btn-primary" disabled={resetting}>
                                {resetting ? 'Resetting...' : 'Save new password'}
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={resetting}
                                onClick={() => setResetTarget(null)}
                              >
                                <X size={16} /> Cancel
                              </button>
                            </div>
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {users.length === 0 && <tr><td colSpan={profile.role === 'super_admin' ? 5 : 4}>No users found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
