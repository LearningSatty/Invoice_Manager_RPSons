import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, RefreshCw, X, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { amountToWords } from '../utils/amountToWords';

function getInvoiceTotals(items, taxPercentage) {
  const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  const tax = subtotal * Number(taxPercentage) / 100;
  const total = subtotal + tax;

  return {
    subtotal: subtotal.toFixed(2),
    tax,
    total: total.toFixed(2),
    total_in_words: amountToWords(total)
  };
}

function TradeSelect({ id, value, options, onChange, placeholder }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const selectedIndex = options.findIndex(option => option.value === value);
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    if (!isOpen) return undefined;
    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) optionRefs.current[selectedIndex >= 0 ? selectedIndex : 0]?.focus();
  }, [isOpen, selectedIndex]);

  function chooseOption(option) {
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div
      className="trade-select"
      ref={containerRef}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="trade-select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        onClick={() => setIsOpen(open => !open)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setIsOpen(true);
          } else if (event.key === 'Escape') {
            setIsOpen(false);
          }
        }}
      >
        <span className={!selectedOption ? 'trade-select-placeholder' : ''}>
          {selectedOption?.label || placeholder}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {isOpen && (
        <div id={`${id}-options`} className="trade-select-options" role="listbox" aria-labelledby={id}>
          {options.map((option, index) => (
            <button
              key={option.value || `empty-${index}`}
              ref={element => { optionRefs.current[index] = element; }}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className="trade-select-option"
              onClick={() => chooseOption(option)}
              onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setIsOpen(false);
                  triggerRef.current?.focus();
                } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  const nextIndex = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
                  optionRefs.current[nextIndex]?.focus();
                }
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CreateInvoicePage() {
  const navigate = useNavigate();
  const { id: invoiceId } = useParams();
  const { addToast } = useToast();
  const [invoice, setInvoice] = useState({
    invoice_number: '', date: new Date().toISOString().split('T')[0], seller_id: '', buyer_id: '',
    billing_address_id: '', shipping_address_id: '', po_number: '',
    state: '', tax_percentage: 0, subtotal: 0, tax: 0, total: 0, total_in_words: amountToWords(0),
    items: [{ item_name: '', item_code: '', hsn_sac: '', quantity: 1, unit: 'EA', price_per_unit: '', amount: 0 }],
  });
  const [nextNumber, setNextNumber] = useState('');
  const [numberWarning, setNumberWarning] = useState('');
  const [numberExists, setNumberExists] = useState(false);
  const [buyers, setBuyers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [buyerDetail, setBuyerDetail] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(Boolean(invoiceId));
  const [showPreview, setShowPreview] = useState(false);
  const [savingInvoice, setSavingInvoice] = useState(false);

  useEffect(() => {
    fetchBuyers();
    fetchSellers();
    fetchCatalogItems();
    if (invoiceId) {
      setLoadingInvoice(true);
      loadInvoice();
    } else {
      fetchNextNumber();
    }
  }, [invoiceId]);

  async function loadInvoice() {
    try {
      const response = await fetch(`/api/invoices/${invoiceId}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      const items = (result.invoice_items || []).map(item => ({
        item_name: item.item_name || '',
        item_code: item.item_code || '',
        hsn_sac: item.hsn_sac || '',
        quantity: String(item.quantity ?? ''),
        unit: item.unit || 'EA',
        price_per_unit: String(item.price_per_unit ?? ''),
        amount: Number(item.amount || 0).toFixed(2)
      }));
      const totals = getInvoiceTotals(items, result.tax_percentage || 0);
      setInvoice({
        invoice_number: result.invoice_number || '',
        date: result.date || new Date().toISOString().split('T')[0],
        seller_id: result.seller_id || '',
        buyer_id: result.buyer_id || '',
        billing_address_id: result.billing_address_id || '',
        shipping_address_id: result.shipping_address_id || '',
        po_number: result.po_number || '',
        state: result.state || '',
        tax_percentage: result.tax_percentage || 0,
        ...totals,
        items
      });
    } catch (err) {
      addToast('Error loading invoice: ' + (err.message || err), 'error');
    } finally {
      setLoadingInvoice(false);
    }
  }

  async function fetchBuyers() {
    try {
      const { data, error } = await supabase.from('buyers').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setBuyers(data || []);
    } catch (err) {
      addToast('Error loading buyers: ' + (err.message || err), 'error');
    }
  }

  async function fetchSellers() {
    try {
      const { data, error } = await supabase.from('sellers').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setSellers(data || []);
    } catch (err) {
      addToast('Error loading sellers: ' + (err.message || err), 'error');
    }
  }

  async function fetchCatalogItems() {
    try {
      const { data, error } = await supabase
        .from('item_catalog')
        .select('id, item_name, item_code, hsn_sac, item_price')
        .order('item_name', { ascending: true });
      if (error) throw error;
      setCatalogItems(data || []);
    } catch (err) {
      addToast('Error loading item catalog: ' + (err.message || err), 'error');
    }
  }

  async function fetchNextNumber() {
    try {
      const { data, error } = await supabase.from('invoices').select('invoice_number').order('invoice_number', { ascending: false }).limit(1);
      if (error) throw error;
      let next = 1;
      if (data && data.length > 0) next = parseInt(data[0].invoice_number, 10) + 1;
      setNextNumber(next.toString());
      setInvoice(prev => ({ ...prev, invoice_number: next.toString() }));
      setNumberWarning('');
      setNumberExists(false);
    } catch (err) {
      addToast('Error loading invoice number: ' + (err.message || err), 'error');
    }
  }

  async function validateNumber() {
    const num = invoice.invoice_number;
    if (!/^\d+$/.test(num)) {
      setNumberExists(false);
      setNumberWarning('Must be numeric');
      return;
    }
    try {
      let existingQuery = supabase.from('invoices').select('id').eq('invoice_number', num);
      if (invoiceId) existingQuery = existingQuery.neq('id', invoiceId);
      const { data: existing, error: existErr } = await existingQuery.limit(1);
      if (existErr) throw existErr;
      if (existing && existing.length > 0) {
        setNumberExists(true);
        setNumberWarning(`Invoice number ${num} is already used.`);
        return;
      }
      setNumberExists(false);
      const { data: maxData, error: maxErr } = await supabase.from('invoices').select('invoice_number').order('invoice_number', { ascending: false }).limit(1);
      if (maxErr) throw maxErr;
      if (maxData && maxData.length > 0) {
        const maxNum = parseInt(maxData[0].invoice_number, 10);
        if (parseInt(num, 10) < maxNum) {
          setNumberWarning(`Invoice number ${num} is less than highest existing (${maxNum}).`);
          return;
        }
      }
      setNumberWarning('');
      setNumberExists(false);
    } catch (err) {
      addToast('Error validating invoice number: ' + (err.message || err), 'error');
    }
  }

  async function loadBuyer() {
    if (!invoice.buyer_id) return;
    try {
      const { data, error } = await supabase.from('buyers').select('*, buyer_addresses(*)').eq('id', invoice.buyer_id).single();
      if (error) throw error;
      setBuyerDetail(data);
    } catch (err) {
      addToast('Error loading buyer: ' + (err.message || err), 'error');
    }
  }

  useEffect(() => { if (invoice.buyer_id) loadBuyer(); }, [invoice.buyer_id]);

  function addItem() {
    setInvoice(prev => ({ ...prev, items: [...prev.items, { item_name: '', item_code: '', hsn_sac: '', quantity: 1, unit: 'EA', price_per_unit: '', amount: 0 }] }));
  }
  function removeItem(i) {
    setInvoice(prev => {
      const items = prev.items.filter((_, idx) => idx !== i);
      return { ...prev, items, ...getInvoiceTotals(items, prev.tax_percentage) };
    });
  }
  function updateItem(i, key, val) {
    setInvoice(prev => {
      const items = [...prev.items];
      items[i] = { ...items[i], [key]: val };
      const q = parseFloat(items[i].quantity) || 0;
      const p = parseFloat(items[i].price_per_unit) || 0;
      items[i].amount = (q * p).toFixed(2);
      return { ...prev, items, ...getInvoiceTotals(items, prev.tax_percentage) };
    });
  }

  function updateCatalogField(rowIndex, field, value) {
    const matchedItem = catalogItems.find(item =>
      (field === 'item_name' ? item.item_name : item.item_code).toLocaleLowerCase()
      === value.trim().toLocaleLowerCase()
    );
    setInvoice(prev => {
      const items = [...prev.items];
      const currentItem = items[rowIndex];
      const updatedItem = {
        ...currentItem,
        [field]: value,
        ...(matchedItem ? {
          item_name: matchedItem.item_name,
          item_code: matchedItem.item_code,
          hsn_sac: matchedItem.hsn_sac,
          ...(matchedItem.item_price != null
            ? { price_per_unit: String(matchedItem.item_price) }
            : {})
        } : {})
      };
      const quantity = Number(updatedItem.quantity) || 0;
      const price = Number(updatedItem.price_per_unit) || 0;
      updatedItem.amount = (quantity * price).toFixed(2);
      items[rowIndex] = updatedItem;
      return { ...prev, items, ...getInvoiceTotals(items, prev.tax_percentage) };
    });
  }

  function updateTaxPercentage(value) {
    setInvoice(prev => {
      return { ...prev, tax_percentage: value, ...getInvoiceTotals(prev.items, value) };
    });
  }

  function previewInvoice() {
    if (!invoice.invoice_number || !/^\d+$/.test(invoice.invoice_number)) { addToast('Invoice number must be numeric', 'error'); return; }
    if (!invoice.seller_id) { addToast('Seller is required', 'error'); return; }
    if (!invoice.buyer_id) { addToast('Buyer is required', 'error'); return; }
    if (!invoice.po_number.trim()) { addToast('PO Number is required', 'error'); return; }
    if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
      addToast('Add at least one order item', 'error');
      return;
    }

    for (const [index, item] of invoice.items.entries()) {
      const itemNumber = index + 1;
      const itemName = item.item_name.trim();
      const quantity = Number(item.quantity);
      const pricePerUnit = Number(item.price_per_unit);

      if (!itemName) {
        addToast(`Enter Item Name for item ${itemNumber}`, 'error');
        return;
      }
      if (item.quantity === '' || !Number.isFinite(quantity) || quantity <= 0) {
        addToast(`Enter a valid Quantity greater than 0 for item ${itemNumber}`, 'error');
        return;
      }
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(item.price_per_unit) || !Number.isFinite(pricePerUnit) || pricePerUnit <= 0) {
        addToast(`Enter a valid Price/Unit greater than 0 for item ${itemNumber}`, 'error');
        return;
      }
    }

    setShowPreview(true);
  }

  async function confirmSaveInvoice() {
    if (savingInvoice) return;
    setSavingInvoice(true);
    // Send all data (invoice + items) in one payload
    const payload = {
      invoice_number: invoice.invoice_number,
      date: invoice.date,
      seller_id: invoice.seller_id,
      buyer_id: invoice.buyer_id,
      billing_address_id: invoice.billing_address_id,
      shipping_address_id: invoice.shipping_address_id,
      po_number: invoice.po_number,
      state: invoice.state,
      tax_percentage: invoice.tax_percentage || 0,
      subtotal: invoice.subtotal,
      tax: invoice.tax,
      total: invoice.total,
      total_in_words: invoice.total_in_words,
      items: invoice.items.map(it => ({
        item_name: it.item_name,
        item_code: it.item_code,
        hsn_sac: it.hsn_sac,
        quantity: it.quantity,
        unit: it.unit,
        price_per_unit: it.price_per_unit,
        amount: it.amount
      }))
    };
    try {
      const response = await fetch(invoiceId ? `/api/invoices/${invoiceId}` : '/api/invoices', {
        method: invoiceId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || `Request failed with status ${response.status}`);
      }

      addToast(invoiceId ? 'Invoice updated successfully' : 'Invoice saved successfully', 'success');
      navigate('/invoices');
    } catch (err) {
      addToast('Error saving invoice: ' + (err.message || err), 'error');
    } finally {
      setSavingInvoice(false);
    }
  }

  const selectedSeller = sellers.find(seller => seller.id === invoice.seller_id);
  const selectedBuyer = buyers.find(buyer => buyer.id === invoice.buyer_id);
  const selectedBillingAddress = buyerDetail?.buyer_addresses?.find(address => address.id === invoice.billing_address_id);
  const selectedShippingAddress = buyerDetail?.buyer_addresses?.find(address => address.id === invoice.shipping_address_id);

  if (loadingInvoice) {
    return <div className="page"><p className="muted">Loading invoice...</p></div>;
  }

  return (
    <div className="page">
      <div className="page-header">
        <Link to="/invoices"><ArrowLeft size={20} /></Link>
        <h2>{invoiceId ? 'Edit Invoice' : 'Create Invoice'}</h2>
      </div>

      <div className="invoice-form">
        <div className="card trade-card">
          <h3>1. Trade Information</h3>
          <div className="form-grid">
            <div className="field">
              <label>Invoice No.</label>
              <div className="input-with-btn">
                <input
                  required maxLength="20"
                  value={invoice.invoice_number}
                  onChange={e => {
                    const v = e.target.value.replace(/\D/g, '');
                    setInvoice(prev => ({ ...prev, invoice_number: v }));
                    setNumberWarning('');
                    setNumberExists(false);
                  }}
                  onBlur={validateNumber}
                />
                <button type="button" className="btn small" onClick={fetchNextNumber}><RefreshCw size={16} /></button>
              </div>
              {numberWarning && <div className={`hint ${numberExists ? 'error' : 'warning'}`}>{numberWarning}</div>}
            </div>
            <div className="field">
              <label>Date</label>
              <input type="date" required value={invoice.date} onChange={e => setInvoice({ ...invoice, date: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="invoice-seller">Seller / Firm <span className="req">*</span></label>
              <TradeSelect
                id="invoice-seller"
                value={invoice.seller_id}
                placeholder="Select seller firm"
                options={[
                  { value: '', label: 'Select seller firm' },
                  ...sellers.map(seller => ({ value: seller.id, label: seller.firm_name }))
                ]}
                onChange={value => setInvoice(prev => ({ ...prev, seller_id: value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="invoice-buyer">Buyer</label>
              <TradeSelect
                id="invoice-buyer"
                value={invoice.buyer_id}
                placeholder="Select buyer"
                options={[
                  { value: '', label: 'Select buyer' },
                  ...buyers.map(buyer => ({ value: buyer.id, label: buyer.name }))
                ]}
                onChange={value => setInvoice(prev => ({ ...prev, buyer_id: value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="invoice-billing-address">Billing Address</label>
              <TradeSelect
                id="invoice-billing-address"
                value={invoice.billing_address_id}
                placeholder="Same as buyer default"
                options={[
                  { value: '', label: 'Same as buyer default' },
                  ...(buyerDetail?.buyer_addresses || [])
                    .filter(address => address.type === 'billing')
                    .map(address => ({
                      value: address.id,
                      label: `${address.address_line}, ${address.city}`
                    }))
                ]}
                onChange={value => setInvoice(prev => ({ ...prev, billing_address_id: value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="invoice-shipping-address">Shipping Address</label>
              <TradeSelect
                id="invoice-shipping-address"
                value={invoice.shipping_address_id}
                placeholder="Same as billing"
                options={[
                  { value: '', label: 'Same as billing' },
                  ...(buyerDetail?.buyer_addresses || [])
                    .filter(address => address.type === 'shipping')
                    .map(address => ({
                      value: address.id,
                      label: `${address.address_line}, ${address.city}`
                    }))
                ]}
                onChange={value => setInvoice(prev => ({ ...prev, shipping_address_id: value }))}
              />
            </div>
            <div className="field full">
              <label>PO Number <span className="req">*</span></label>
              <input required maxLength={15} value={invoice.po_number} onChange={e => setInvoice({ ...invoice, po_number: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="card order-card">
          <h3>2. Order Details</h3>
          <datalist id="invoice-item-names">
            {catalogItems.map(catalogItem => (
              <option
                key={catalogItem.id}
                value={catalogItem.item_name}
                label={`${catalogItem.item_code} · HSN ${catalogItem.hsn_sac}`}
              />
            ))}
          </datalist>
          <datalist id="invoice-item-codes">
            {catalogItems.map(catalogItem => (
              <option
                key={catalogItem.id}
                value={catalogItem.item_code}
                label={`${catalogItem.item_name} · HSN ${catalogItem.hsn_sac}`}
              />
            ))}
          </datalist>
          <div className="table-wrap">
            <table className="invoice-items-table">
              <thead>
                <tr><th>Item Name</th><th>Item Code</th><th>HSN/SAC</th><th>Quantity</th><th>Unit</th><th>Price/Unit</th><th>Amount</th><th></th></tr>
              </thead>
              <tbody>
                {invoice.items.map((it, i) => (
                  <tr key={i}>
                    <td data-label="Item Name">
                      <input
                        aria-label={`Item name ${i + 1}`}
                        list="invoice-item-names"
                        value={it.item_name}
                        onChange={e => updateCatalogField(i, 'item_name', e.target.value)}
                      />
                    </td>
                    <td data-label="Item Code">
                      <input
                        aria-label={`Item code ${i + 1}`}
                        list="invoice-item-codes"
                        value={it.item_code}
                        onChange={e => updateCatalogField(i, 'item_code', e.target.value)}
                      />
                    </td>
                    <td data-label="HSN/SAC"><input value={it.hsn_sac} onChange={e => updateItem(i, 'hsn_sac', e.target.value)} /></td>
                    <td data-label="Quantity"><input type="number" min="0.01" step="any" value={it.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} /></td>
                    <td data-label="Unit">
                      <select value={it.unit} onChange={e => updateItem(i, 'unit', e.target.value)}>
                        {!['Pieces', 'KG', 'EA', 'Pack', 'Box', 'm'].includes(it.unit)
                          && <option value={it.unit}>{it.unit}</option>}
                        <option value="Pieces">Pieces</option>
                        <option value="KG">KG</option>
                        <option value="EA">EA</option>
                        <option value="Pack">Pack</option>
                        <option value="Box">Box</option>
                        <option value="m">m</option>
                      </select>
                    </td>
                    <td data-label="Price/Unit"><input type="text" inputMode="decimal" value={it.price_per_unit} onChange={e => {
                      const value = e.target.value;
                      if (/^\d*\.?\d*$/.test(value)) updateItem(i, 'price_per_unit', value);
                    }} /></td>
                    <td className="amount" data-label="Amount">{parseFloat(it.amount).toFixed(2)}</td>
                    <td data-label="Remove"><button className="btn icon-btn danger" aria-label={`Remove item ${i + 1}`} onClick={() => removeItem(i)}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn" onClick={addItem}><Plus size={18} /> Add Item</button>
          <div className="totals">
            <div className="tax-row">
              <div className="tax-selector">
                <label htmlFor="tax-percentage">Tax</label>
                <select id="tax-percentage" value={invoice.tax_percentage} onChange={e => updateTaxPercentage(e.target.value)}>
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
              <span>{invoice.tax.toFixed(2)}</span>
            </div>
            <div className="grand"><span>Total</span><span>{invoice.total}</span></div>
            <div className="field full">
              <label>Total in Words</label>
              <input value={invoice.total_in_words} readOnly />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" onClick={previewInvoice}><Save size={20} /> Review Invoice</button>
        </div>
      </div>

      {showPreview && (
        <div className="invoice-preview-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !savingInvoice) setShowPreview(false);
        }}>
          <section
            className="invoice-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-preview-title"
            onKeyDown={event => {
              if (event.key === 'Escape' && !savingInvoice) setShowPreview(false);
            }}
          >
            <header className="invoice-preview-header">
              <div>
                <p className="muted">Please review before saving</p>
                <h2 id="invoice-preview-title">Invoice Preview</h2>
              </div>
              <button
                type="button"
                className="btn icon-btn"
                aria-label="Close preview"
                autoFocus
                disabled={savingInvoice}
                onClick={() => setShowPreview(false)}
              >
                <X size={20} />
              </button>
            </header>

            <div className="invoice-preview-content">
              <div className="invoice-preview-summary">
                <div><span>Invoice No.</span><strong>{invoice.invoice_number}</strong></div>
                <div><span>Date</span><strong>{invoice.date || '—'}</strong></div>
                <div><span>PO Number</span><strong>{invoice.po_number || '—'}</strong></div>
                <div><span>Seller</span><strong>{selectedSeller?.firm_name || '—'}</strong></div>
                <div><span>Buyer</span><strong>{selectedBuyer?.name || '—'}</strong></div>
                <div><span>Billing Address</span><strong>{selectedBillingAddress?.address_line || 'Default address'}</strong></div>
                <div><span>Shipping Address</span><strong>{selectedShippingAddress?.address_line || 'Same as billing'}</strong></div>
              </div>

              <div className="table-wrap invoice-preview-items-wrap">
                <table className="invoice-preview-items">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th><span className="preview-desktop-label">Quantity</span><span className="preview-mobile-label">Q</span></th>
                      <th><span className="preview-desktop-label">Price/Unit</span><span className="preview-mobile-label">Price</span></th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item, index) => (
                      <tr key={`${index}-${item.item_code}`}>
                        <td>{item.item_name}</td>
                        <td>{item.quantity}</td>
                        <td>{Number(item.price_per_unit).toFixed(2)}</td>
                        <td>{Number(item.amount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="invoice-preview-totals">
                <div><span>Subtotal</span><strong>₹ {Number(invoice.subtotal).toFixed(2)}</strong></div>
                <div><span>Tax ({invoice.tax_percentage}%)</span><strong>₹ {Number(invoice.tax).toFixed(2)}</strong></div>
                <div className="invoice-preview-grand-total"><span>Total</span><strong>₹ {Number(invoice.total).toFixed(2)}</strong></div>
                <p>{invoice.total_in_words}</p>
              </div>
            </div>

            <footer className="invoice-preview-actions">
              <button
                type="button"
                className="btn"
                disabled={savingInvoice}
                onClick={() => setShowPreview(false)}
              >
                Back to Edit
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={savingInvoice}
                onClick={confirmSaveInvoice}
              >
                <Save size={18} />
                {savingInvoice ? 'Saving...' : invoiceId ? 'Confirm Update' : 'Confirm and Save'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
