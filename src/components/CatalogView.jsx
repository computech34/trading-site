import { useState, useMemo } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { api, formatCurrency } from '../api';
import ProductModal from './ProductModal';

export default function CatalogView({ products, categories, onRefresh, onNotify }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editingProduct, setEditingProduct] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = categoryFilter === 'All' || p.category === categoryFilter;
      const qMatch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [products, search, categoryFilter]);

  function openCreate() {
    setEditingProduct(null);
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditingProduct(product);
    setModalOpen(true);
  }

  async function handleSave(payload) {
    if (editingProduct) {
      await api.updateProduct(editingProduct.id, payload);
      onNotify('Product updated successfully.', 'success');
    } else {
      await api.createProduct(payload);
      onNotify('Product added to catalog.', 'success');
    }
    setModalOpen(false);
    await onRefresh();
  }

  async function handleDelete(product) {
    if (!window.confirm(`Remove "${product.name}" from the catalog?`)) return;
    try {
      await api.deleteProduct(product.id);
      onNotify('Product removed.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>Product Catalog</h1>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            {products.length} active products
          </span>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={17} />
          Add Product
        </button>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="search-row" style={{ flexWrap: 'wrap' }}>
          <div className="search-box" style={{ minWidth: 240 }}>
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Filter by product name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="text-input"
            style={{ width: 180 }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {['All', ...categories].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Product Name</th>
                <th>Category</th>
                <th>Unit Price</th>
                <th>Stock</th>
                <th style={{ width: 110 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
                    No products match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="sku-tag">{p.sku}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>{p.category}</td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(p.price)}</td>
                    <td>
                      <span
                        className={`stock-badge ${
                          p.stock === 0
                            ? 'stock-out'
                            : p.stock <= 10
                            ? 'stock-low'
                            : 'stock-ok'
                        }`}
                      >
                        {p.stock} in stock
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="icon-btn"
                          title="Edit"
                          onClick={() => openEdit(p)}
                          style={{ color: 'var(--primary)' }}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Delete"
                          onClick={() => handleDelete(p)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <ProductModal
          product={editingProduct}
          categories={categories}
          onSave={handleSave}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
