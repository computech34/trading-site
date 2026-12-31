import { Trophy, TrendingDown, X } from 'lucide-react';
import { formatKsh, formatPrice } from '../api';

export default function TradeResultModal({ result, onClose }) {
  if (!result) return null;

  const isWin = result.pnl > 0;
  const payout = Math.max(0, result.stake + result.pnl);

  return (
    <div className="result-modal-backdrop" onClick={onClose}>
      <div
        className={`result-modal-card ${isWin ? 'win' : 'lose'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="result-close-btn"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className={`result-icon-ring ${isWin ? 'win' : 'lose'}`}>
          {isWin ? <Trophy size={32} /> : <TrendingDown size={32} />}
        </div>

        <h2 style={{ margin: '12px 0 4px', fontSize: '1.35rem' }}>
          {isWin ? 'YOU WON!' : 'TRADE CLOSED — LOSS'}
        </h2>
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: 14 }}>
          {result.symbol} • {result.direction} {result.leverage}x • 10s Expiry
        </div>

        <div
          className={`mono ${isWin ? 'up' : 'down'}`}
          style={{ fontSize: '1.85rem', fontWeight: 800, marginBottom: 16 }}
        >
          {result.pnl >= 0 ? '+' : ''}
          {formatKsh(result.pnl)}
        </div>

        <div className="result-details">
          <div className="result-row">
            <span>Stake</span>
            <span className="mono">{formatKsh(result.stake)}</span>
          </div>
          <div className="result-row">
            <span>Payout</span>
            <span className="mono" style={{ fontWeight: 700 }}>{formatKsh(payout)}</span>
          </div>
          <div className="result-row">
            <span>Entry Price</span>
            <span className="mono">{formatPrice(result.entry_price, result.symbol)}</span>
          </div>
          <div className="result-row">
            <span>Exit Price</span>
            <span className="mono">{formatPrice(result.exit_price, result.symbol)}</span>
          </div>
          {result.newBalance !== undefined && (
            <div className="result-row" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
              <span>New Balance</span>
              <span className="mono up" style={{ fontWeight: 700 }}>
                {formatKsh(result.newBalance)}
              </span>
            </div>
          )}
        </div>

        <button
          className={`btn ${isWin ? 'btn-buy' : 'btn-primary'}`}
          style={{ width: '100%', marginTop: 16, padding: '12px' }}
          onClick={onClose}
        >
          Continue Trading
        </button>
      </div>
    </div>
  );
}
