import { Activity, Clock, X } from 'lucide-react';
import { formatKsh, formatPrice } from '../api';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function ActiveTradeCard({
  trade,
  livePrice,
  expiresAt,
  nowMs,
  onDismiss,
}) {
  if (!trade || !expiresAt) return null;

  const remainingMs = Math.max(0, expiresAt - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct = Math.min(100, Math.max(0, (remainingMs / 10000) * 100));

  const currentPrice = livePrice ?? trade.entry_price;
  const isWin =
    (trade.direction === 'BUY' && currentPrice > trade.entry_price) ||
    (trade.direction === 'SELL' && currentPrice < trade.entry_price);
  const isTie = currentPrice === trade.entry_price;
  const livePnl = isTie ? 0 : isWin ? round2(trade.stake * 0.6) : -trade.stake;
  const isWinning = livePnl >= 0;

  return (
    <div className="active-trade-overlay">
      <div className={`active-trade-card ${isWinning ? 'winning' : 'losing'}`}>
        <div className="active-trade-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pulse-dot" />
            <Activity size={15} color="var(--green)" />
            <strong style={{ fontSize: '0.82rem', letterSpacing: '0.03em' }}>
              TRADE PROCESSING
            </strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="countdown-pill mono">
              <Clock size={12} />
              {secondsLeft}s
            </span>
            <button className="icon-close-sm" onClick={onDismiss} aria-label="Hide">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="active-trade-main">
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{trade.symbol}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
              <span className={`badge ${trade.direction === 'BUY' ? 'badge-buy' : 'badge-sell'}`}>
                {trade.direction} {trade.leverage}x
              </span>
              <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {formatKsh(trade.stake)}
              </span>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Live P&amp;L
            </div>
            <div
              className={`mono ${isWinning ? 'up' : 'down'}`}
              style={{ fontSize: '1.25rem', fontWeight: 800 }}
            >
              {livePnl >= 0 ? '+' : ''}
              {formatKsh(livePnl)}
            </div>
          </div>
        </div>

        <div className="active-trade-prices mono">
          <span>Entry: {formatPrice(trade.entry_price, trade.symbol)}</span>
          <span>Live: {formatPrice(currentPrice, trade.symbol)}</span>
        </div>

        <div className="countdown-track">
          <div
            className="countdown-fill"
            style={{
              width: `${progressPct}%`,
              background: isWinning ? 'var(--green)' : 'var(--red)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
