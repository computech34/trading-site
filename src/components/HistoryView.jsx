import { useState, useEffect, useCallback } from 'react';
import { Search, Receipt } from 'lucide-react';
import { api, formatCurrency } from '../api';

export default function HistoryView({ onViewReceipt, onNotify }) {
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({
    today_sales: 0,
    today_bills: 0,
    total_sales: 0,
    total_bills: 0,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadBills = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const data = await api.getBills(q);
      setBills(data.bills);
      setSummary(data.summary);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadBills(search);
  }, [loadBills, search]);

  async function handleOpenReceipt(billId) {
    try {
      const fullBill = await api.getBill(billId);
      onViewReceipt(fullBill);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="view-header">
        <h1>Sales &amp; Bills History</h1>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Today&apos;s Sales</div>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatCurrency(summary.today_sales)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Today&apos;s Bills</div>
          <div className="kpi-value">{summary.today_bills}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Revenue</div>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>
            {formatCurrency(summary.total_sales)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Bills</div>
          <div className="kpi-value">{summary.total_bills}</div>
        </div>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <div className="search-row">
          <div className="search-box">
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Search by bill # (e.g. INV-0001) or customer name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Date &amp; Time</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Payment</th>
                <th>Total</th>
                <th style={{ width: 120 }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    Loading bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No bills recorded yet. Complete a sale in the POS tab.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => (
                  <tr key={bill.id}>
                    <td>
                      <span className="sku-tag">{bill.bill_number}</span>
                    </td>
                    <td>{new Date(bill.created_at + 'Z').toLocaleString()}</td>
                    <td style={{ fontWeight: 500 }}>{bill.customer_name}</td>
                    <td>{bill.item_count}</td>
                    <td>{bill.payment_method}</td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(bill.total)}</td>
                    <td>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                        onClick={() => handleOpenReceipt(bill.id)}
                      >
                        <Receipt size={14} />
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
