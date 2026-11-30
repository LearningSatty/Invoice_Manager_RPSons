import { useState, useEffect } from 'react';
import { Plus, Download, Printer, Pencil } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch, apiRequest } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function InvoicesPage() {
  const { addToast } = useToast();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchInvoices(); }, []);

  async function fetchInvoices() {
    try {
      setInvoices(await apiRequest('/api/invoices'));
    } catch (err) {
      addToast('Error loading invoices: ' + (err.message || err), 'error');
    } finally {
      setLoading(false);
    }
  }

  async function openPDF(id, download = false) {
    const previewWindow = download ? null : window.open('about:blank', '_blank');
    try {
      const response = await apiFetch(`/api/invoices/${id}/pdf${download ? '?download=1' : ''}`);
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || `Request failed with status ${response.status}`);
      }
      const url = URL.createObjectURL(await response.blob());
      if (download) {
        const link = document.createElement('a');
        link.href = url;
        link.download = `invoice-${id}.pdf`;
        link.click();
      } else if (previewWindow) {
        previewWindow.location.href = url;
      } else {
        URL.revokeObjectURL(url);
        throw new Error('Allow pop-ups to preview the invoice PDF');
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      previewWindow?.close();
      addToast(`Error opening invoice PDF: ${error.message || error}`, 'error');
    }
  }

  if (loading) return <div className="page"><p className="muted">Loading invoices...</p></div>;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Invoices</h2>
        <Link to="/create-invoice" className="btn btn-primary"><Plus size={18} /> New Invoice</Link>
      </div>
      <table>
        <thead>
          <tr><th>Invoice No.</th><th>Seller Firm</th><th>Buyer</th><th>Date</th><th>PO No.</th><th>Total</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {invoices.map(inv => (
            <tr key={inv.id}>
              <td>{inv.invoice_number}</td>
              <td>{inv.sellers?.firm_name || '—'}</td>
              <td>{inv.buyers?.name || '—'}</td>
              <td>{inv.date || '—'}</td>
              <td>{inv.po_number || '—'}</td>
              <td>₹ {(inv.total || 0).toFixed(2)}</td>
              <td className="actions">
                <button className="btn icon-btn" title="Download invoice PDF" onClick={() => openPDF(inv.id, true)}><Download size={16} /></button>
                <Link className="btn icon-btn" title="Edit invoice" to={`/invoices/${inv.id}/edit`}><Pencil size={16} /></Link>
                <button className="btn icon-btn" title="Preview PDF" onClick={() => openPDF(inv.id)}>
                  <Printer size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
