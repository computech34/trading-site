import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { api, formatCurrency } from '../api';

export default function PlansView({ plans, onRefresh, onNotify }) {
  const [typeFilter, setTypeFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    type: 'hotspot',
    price: '',
    speed_limit: '10M/10M',
    duration_value: '1',
    duration_unit: 'hours',
    data_limit_mb: '',
  });
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (typeFilter === 'All') return plans;
    return plans.filter((p) => p.type === typeFilter.toLowerCase());
  }, [plans, typeFilter]);

  function openCreate() {
    setEditing(null);
    setForm({
      name: '',
      type: 'hotspot',
      price: '',
      speed_limit: '10M/10M',
      duration_value: '1',
      duration_unit: 'hours',
      data_limit_mb: '',
    });
    setModalOpen(true);
  }

  function openEdit(plan) {
    setEditing(plan);
    setForm({
      name: plan.name,
      type: plan.type,
      price: String(plan.price),
      speed_limit: plan.speed_limit,
      duration_value: String(plan.duration_value),
      duration_unit: plan.duration_unit,
      data_limit_mb: plan.data_limit_mb ? String(plan.data_limit_mb) : '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        duration_value: Number(form.duration_value),
        data_limit_mb: form.data_limit_mb ? Number(form.data_limit_mb) : null,
      };
      if (editing) {
        await api.updatePlan(editing.id, payload);
        onNotify('Internet plan updated.', 'success');
      } else {
        await api.createPlan(payload);
        onNotify('Internet plan created.', 'success');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(plan) {
    if (!window.confirm(`Remove plan "${plan.name}"?`)) return;
    try {
      await api.deletePlan(plan.id);
      onNotify('Plan removed.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>Internet Plans &amp; Packages</h1>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Hotspot time/data packages and PPPoE broadband profiles
          </span>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={17} />
          Add Plan
        </button>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="category-pills">
          {['All', 'Hotspot', 'PPPoE'].map((t) => (
            <button
              key={t}
              className={`pill ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plan Name</th>
                <th>Type</th>
                <th>Speed Limit (Rx/Tx)</th>
                <th>Duration</th>
                <th>Data Cap</th>
                <th>Price (KSh)</th>
                <th style={{ width: 110 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td>
                    <span className={`stock-badge ${p.type === 'hotspot' ? 'stock-low' : 'stock-ok'}`}>
                      {p.type.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <span className="sku-tag">{p.speed_limit}</span>
                  </td>
                  <td>
                    {p.duration_value} {p.duration_unit}
                  </td>
                  <td>{p.data_limit_mb ? `${p.data_limit_mb} MB` : 'Unlimited'}</td>
                  <td style={{ fontWeight: 700 }}>{formatCurrency(p.price)}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="icon-btn"
                        onClick={() => openEdit(p)}
                        style={{ color: 'var(--primary)' }}
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      <button className="icon-btn" onClick={() => handleDelete(p)} title="Delete">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Internet Plan' : 'New Internet Plan'}</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div>
                  <label className="field-label">Plan Name</label>
                  <input
                    className="text-input"
                    placeholder="e.g. 24 Hours Unlimited"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Service Type</label>
                    <select
                      className="text-input"
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                    >
                      <option value="hotspot">Hotspot</option>
                      <option value="pppoe">PPPoE</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Price (KSh)</label>
                    <input
                      className="text-input"
                      type="number"
                      min="0"
                      step="1"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Speed Limit (MikroTik)</label>
                    <input
                      className="text-input"
                      placeholder="10M/10M"
                      value={form.speed_limit}
                      onChange={(e) => setForm({ ...form, speed_limit: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">Data Cap (MB, optional)</label>
                    <input
                      className="text-input"
                      type="number"
                      min="1"
                      placeholder="Unlimited"
                      value={form.data_limit_mb}
                      onChange={(e) => setForm({ ...form, data_limit_mb: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Duration Value</label>
                    <input
                      className="text-input"
                      type="number"
                      min="1"
                      value={form.duration_value}
                      onChange={(e) => setForm({ ...form, duration_value: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">Duration Unit</label>
                    <select
                      className="text-input"
                      value={form.duration_unit}
                      onChange={(e) => setForm({ ...form, duration_unit: e.target.value })}
                    >
                      <option value="minutes">Minutes</option>
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                      <option value="months">Months</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Plan' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
