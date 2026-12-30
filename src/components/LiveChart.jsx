import { useState, useMemo } from 'react';
import { formatPrice } from '../api';

export default function LiveChart({ market, priceHistory }) {
  const [timeframe, setTimeframe] = useState('1m');

  const points = useMemo(() => {
    if (priceHistory && priceHistory.length >= 2) return priceHistory;
    const base = market?.price || 1;
    return Array.from({ length: 30 }, (_, i) => base * (1 + Math.sin(i * 0.4) * 0.0015));
  }, [market, priceHistory]);

  const width = 680;
  const height = 250;
  const padX = 12;
  const padY = 20;

  const minVal = Math.min(...points);
  const maxVal = Math.max(...points);
  const range = maxVal - minVal || minVal * 0.001 || 1;

  const coords = points.map((val, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (val - minVal) / range) * (height - padY * 2);
    return { x, y, val };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const isUp = points[points.length - 1] >= points[0];
  const strokeColor = isUp ? '#10b981' : '#ef4444';
  const lastCoord = coords[coords.length - 1];

  return (
    <div className="panel chart-panel">
      <div className="chart-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <strong style={{ fontSize: '1.15rem' }}>{market?.symbol}</strong>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>{market?.name}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <span className="mono" style={{ fontSize: '1.45rem', fontWeight: 700, color: strokeColor }}>
              {formatPrice(market?.price, market?.symbol)}
            </span>
            <span className={`mono ${market?.change_24h >= 0 ? 'up' : 'down'}`} style={{ fontSize: '0.84rem' }}>
              {market?.change_24h >= 0 ? '+' : ''}
              {market?.change_24h?.toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="tf-group">
          {['1m', '5m', '15m', '1H', '4H'].map((tf) => (
            <button
              key={tf}
              className={`pill ${timeframe === tf ? 'active' : ''}`}
              onClick={() => setTimeframe(tf)}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 240, display: 'block' }}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0.2, 0.4, 0.6, 0.8].map((r) => (
          <line
            key={r}
            x1="0"
            y1={height * r}
            x2={width}
            y2={height * r}
            stroke="#1f2a40"
            strokeDasharray="4 4"
          />
        ))}

        <path d={areaPath} fill="url(#chartGrad)" />
        <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.4" />

        {/* Current price horizontal dotted line */}
        <line
          x1="0"
          y1={lastCoord.y}
          x2={width}
          y2={lastCoord.y}
          stroke={strokeColor}
          strokeDasharray="3 3"
          strokeOpacity="0.6"
        />
        <circle cx={lastCoord.x} cy={lastCoord.y} r="4.5" fill={strokeColor} />
      </svg>
    </div>
  );
}
