import { useState, useMemo } from 'react';
import { Wifi, Router, CheckCircle2, Search, Ticket, RefreshCw } from 'lucide-react';
import { api, formatCurrency } from '../api';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function QuickBillingView({
  plans,
  subscribers,
  summary,
  onTransactionDone,
  onNotify,
}) {
  const [mode, setMode] = useState('hotspot'); // 'hotspot' | 'pppoe'
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [selectedSubId, setSelectedSubId] = useState('');
  const [subSearch, setSubSearch] = useState('');
  const [cycles, setCycles] = useState(1);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('M-Pesa');
  const [mpesaCode, setMpesaCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [amountTendered, setAmountTendered] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hotspotPlans = useMemo(() => plans.filter((p) => p.type === 'hotspot'), [plans]);

  const activeHotspotPlan = useMemo(() => {
    return hotspotPlans.find((p) => String(p.id) === String(selectedPlanId)) || hotspotPlans[0] || null;
  }, [hotspotPlans, selectedPlanId]);

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subscribers.filter(
      (s) =>
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.pppoe_username.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [subscribers, subSearch]);

  const activeSub = useMemo(() => {
    return subscribers.find((s) => String(s.id) === String(selectedSubId)) || null;
  }, [subscribers, selectedSubId]);

  const subtotal = useMemo(() => {
    if (mode === 'hotspot') {
      return activeHotspotPlan ? round2(activeHotspotPlan.price) : 0;
    }
    return activeSub ? round2(activeSub.plan_price * cycles) : 0;
  }, [mode, activeHotspotPlan, activeSub, cycles]);

  const disc = Math.min(subtotal, Math.max(0, round2(Number(discountAmount) || 0)));
  const taxable = round2(subtotal - disc);
  const taxPct = Math.max(0, Number(taxRate) || 0);
  const taxAmt = round2(taxable * (taxPct / 100));
  const total = round2(taxable + taxAmt);

  const tenderedNum = amountTendered !== '' ? Number(amountTendered) : null;
  const changeDue =
    paymentMethod === 'Cash' && tenderedNum !== null && !Number.isNaN(tenderedNum)
      ? round2(tenderedNum - total)
      : 0;

  async function handleCheckout() {
    if (mode === 'hotspot' && !activeHotspotPlan) {
      onNotify('Select a Hotspot plan first.', 'error');
      return;
    }
    if (mode === 'pppoe' && !activeSub) {
      onNotify('Select a PPPoE subscriber to renew.', 'error');
      return;
    }
    if (paymentMethod === 'Cash' && tenderedNum !== null && tenderedNum < total) {
      onNotify('Cash tendered is less than total.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let result;
      if (mode === 'hotspot') {
        result = await api.sellVoucher({
          planId: activeHotspotPlan.id,
          customerName: customerName.trim() || 'Hotspot Guest',
          customerPhone: customerPhone.trim(),
          paymentMethod,
          mpesaCode: mpesaCode.trim(),
          discountAmount: disc,
          taxRate: taxPct,
          amountTendered: paymentMethod === 'Cash' && tenderedNum !== null ? tenderedNum : null,
        });
      } else {
        result = await api.renewSubscriber(activeSub.id, {
          cycles,
          paymentMethod,
          mpesaCode: mpesaCode.trim(),
          discountAmount: disc,
          taxRate: taxPct,
          amountTendered: paymentMethod === 'Cash' && tenderedNum !== null ? tenderedNum : null,
        });
      }
      setMpesaCode('');
      setDiscountAmount('');
      setAmountTendered('');
      setCustomerName('');
      setCustomerPhone('');
      onTransactionDone(result.transaction);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {/* Top KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Today&apos;s Revenue</div>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatCurrency(summary.today_sales)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active PPPoE Users</div>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>
            {summary.active_pppoe}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Hotspot Vouchers (Unused / Active)</div>
          <div className="kpi-value">
            {summary.unused_vouchers} <span style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>/ {summary.active_vouchers}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Collected</div>
          <div className="kpi-value">{formatCurrency(summary.total_sales)}</div>
        </div>
      </div>

      <div className="pos-layout">
        {/* Left: Plan or Subscriber Selector */}
        <section className="panel pos-catalog-panel">
          <div className="mode-switch">
            <button
              className={`mode-btn ${mode === 'hotspot' ? 'active' : ''}`}
              onClick={() => setMode('hotspot')}
            >
              <Wifi size={17} />
              Issue WiFi Hotspot Voucher
            </button>
            <button
              className={`mode-btn ${mode === 'pppoe' ? 'active' : ''}`}
              onClick={() => setMode('pppoe')}
            >
              <Router size={17} />
              Renew PPPoE Subscriber
            </button>
          </div>

          {mode === 'hotspot' ? (
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 0 }}>
                Select a Hotspot package to instantly generate, activate, and print a WiFi voucher.
              </p>
              <div className="product-grid">
                {hotspotPlans.map((plan) => {
                  const isSelected = activeHotspotPlan?.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      className={`product-card ${isSelected ? 'in-cart' : ''}`}
                      onClick={() => setSelectedPlanId(plan.id)}
                    >
                      <div className="product-card-top">
                        <span className="sku-tag">{plan.speed_limit}</span>
                        <span className="stock-badge stock-ok">
                          {plan.duration_value} {plan.duration_unit}
                        </span>
                      </div>
                      <div className="product-name">{plan.name}</div>
                      <div className="product-card-bottom">
                        <span className="product-price">{formatCurrency(plan.price)}</span>
                        <Ticket size={16} color="var(--primary)" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="search-row">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    className="search-input"
                    placeholder="Search PPPoE subscriber by name, username, or phone..."
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="product-grid">
                {filteredSubs.map((sub) => {
                  const isSelected = activeSub?.id === sub.id;
                  const statusClass =
                    sub.status === 'active'
                      ? 'stock-ok'
                      : sub.status === 'suspended'
                      ? 'stock-low'
                      : 'stock-out';
                  return (
                    <button
                      key={sub.id}
                      className={`product-card ${isSelected ? 'in-cart' : ''}`}
                      onClick={() => setSelectedSubId(sub.id)}
                    >
                      <div className="product-card-top">
                        <span className="sku-tag">{sub.pppoe_username}</span>
                        <span className={`stock-badge ${statusClass}`}>{sub.status}</span>
                      </div>
                      <div>
                        <div className="product-name">{sub.full_name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {sub.plan_name} • {sub.speed_limit}
                        </div>
                      </div>
                      <div className="product-card-bottom">
                        <span className="product-price">{formatCurrency(sub.plan_price)}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Exp: {new Date(sub.expires_at).toLocaleDateString()}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right: Payment & Checkout Panel */}
        <aside className="panel cart-panel">
          <div className="cart-header">
            <h2>
              {mode === 'hotspot' ? <Ticket size={18} /> : <RefreshCw size={18} />}
              {mode === 'hotspot' ? 'Hotspot Checkout' : 'PPPoE Renewal'}
            </h2>
          </div>

          <div className="modal-body" style={{ gap: 12 }}>
            {mode === 'hotspot' ? (
              <>
                <div>
                  <label className="field-label">Selected Plan</label>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                    {activeHotspotPlan
                      ? `${activeHotspotPlan.name} (${activeHotspotPlan.speed_limit})`
                      : 'None'}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">Customer Name</label>
                    <input
                      className="text-input"
                      placeholder="Hotspot Guest"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">Phone (Optional)</label>
                    <input
                      className="text-input"
                      placeholder="07XX XXX XXX"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="field-label">Subscriber</label>
                  {activeSub ? (
                    <div style={{ fontWeight: 600 }}>
                      {activeSub.full_name} ({activeSub.pppoe_username})
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                        Plan: {activeSub.plan_name} • Current Expiry:{' '}
                        {new Date(activeSub.expires_at).toLocaleDateString()}
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                      Select a subscriber on the left.
                    </div>
                  )}
                </div>
                <div>
                  <label className="field-label">Renewal Cycles ({activeSub?.duration_unit || 'months'})</label>
                  <select
                    className="text-input"
                    value={cycles}
                    onChange={(e) => setCycles(Number(e.target.value))}
                  >
                    {[1, 2, 3, 6, 12].map((c) => (
                      <option key={c} value={c}>
                        {c} {c === 1 ? 'Cycle' : 'Cycles'}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="adjustments-grid" style={{ marginBottom: 0 }}>
              <div>
                <label className="field-label">Discount (KSh)</label>
                <input
                  className="text-input"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Tax (%)</label>
                <input
                  className="text-input"
                  type="number"
                  min="0"
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>
            </div>

            <div className="totals-list" style={{ marginBottom: 0 }}>
              <div className="total-row">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {disc > 0 && (
                <div className="total-row" style={{ color: 'var(--success)' }}>
                  <span>Discount</span>
                  <span>-{formatCurrency(disc)}</span>
                </div>
              )}
              {taxAmt > 0 && (
                <div className="total-row">
                  <span>Tax ({taxPct}%)</span>
                  <span>{formatCurrency(taxAmt)}</span>
                </div>
              )}
              <div className="total-row grand">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            <div>
              <label className="field-label">Payment Method</label>
              <div className="payment-methods" style={{ marginBottom: 6 }}>
                {['M-Pesa', 'Cash', 'Card'].map((method) => (
                  <button
                    key={method}
                    type="button"
                    className={`pay-btn ${paymentMethod === method ? 'active' : ''}`}
                    onClick={() => setPaymentMethod(method)}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'M-Pesa' && (
              <div>
                <label className="field-label">M-Pesa Transaction Code (Optional)</label>
                <input
                  className="text-input"
                  placeholder="e.g. UBK7X92M1P"
                  value={mpesaCode}
                  onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                />
              </div>
            )}

            {paymentMethod === 'Cash' && total > 0 && (
              <div className="tender-row" style={{ marginBottom: 0 }}>
                <span>Cash Tendered</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="number"
                    min="0"
                    placeholder={total.toFixed(2)}
                    value={amountTendered}
                    onChange={(e) => setAmountTendered(e.target.value)}
                  />
                  {tenderedNum !== null && tenderedNum >= total && (
                    <strong style={{ color: 'var(--success)' }}>
                      Change: {formatCurrency(changeDue)}
                    </strong>
                  )}
                </div>
              </div>
            )}

            <button
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={submitting || total <= 0}
              onClick={handleCheckout}
            >
              <CheckCircle2 size={18} />
              {submitting
                ? 'Processing...'
                : mode === 'hotspot'
                ? `Issue Voucher (${formatCurrency(total)})`
                : `Renew & Pay (${formatCurrency(total)})`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
