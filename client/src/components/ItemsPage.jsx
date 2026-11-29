import { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const emptyItem = {
  item_name: '',
  item_code: '',
  hsn_sac: '',
  unit: 'Pieces',
  quantity_per_unit: '1',
  item_price: '',
  brand: '',
  company: ''
};

export default function ItemsPage() {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyItem);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    fetchItems();
  }, []);

  async function fetchItems() {
    try {
      const response = await fetch('/api/items');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      setItems(result);
    } catch (err) {
      addToast('Error loading item catalog: ' + (err.message || err), 'error');
    }
  }

  function startNewItem() {
    setForm(emptyItem);
    setEditingId(null);
    setShowForm(true);
  }

  function editItem(item) {
    setForm({
      item_name: item.item_name || '',
      item_code: item.item_code || '',
      hsn_sac: item.hsn_sac || '',
      unit: item.unit || 'Pieces',
      quantity_per_unit: String(item.quantity_per_unit ?? 1),
      item_price: item.item_price === null || item.item_price === undefined
        ? ''
        : String(item.item_price),
      brand: item.brand || '',
      company: item.company || ''
    });
    setEditingId(item.id);
    setShowForm(true);
  }

  async function saveItem(event) {
    event.preventDefault();
    const item = {
      ...form,
      item_name: form.item_name.trim(),
      item_code: form.item_code.trim(),
      hsn_sac: form.hsn_sac.trim(),
      quantity_per_unit: Number(form.quantity_per_unit),
      item_price: Number(form.item_price),
      brand: form.brand.trim(),
      company: form.company.trim()
    };

    try {
      if (!item.item_name || !item.item_code || !item.hsn_sac) {
        addToast('Item name, item code, and HSN/SAC are required', 'error');
        return;
      }
      if (!Number.isFinite(item.quantity_per_unit) || item.quantity_per_unit <= 0) {
        addToast('Enter a quantity greater than 0', 'error');
        return;
      }
      if (!Number.isFinite(item.item_price) || item.item_price <= 0) {
        addToast('Enter an item price greater than 0', 'error');
        return;
      }

      const response = await fetch(editingId ? `/api/items/${editingId}` : '/api/items', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);

      setForm(emptyItem);
      setEditingId(null);
      setShowForm(false);
      await fetchItems();
      addToast(editingId ? 'Catalog item updated successfully' : 'Catalog item added successfully', 'success');
    } catch (err) {
      addToast('Error saving catalog item: ' + (err.message || err), 'error');
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete ${item.item_name} from the item catalog?`)) return;
    try {
      const response = await fetch(`/api/items/${item.id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed with status ${response.status}`);
      await fetchItems();
      addToast('Catalog item deleted successfully', 'success');
    } catch (err) {
      addToast('Error deleting catalog item: ' + (err.message || err), 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Item Catalog</h2>
        <button className="btn btn-primary" onClick={startNewItem}>
          <Plus size={18} /> Add Item
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h3>{editingId ? 'Edit Catalog Item' : 'Add Catalog Item'}</h3>
          <form onSubmit={saveItem} className="form-grid">
            <div className="field">
              <label htmlFor="catalog-item-name">Item Name <span className="req">*</span></label>
              <input
                id="catalog-item-name"
                required
                value={form.item_name}
                onChange={event => setForm({ ...form, item_name: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-item-code">Item Code <span className="req">*</span></label>
              <input
                id="catalog-item-code"
                required
                value={form.item_code}
                onChange={event => setForm({ ...form, item_code: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-hsn">HSN/SAC <span className="req">*</span></label>
              <input
                id="catalog-hsn"
                required
                value={form.hsn_sac}
                onChange={event => setForm({ ...form, hsn_sac: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-unit">Unit <span className="req">*</span></label>
              <select
                id="catalog-unit"
                required
                value={form.unit}
                onChange={event => setForm({ ...form, unit: event.target.value })}
              >
                <option value="Pieces">Pieces</option>
                <option value="KG">KG</option>
                <option value="EA">EA</option>
                <option value="Pack">Pack</option>
                <option value="Box">Box</option>
                <option value="m">m</option>
                <option value="gm">gm</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="catalog-quantity-per-unit">Quantity per Unit <span className="req">*</span></label>
              <input
                id="catalog-quantity-per-unit"
                type="number"
                min="0.01"
                step="any"
                required
                value={form.quantity_per_unit}
                onChange={event => setForm({ ...form, quantity_per_unit: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-item-price">Item Price <span className="req">*</span></label>
              <input
                id="catalog-item-price"
                type="number"
                min="0.01"
                step="any"
                required
                value={form.item_price}
                onChange={event => setForm({ ...form, item_price: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-brand">Brand</label>
              <input
                id="catalog-brand"
                value={form.brand}
                onChange={event => setForm({ ...form, brand: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="catalog-company">Company</label>
              <input
                id="catalog-company"
                value={form.company}
                onChange={event => setForm({ ...form, company: event.target.value })}
              />
            </div>
            <div className="field full actions">
              <button type="submit" className="btn btn-primary">Save Item</button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item Name</th>
              <th>Item Code</th>
              <th>HSN/SAC</th>
              <th>Unit</th>
              <th>Quantity per Unit</th>
              <th>Item Price</th>
              <th>Brand</th>
              <th>Company</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item.id}>
                <td>{item.item_name}</td>
                <td>{item.item_code}</td>
                <td>{item.hsn_sac}</td>
                <td>{item.unit}</td>
                <td>{item.quantity_per_unit} {item.unit}</td>
                <td>{item.item_price == null ? '—' : `₹ ${Number(item.item_price).toFixed(2)}`}</td>
                <td>{item.brand || '—'}</td>
                <td>{item.company || '—'}</td>
                <td className="actions">
                  <button className="btn icon-btn" title="Edit item" onClick={() => editItem(item)}>
                    <Edit3 size={16} />
                  </button>
                  <button className="btn icon-btn danger" title="Delete item" onClick={() => deleteItem(item)}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan="9" className="muted">No catalog items yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
