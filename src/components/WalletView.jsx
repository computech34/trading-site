import { useState, useEffect, useRef } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Smartphone, Loader2 } from 'lucide-react';
import { api, formatKsh } from '../api';

export default function WalletView({ account, transactions, onRefresh, onNotify }) {
  const [mode, setMode] = useState('DEPOSIT'); // 'DEPOSIT' | 'WITHDRAW'
  const [amount, setAmount] = useState('1000');
  const [method, setMethod] = useState('PayHero M-Pesa');
  const [phone, setPhone] = useState(account?.phone || '0712345678');
  const [mpesaCode, setMpesaCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stkPending, setStkPending] = useState(null); // { reference, tx_ref, amount, phone }
  const pollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  function startStatusPolling(reference, txRef) {
    if (pollRef.current) clearInterval(pollRef.current);
    let attempts = 0;

    pollRef.current = setInterval(async () => {
      attempts += 1;
      try {
        const res = await api.checkPayheroStatus(reference, txRef);
        if (res.status === 'SUCCESS') {
          clearInterval(pollRef.current);
          setStkPending(null);
          onNotify('M-Pesa payment confirmed and credited!', 'success');
          await onRefresh();
        } else if (res.status === 'FAILED' || attempts >= 20) {
          clearInterval(pollRef.current);
          setStkPending(null);
          onNotify(
            res.status === 'FAILED'
              ? 'M-Pesa payment was cancelled or failed.'
              : 'STK Push timed out. Check ledger for status.',
            'error'
          );
          await onRefresh();
        }
      } catch {
        // continue polling until timeout
      }
    }, 3000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'DEPOSIT' && method === 'PayHero M-Pesa') {
        const res = await api.initiatePayheroStk({
          amount: Number(amount),
          phone,
        });
        setStkPending({
          reference: res.reference,
          tx_ref: res.tx_ref,
          amount: Number(amount),
          phone,
        });
        onNotify(`STK Push sent to ${phone}. Enter your M-Pesa PIN.`, 'success');
        startStatusPolling(res.reference, res.tx_ref);
        await onRefresh();
      } else if (mode === 'DEPOSIT') {
        const res = await api.deposit({
          amount: Number(amount),
          method,
          phone,
          mpesa_code: mpesaCode,
        });
        onNotify(`Deposited ${formatKsh(res.transaction.amount)} via ${method}`, 'success');
        setMpesaCode('');
        await onRefresh();
      } else {
        const res = await api.withdraw({
          amount: Number(amount),
          method,
          phone,
        });
        onNotify(`Withdrew ${formatKsh(Math.abs(res.transaction.amount))} to ${phone}`, 'success');
        await onRefresh();
      }
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Available Wallet Balance</div>
          <div className="kpi-value up">{formatKsh(account?.balance)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Margin in Open Trades</div>
          <div className="kpi-value" style={{ color: 'var(--gold)' }}>
            {formatKsh(account?.locked_margin)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Realized Profit</div>
          <div className={`kpi-value ${(account?.total_profit || 0) >= 0 ? 'up' : 'down'}`}>
            {(account?.total_profit || 0) >= 0 ? '+' : ''}
            {formatKsh(account?.total_profit)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Referral Earnings</div>
          <div className="kpi-value" style={{ color: '#60a5fa' }}>
            {formatKsh(account?.referral_earnings)}
          </div>
        </div>
      </div>

      <div className="wallet-grid">
        {/* Left: PayHero M-Pesa Deposit / Withdraw Form */}
        <section className="panel" style={{ padding: 18 }}>
          <div className="dir-switch">
            <button
              type="button"
              className={`dir-btn buy ${mode === 'DEPOSIT' ? 'active' : ''}`}
              onClick={() => {
                setMode('DEPOSIT');
                setMethod('PayHero M-Pesa');
                setAmount('1000');
              }}
            >
              <ArrowDownCircle size={16} />
              Deposit
            </button>
            <button
              type="button"
              className={`dir-btn sell ${mode === 'WITHDRAW' ? 'active' : ''}`}
              onClick={() => {
                setMode('WITHDRAW');
                setMethod('M-Pesa');
                setAmount('500');
              }}
            >
              <ArrowUpCircle size={16} />
              Withdraw
            </button>
          </div>

          {stkPending && (
            <div
              style={{
                background: 'var(--gold-bg)',
                border: '1px solid var(--gold)',
                borderRadius: 8,
                padding: '10px 12px',
                marginBottom: 12,
                fontSize: '0.82rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--gold)' }}>
                <Loader2 size={15} />
                Waiting for M-Pesa PIN on {stkPending.phone}
              </div>
              <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                Amount: {formatKsh(stkPending.amount)} • Ref: <code>{stkPending.reference}</code>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="field-label">Payment Channel</label>
              <select
                className="dark-input"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {mode === 'DEPOSIT' && (
                  <option value="PayHero M-Pesa">PayHero M-Pesa (Real STK Push)</option>
                )}
                <option value="M-Pesa">M-Pesa Manual / Till</option>
                <option value="Card">Visa / Mastercard</option>
                <option value="Bank">Bank Transfer (PesaLink)</option>
              </select>
            </div>

            <div>
              <label className="field-label">
                <Smartphone size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                M-Pesa / Phone Number
              </label>
              <input
                className="dark-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07XX XXX XXX"
                required
              />
            </div>

            <div>
              <label className="field-label">
                Amount (KSh) — Min {mode === 'DEPOSIT' ? 'KSh 100' : 'KSh 500'}
              </label>
              {mode === 'WITHDRAW' && (
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Withdrawals apply to your Real Account balance only. Demo funds cannot be withdrawn.
                </div>
              )}
              <input
                className="dark-input mono"
                type="number"
                min={mode === 'DEPOSIT' ? 100 : 500}
                step="50"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <div className="preset-chips">
                {[500, 1000, 2500, 5000, 10000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    className="chip-btn"
                    onClick={() => setAmount(String(v))}
                  >
                    {v.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'DEPOSIT' && method === 'M-Pesa' && (
              <div>
                <label className="field-label">M-Pesa Ref Code (Optional)</label>
                <input
                  className="dark-input mono"
                  placeholder="e.g. UBK7X92M1P"
                  value={mpesaCode}
                  onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                />
              </div>
            )}

            <button
              type="submit"
              className={`btn ${mode === 'DEPOSIT' ? 'btn-buy' : 'btn-primary'}`}
              disabled={submitting || Boolean(stkPending)}
              style={{ marginTop: 4 }}
            >
              {submitting
                ? 'Sending STK Push...'
                : mode === 'DEPOSIT' && method === 'PayHero M-Pesa'
                ? `Send M-Pesa STK (${formatKsh(Number(amount) || 0)})`
                : mode === 'DEPOSIT'
                ? `Deposit ${formatKsh(Number(amount) || 0)}`
                : `Withdraw ${formatKsh(Number(amount) || 0)}`}
            </button>
          </form>
        </section>

        {/* Right: Wallet Transaction Ledger */}
        <section className="panel" style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0, marginBottom: 14 }}>Wallet Ledger</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Method / Ref</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="mono">{tx.tx_ref}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {new Date(tx.created_at + 'Z').toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          tx.type === 'DEPOSIT'
                            ? 'badge-buy'
                            : tx.type === 'WITHDRAWAL'
                            ? 'badge-sell'
                            : tx.type === 'REFERRAL'
                            ? 'badge-gold'
                            : 'badge-blue'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td>
                      <div>{tx.method}</div>
                      {tx.mpesa_code && (
                        <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--buy)' }}>
                          {tx.mpesa_code}
                        </div>
                      )}
                    </td>
                    <td className={`mono ${tx.amount >= 0 ? 'up' : 'down'}`} style={{ fontWeight: 700 }}>
                      {tx.amount >= 0 ? '+' : ''}
                      {formatKsh(tx.amount)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          tx.status === 'COMPLETED'
                            ? 'badge-buy'
                            : tx.status === 'PENDING'
                            ? 'badge-gold'
                            : 'badge-sell'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
