import { useState, useMemo } from 'react';
import { formatPrice } from '../api';

export default function LiveChart({ market, priceHistory }) {
  const [timeframe, setTimeframe] = useState('1m');

  const points = useMemo(() => {
    if (priceHistory && priceHistory.length >= 2) return priceHistory;
    const base = market?.price || 1;
    return Array.from({ length: 34 }, (_, i) => base * (1 + Math.sin(i * 0.4) * 0.0015));
  }, [market, priceHistory]);

  const width = 760;
  const height = 270;
  const padX = 12;
  const padY = 22;

  const minVal = Math.min(...points);
  const maxVal = Math.max(...points);
  const range = maxVal - minVal || minVal * 0.001 || 1;

  const coords = points.map((val, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (val - minVal) / range) * (height - padY * 2);
    return { x, y, val };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const isUp = points[points.length - 1] >= points[0];
  const fillColor = isUp ? 'var(--chart-green-fill)' : 'var(--chart-red-fill)';
  const lineColor = isUp ? 'var(--chart-line)' : 'var(--red)';
  const lastCoord = coords[coords.length - 1];

  return (
    <div className="chart-shell">
      <div className="chart-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1.1rem', color: '#fff' }}>{market?.symbol}</strong>
          <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.82rem' }}>
            {market?.name}
          </span>
          <div className="rate-box">{formatPrice(market?.price, market?.symbol)}</div>
          <span
            className={`mono ${market?.change_24h >= 0 ? 'up' : 'down'}`}
            style={{ fontSize: '0.82rem', fontWeight: 700 }}
          >
            {market?.change_24h >= 0 ? '+' : ''}
            {market?.change_24h?.toFixed(2)}%
          </span>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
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
        style={{ width: '100%', height: 260, display: 'block' }}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="promaxArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity="0.65" />
            <stop offset="100%" stopColor={fillColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.2, 0.4, 0.6, 0.8].map((r) => (
          <line
            key={r}
            x1="0"
            y1={height * r}
            x2={width}
            y2={height * r}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="4 4"
          />
        ))}

        {/* Baseline */}
        <line
          x1="0"
          y1={coords[0].y}
          x2={width}
          y2={coords[0].y}
          stroke="rgba(255,255,255,0.22)"
          strokeDasharray="3 3"
        />

        <path d={areaPath} fill="url(#promaxArea)" />
        <path d={linePath} fill="none" stroke={lineColor} strokeWidth="2.2" />

        <line
          x1="0"
          y1={lastCoord.y}
          x2={width}
          y2={lastCoord.y}
          stroke={lineColor}
          strokeDasharray="3 3"
          strokeOpacity="0.65"
        />
        <circle cx={lastCoord.x} cy={lastCoord.y} r="7" fill="rgba(64,208,64,0.25)" />
        <circle cx={lastCoord.x} cy={lastCoord.y} r="4" fill={lineColor} />
      </svg>
    </div>
  );
}
