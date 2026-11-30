import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Users, FileText, Save, Building2, Package, LogOut, UserRound, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { profile, signOut } = useAuth();
  const { addToast } = useToast();
  const isAdmin = ['admin', 'super_admin'].includes(profile.role);
  const roleLabel = profile.role === 'super_admin' ? 'Super Admin' : profile.role === 'admin' ? 'Admin' : 'Supplier';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  async function handleSignOut() {
    try {
      await signOut();
      setMenuOpen(false);
    } catch (error) {
      addToast(`Unable to sign out: ${error.message || error}`, 'error');
    }
  }

  return (
    <nav className={`navbar${menuOpen ? ' navbar-menu-open' : ''}`}>
      <div className="navbar-brand">
        <Link to={isAdmin ? '/' : '/create-invoice'}>
          <img className="app-brand-icon" src="/invoice-manager-icon.svg" alt="" />
          <span>Invoice Manager</span>
        </Link>
      </div>
      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen(open => !open)}
      >
        {menuOpen ? <X size={23} /> : <Menu size={23} />}
      </button>
      {menuOpen && (
        <button
          type="button"
          className="mobile-menu-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <div id="primary-navigation" className={`navbar-links${menuOpen ? ' mobile-open' : ''}`}>
        <div className="navbar-account">
          <span className="navbar-user">{profile.username} · {roleLabel}</span>
        </div>
        {isAdmin && <>
          <Link to="/buyers" onClick={() => setMenuOpen(false)}><Users size={20} /> Buyers</Link>
          <Link to="/sellers" onClick={() => setMenuOpen(false)}><Building2 size={20} /> Sellers / Firm</Link>
          <Link to="/items" onClick={() => setMenuOpen(false)}><Package size={20} /> Items</Link>
        </>}
        {profile.role === 'super_admin' && (
          <Link to="/users" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Users</Link>
        )}
        <Link to="/create-invoice" onClick={() => setMenuOpen(false)}>
          <FileText size={20} /> Create Invoice
        </Link>
        <Link to="/invoices" onClick={() => setMenuOpen(false)}>
          <Save size={20} /> Invoices
        </Link>
        <button type="button" className="navbar-signout" onClick={handleSignOut}>
          <LogOut size={18} /> Sign out
        </button>
      </div>
    </nav>
  );
}
