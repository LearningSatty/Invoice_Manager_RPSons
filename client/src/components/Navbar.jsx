import { Link } from 'react-router-dom';
import { Users, FileText, Save, Building2, Package, LogOut, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Navbar() {
  const { profile, signOut } = useAuth();
  const { addToast } = useToast();
  const isAdmin = ['admin', 'super_admin'].includes(profile.role);
  const roleLabel = profile.role === 'super_admin' ? 'Super Admin' : profile.role === 'admin' ? 'Admin' : 'Supplier';

  async function handleSignOut() {
    try {
      await signOut();
    } catch (error) {
      addToast(`Unable to sign out: ${error.message || error}`, 'error');
    }
  }

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to={isAdmin ? '/' : '/create-invoice'}>
          <img className="app-brand-icon" src="/invoice-manager-icon.svg" alt="" />
          <span>Invoice Manager</span>
        </Link>
      </div>
      <div className="navbar-links">
        {isAdmin && <>
          <Link to="/buyers"><Users size={20} /> Buyers</Link>
          <Link to="/sellers"><Building2 size={20} /> Sellers / Firm</Link>
          <Link to="/items"><Package size={20} /> Items</Link>
        </>}
        {profile.role === 'super_admin' && (
          <Link to="/users"><UserRound size={20} /> Users</Link>
        )}
        <Link to="/create-invoice">
          <FileText size={20} /> Create Invoice
        </Link>
        <Link to="/invoices">
          <Save size={20} /> Invoices
        </Link>
        <span className="navbar-user">{profile.username} · {roleLabel}</span>
        <button type="button" className="navbar-signout" onClick={handleSignOut}>
          <LogOut size={18} /> Sign out
        </button>
      </div>
    </nav>
  );
}
