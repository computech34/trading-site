import { useState } from 'react';
import { Plus, Trash2, Copy, X, Router } from 'lucide-react';
import { api } from '../api';

export default function RoutersView({ routers, onRefresh, onNotify }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    host: '',
    router_type: 'MikroTik RouterOS',
    location: '',
    nas_secret: 'quicknet-secret',
  });
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createRouter(form);
      onNotify('Router / NAS added.', 'success');
      setModalOpen(false);
      setForm({
        name: '',
        host: '',
        router_type: 'MikroTik RouterOS',
        location: '',
        nas_secret: 'quicknet-secret',
      });
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(router) {
    const next = router.status === 'online' ? 'offline' : 'online';
    try {
      await api.updateRouter(router.id, { status: next });
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDelete(router) {
    if (!window.confirm(`Remove router "${router.name}"?`)) return;
    try {
      await api.deleteRouter(router.id);
      onNotify('Router removed.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  function copyRadiusSnippet(router) {
    const script = `/radius add service=hotspot,ppp address=YOUR_SERVER_IP secret="${router.nas_secret}"\n/ip hotspot profile set [find] use-radius=yes\n/ppp aaa set use-radius=yes accounting=yes`;
    navigator.clipboard.writeText(script);
    onNotify(`Copied MikroTik RADIUS script for ${router.name}`, 'success');
  }

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>NAS &amp; MikroTik Routers</h1>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Manage Hotspot &amp; PPPoE gateway routers
          </span>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={17} />
          Add Router / NAS
        </button>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Router Name</th>
                <th>IP / Host</th>
                <th>Type</th>
                <th>Location</th>
                <th>Active PPPoE</th>
                <th>Status</th>
                <th style={{ width: 170 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {routers.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>
                    <Router size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    {r.name}
                  </td>
                  <td>
                    <span className="sku-tag">{r.host}</span>
                  </td>
                  <td>{r.router_type}</td>
                  <td>{r.location}</td>
                  <td>{r.active_subscribers ?? 0}</td>
                  <td>
                    <button
                      className={`stock-badge ${r.status === 'online' ? 'stock-ok' : 'stock-out'}`}
                      style={{ border: 'none', cursor: 'pointer' }}
                      onClick={() => handleToggleStatus(r)}
                      title="Click to toggle status"
                    >
                      {r.status}
                    </button>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                        onClick={() => copyRadiusSnippet(r)}
                      >
                        <Copy size={13} />
                        RADIUS Script
                      </button>
                      <button className="icon-btn" onClick={() => handleDelete(r)} title="Delete">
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
              <h3>Add NAS / MikroTik Router</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div>
                  <label className="field-label">Router Name</label>
                  <input
                    className="text-input"
                    placeholder="e.g. Estate Tower MikroTik"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">IP Address / Host</label>
                    <input
                      className="text-input"
                      placeholder="192.168.88.1"
                      value={form.host}
                      onChange={(e) => setForm({ ...form, host: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">Router Type</label>
                    <select
                      className="text-input"
                      value={form.router_type}
                      onChange={(e) => setForm({ ...form, router_type: e.target.value })}
                    >
                      <option value="MikroTik RouterOS">MikroTik RouterOS</option>
                      <option value="Ubiquiti EdgeRouter">Ubiquiti EdgeRouter</option>
                      <option value="OpenWrt / CoovaChilli">OpenWrt / CoovaChilli</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Location</label>
                    <input
                      className="text-input"
                      placeholder="Main Site"
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">RADIUS Secret</label>
                    <input
                      className="text-input"
                      value={form.nas_secret}
                      onChange={(e) => setForm({ ...form, nas_secret: e.target.value })}
                      required
                    />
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
                  {saving ? 'Adding...' : 'Add Router'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
