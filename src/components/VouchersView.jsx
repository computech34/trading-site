import { useState, useMemo } from 'react';
import { Ticket, Plus, Search, Printer, Trash2, CheckCircle } from 'lucide-react';
import { api, formatCurrency } from '../api';

export default function VouchersView({
  vouchers,
  plans,
  onRefresh,
  onTransactionDone,
  onNotify,
}) {
  const hotspotPlans = useMemo(() => plans.filter((p) => p.type === 'hotspot'), [plans]);
  const [planId, setPlanId] = useState(hotspotPlans[0]?.id || '');
  const [batchCount, setBatchCount] = useState(10);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [generating, setGenerating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter((v) => {
      const sMatch = statusFilter === 'All' || v.status === statusFilter.toLowerCase();
      const qMatch =
        !q ||
        v.code.toLowerCase().includes(q) ||
        v.plan_name.toLowerCase().includes(q) ||
        (v.customer_phone || '').toLowerCase().includes(q);
      return sMatch && qMatch;
    });
  }, [vouchers, statusFilter, search]);

  const unusedVouchers = useMemo(
    () => filtered.filter((v) => v.status === 'unused'),
    [filtered]
  );

  async function handleGenerate(e) {
    e.preventDefault();
    const targetPlanId = planId || hotspotPlans[0]?.id;
    if (!targetPlanId) {
      onNotify('Create a Hotspot plan first.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const created = await api.generateVouchers({
        planId: Number(targetPlanId),
        count: Number(batchCount),
      });
      onNotify(`Generated ${created.length} Hotspot vouchers.`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSellUnused(voucher) {
    try {
      const res = await api.sellVoucher({
        voucherId: voucher.id,
        paymentMethod: 'M-Pesa',
      });
      onTransactionDone(res.transaction);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDelete(voucher) {
    if (!window.confirm(`Delete voucher ${voucher.code}?`)) return;
    try {
      await api.deleteVoucher(voucher.id);
      onNotify('Voucher deleted.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>Hotspot Vouchers</h1>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Generate, sell, and print WiFi access codes
          </span>
        </div>
        {unusedVouchers.length > 0 && (
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            Print Unused Cards ({unusedVouchers.length})
          </button>
        )}
      </div>

      {/* Batch Generator */}
      <form className="panel" style={{ padding: 16, marginBottom: 18 }} onSubmit={handleGenerate}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-end',
          }}
        >
          <div style={{ flex: '1 1 240px' }}>
            <label className="field-label">Hotspot Package</label>
            <select
              className="text-input"
              value={planId || hotspotPlans[0]?.id || ''}
              onChange={(e) => setPlanId(e.target.value)}
            >
              {hotspotPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.price)} ({p.duration_value} {p.duration_unit})
                </option>
              ))}
            </select>
          </div>
          <div style={{ width: 130 }}>
            <label className="field-label">Quantity</label>
            <input
              className="text-input"
              type="number"
              min="1"
              max="100"
              value={batchCount}
              onChange={(e) => setBatchCount(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={generating}>
            <Plus size={16} />
            {generating ? 'Generating...' : 'Generate Batch'}
          </button>
        </div>
      </form>

      {/* Vouchers Table */}
      <div className="panel" style={{ padding: 18 }}>
        <div className="search-row" style={{ flexWrap: 'wrap' }}>
          <div className="search-box" style={{ minWidth: 240 }}>
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Search voucher code, plan, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="category-pills" style={{ marginBottom: 0 }}>
            {['All', 'Unused', 'Active', 'Expired'].map((s) => (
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
                <th>Voucher Code</th>
                <th>Plan</th>
                <th>Speed</th>
                <th>Duration</th>
                <th>Price</th>
                <th>Status</th>
                <th>Expires</th>
                <th style={{ width: 140 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No vouchers found.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <span className="sku-tag" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                        <Ticket size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                        {v.code}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{v.plan_name}</td>
                    <td>{v.speed_limit}</td>
                    <td>
                      {v.duration_value} {v.duration_unit}
                    </td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(v.price)}</td>
                    <td>
                      <span
                        className={`stock-badge ${
                          v.status === 'unused'
                            ? 'stock-ok'
                            : v.status === 'active'
                            ? 'stock-low'
                            : 'stock-out'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {v.expires_at ? new Date(v.expires_at).toLocaleString() : 'Not activated'}
                    </td>
                    <td>
                      <div className="table-actions">
                        {v.status === 'unused' && (
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                            onClick={() => handleSellUnused(v)}
                            title="Activate & Sell"
                          >
                            <CheckCircle size={13} />
                            Sell
                          </button>
                        )}
                        <button
                          className="icon-btn"
                          onClick={() => handleDelete(v)}
                          title="Delete"
                        >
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

      {/* Hidden Printable Voucher Cards Grid (visible only when printing from this view) */}
      <div className="printable-vouchers-sheet">
        <div className="voucher-print-grid">
          {unusedVouchers.map((v) => (
            <div key={v.id} className="voucher-slip">
              <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>QUICKNET WIFI HOTSPOT</div>
              <div style={{ fontSize: '0.72rem', color: '#475569' }}>
                {v.plan_name} • {v.speed_limit}
              </div>
              <div className="voucher-slip-code">{v.code}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                <span>
                  {v.duration_value} {v.duration_unit}
                </span>
                <strong>{formatCurrency(v.price)}</strong>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
