import { useState, useMemo } from 'react';
import { Plus, Search, Pencil, Trash2, RefreshCw, PauseCircle, PlayCircle, X } from 'lucide-react';
import { api, formatCurrency } from '../api';

export default function SubscribersView({
  subscribers,
  plans,
  routers,
  onRefresh,
  onTransactionDone,
  onNotify,
}) {
  const pppoePlans = useMemo(() => plans.filter((p) => p.type === 'pppoe'), [plans]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    pppoe_username: '',
    pppoe_password: '',
    plan_id: '',
    router_id: '',
    ip_address: '',
    mac_address: '',
  });
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      const sMatch = statusFilter === 'All' || s.status === statusFilter.toLowerCase();
      const qMatch =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.pppoe_username.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q);
      return sMatch && qMatch;
    });
  }, [subscribers, statusFilter, search]);

  function openCreate() {
    setEditing(null);
    setForm({
      full_name: '',
      phone: '',
      email: '',
      pppoe_username: '',
      pppoe_password: Math.random().toString(36).slice(2, 10),
      plan_id: pppoePlans[0]?.id || '',
      router_id: routers[0]?.id || '',
      ip_address: '',
      mac_address: '',
    });
    setModalOpen(true);
  }

  function openEdit(sub) {
    setEditing(sub);
    setForm({
      full_name: sub.full_name,
      phone: sub.phone,
      email: sub.email || '',
      pppoe_username: sub.pppoe_username,
      pppoe_password: sub.pppoe_password,
      plan_id: sub.plan_id,
      router_id: sub.router_id || '',
      ip_address: sub.ip_address || '',
      mac_address: sub.mac_address || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.updateSubscriber(editing.id, form);
        onNotify('PPPoE subscriber updated.', 'success');
      } else {
        await api.createSubscriber(form);
        onNotify('PPPoE subscriber created.', 'success');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleRenew(sub) {
    try {
      const res = await api.renewSubscriber(sub.id, { cycles: 1, paymentMethod: 'M-Pesa' });
      onTransactionDone(res.transaction);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleToggleStatus(sub) {
    const nextStatus = sub.status === 'suspended' ? 'active' : 'suspended';
    try {
      await api.updateSubscriber(sub.id, { status: nextStatus });
      onNotify(`Subscriber ${nextStatus}.`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDelete(sub) {
    if (!window.confirm(`Remove PPPoE subscriber "${sub.full_name}" (${sub.pppoe_username})?`)) return;
    try {
      await api.deleteSubscriber(sub.id);
      onNotify('Subscriber removed.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>PPPoE Subscribers</h1>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            {subscribers.length} broadband accounts
          </span>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={17} />
          Add PPPoE Subscriber
        </button>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="search-row" style={{ flexWrap: 'wrap' }}>
          <div className="search-box" style={{ minWidth: 240 }}>
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Search name, PPPoE username, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="category-pills" style={{ marginBottom: 0 }}>
            {['All', 'Active', 'Suspended', 'Expired'].map((s) => (
              <button
                key={s}
                className={`pill ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Subscriber</th>
                <th>PPPoE Credentials</th>
                <th>Plan &amp; Speed</th>
                <th>Router / IP</th>
                <th>Expires</th>
                <th>Status</th>
                <th style={{ width: 210 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No PPPoE subscribers found.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.full_name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{s.phone}</div>
                    </td>
                    <td>
                      <span className="sku-tag">{s.pppoe_username}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        Pass: <code>{s.pppoe_password}</code>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.plan_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {s.speed_limit} • {formatCurrency(s.plan_price)}
                      </div>
                    </td>
                    <td>
                      <div>{s.router_name || 'Unassigned'}</div>
                      {s.ip_address && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          IP: {s.ip_address}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>
                      {new Date(s.expires_at).toLocaleDateString()}
                    </td>
                    <td>
                      <span
                        className={`stock-badge ${
                          s.status === 'active'
                            ? 'stock-ok'
                            : s.status === 'suspended'
                            ? 'stock-low'
                            : 'stock-out'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                          onClick={() => handleRenew(s)}
                          title="Quick Renew 1 Cycle"
                        >
                          <RefreshCw size={13} />
                          Renew
                        </button>
                        <button
                          className="icon-btn"
                          onClick={() => handleToggleStatus(s)}
                          title={s.status === 'suspended' ? 'Activate' : 'Suspend'}
                          style={{ color: 'var(--warning)' }}
                        >
                          {s.status === 'suspended' ? (
                            <PlayCircle size={16} />
                          ) : (
                            <PauseCircle size={16} />
                          )}
                        </button>
                        <button
                          className="icon-btn"
                          onClick={() => openEdit(s)}
                          title="Edit"
                          style={{ color: 'var(--primary)' }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button className="icon-btn" onClick={() => handleDelete(s)} title="Delete">
                          <Trash2 size={15} />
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
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Edit PPPoE Subscriber' : 'New PPPoE Subscriber'}</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Full Name</label>
                    <input
                      className="text-input"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">Phone Number</label>
                    <input
                      className="text-input"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">PPPoE Username</label>
                    <input
                      className="text-input"
                      value={form.pppoe_username}
                      onChange={(e) => setForm({ ...form, pppoe_username: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">PPPoE Password</label>
                    <input
                      className="text-input"
                      value={form.pppoe_password}
                      onChange={(e) => setForm({ ...form, pppoe_password: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">PPPoE Plan</label>
                    <select
                      className="text-input"
                      value={form.plan_id}
                      onChange={(e) => setForm({ ...form, plan_id: e.target.value })}
                      required
                    >
                      {pppoePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.price)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">NAS / Router</label>
                    <select
                      className="text-input"
                      value={form.router_id}
                      onChange={(e) => setForm({ ...form, router_id: e.target.value })}
                    >
                      <option value="">Unassigned</option>
                      {routers.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.host})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Static IP (Optional)</label>
                    <input
                      className="text-input"
                      placeholder="10.20.0.50"
                      value={form.ip_address}
                      onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">MAC Address (Optional)</label>
                    <input
                      className="text-input"
                      placeholder="AA:BB:CC:DD:EE:FF"
                      value={form.mac_address}
                      onChange={(e) => setForm({ ...form, mac_address: e.target.value })}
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
                  {saving ? 'Saving...' : editing ? 'Update Subscriber' : 'Create Subscriber'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
