import { useState, useMemo } from 'react';
import { Search, Receipt } from 'lucide-react';
import { formatCurrency } from '../api';

export default function TransactionsView({ transactions, onViewReceipt }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const cMatch = categoryFilter === 'All' || t.category === categoryFilter.toLowerCase();
      const qMatch =
        !q ||
        t.receipt_number.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        (t.reference_code || '').toLowerCase().includes(q) ||
        (t.mpesa_code || '').toLowerCase().includes(q);
      return cMatch && qMatch;
    });
  }, [transactions, categoryFilter, search]);

  return (
    <div>
      <div className="view-header">
        <h1>Payments &amp; Receipts History</h1>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="search-row" style={{ flexWrap: 'wrap' }}>
          <div className="search-box" style={{ minWidth: 240 }}>
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Search receipt #, customer, voucher/PPPoE user, or M-Pesa ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="category-pills" style={{ marginBottom: 0 }}>
            {['All', 'Hotspot', 'PPPoE'].map((c) => (
              <button
                key={c}
                className={`pill ${categoryFilter === c ? 'active' : ''}`}
                onClick={() => setCategoryFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Date</th>
                <th>Service</th>
                <th>Customer</th>
                <th>Plan / Reference</th>
                <th>Payment</th>
                <th>Total</th>
                <th style={{ width: 100 }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <span className="sku-tag">{t.receipt_number}</span>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>
                      {new Date(t.created_at + 'Z').toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`stock-badge ${
                          t.category === 'hotspot' ? 'stock-low' : 'stock-ok'
                        }`}
                      >
                        {t.category.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{t.customer_name}</div>
                      {t.customer_phone && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {t.customer_phone}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.plan_name}</div>
                      {t.reference_code && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {t.reference_code}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{t.payment_method}</div>
                      {t.mpesa_code && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--success)' }}>
                          {t.mpesa_code}
                        </div>
                      )}
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(t.total)}</td>
                    <td>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                        onClick={() => onViewReceipt(t)}
                      >
                        <Receipt size={13} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
