import { useState, useMemo } from 'react';
import { formatPrice } from '../api';

export default function LiveChart({ market, candles }) {
  const [timeframe, setTimeframe] = useState('1m');
  const [chartType, setChartType] = useState('candles'); // 'candles' | 'line'
  const [hoverIdx, setHoverIdx] = useState(null);

  const data = useMemo(() => {
    if (candles && candles.length >= 2) return candles;
    const base = market?.price || 1;
    return [{ open: base, high: base * 1.001, low: base * 0.999, close: base, vol: 50 }];
  }, [market, candles]);

  const width = 760;
  const height = 290;
  const padLeft = 10;
  const padRight = 68;
  const padTop = 18;
  const padBottom = 42; // room for volume bars
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const highs = data.map((c) => c.high);
  const lows = data.map((c) => c.low);
  const maxPrice = Math.max(...highs);
  const minPrice = Math.min(...lows);
  const priceRange = maxPrice - minPrice || maxPrice * 0.001 || 1;

  const maxVol = Math.max(...data.map((c) => c.vol || 1), 1);

  const yOf = (p) => padTop + (1 - (p - minPrice) / priceRange) * plotH;
  const stepX = plotW / data.length;
  const candleW = Math.max(4, Math.min(14, stepX * 0.62));

  const lastCandle = data[data.length - 1];
  const lastPrice = lastCandle.close;
  const lastY = yOf(lastPrice);
  const isLastBull = lastCandle.close >= lastCandle.open;
  const hovered = hoverIdx !== null ? data[hoverIdx] : lastCandle;

  const linePath = data
    .map((c, i) => {
      const x = padLeft + i * stepX + stepX / 2;
      const y = yOf(c.close);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const gridLevels = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="chart-shell">
      <div className="chart-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1.1rem', color: '#fff' }}>{market?.symbol}</strong>
          <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.82rem' }}>
            {market?.name}
          </span>
          <div className="rate-box">{formatPrice(lastPrice, market?.symbol)}</div>
          <span
            className={`mono ${market?.change_24h >= 0 ? 'up' : 'down'}`}
            style={{ fontSize: '0.82rem', fontWeight: 700 }}
          >
            {market?.change_24h >= 0 ? '+' : ''}
            {market?.change_24h?.toFixed(2)}%
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 4, marginRight: 6 }}>
            <button
              className={`pill ${chartType === 'candles' ? 'active' : ''}`}
              onClick={() => setChartType('candles')}
            >
              Candles
            </button>
            <button
              className={`pill ${chartType === 'line' ? 'active' : ''}`}
              onClick={() => setChartType('line')}
            >
              Line
            </button>
          </div>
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

      {/* OHLC Readout Bar */}
      <div
        className="mono"
        style={{
          display: 'flex',
          gap: 14,
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.6)',
          marginBottom: 6,
          flexWrap: 'wrap',
        }}
      >
        <span>O: <strong style={{ color: '#fff' }}>{formatPrice(hovered.open, market?.symbol)}</strong></span>
        <span>H: <strong style={{ color: '#00c853' }}>{formatPrice(hovered.high, market?.symbol)}</strong></span>
        <span>L: <strong style={{ color: '#ff1744' }}>{formatPrice(hovered.low, market?.symbol)}</strong></span>
        <span>C: <strong style={{ color: '#fff' }}>{formatPrice(hovered.close, market?.symbol)}</strong></span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 280, display: 'block' }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal price grid + right-axis labels */}
        {gridLevels.map((lvl) => {
          const y = padTop + lvl * plotH;
          const p = maxPrice - lvl * priceRange;
          return (
            <g key={lvl}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
              <text
                x={width - padRight + 6}
                y={y + 4}
                fill="rgba(255,255,255,0.45)"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatPrice(p, market?.symbol)}
              </text>
            </g>
          );
        })}

        {/* Volume bars at bottom */}
        {data.map((c, i) => {
          const x = padLeft + i * stepX + (stepX - candleW) / 2;
          const volH = ((c.vol || 10) / maxVol) * 28;
          const bull = c.close >= c.open;
          return (
            <rect
              key={`v-${i}`}
              x={x}
              y={height - 6 - volH}
              width={candleW}
              height={volH}
              fill={bull ? 'rgba(0, 200, 83, 0.28)' : 'rgba(255, 23, 68, 0.28)'}
            />
          );
        })}

        {/* Candlesticks or Line */}
        {chartType === 'candles' ? (
          data.map((c, i) => {
            const cx = padLeft + i * stepX + stepX / 2;
            const x = cx - candleW / 2;
            const yHigh = yOf(c.high);
            const yLow = yOf(c.low);
            const yOpen = yOf(c.open);
            const yClose = yOf(c.close);
            const bull = c.close >= c.open;
            const color = bull ? '#00c853' : '#ff1744';
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2, Math.abs(yClose - yOpen));

            return (
              <g
                key={`c-${i}`}
                onMouseEnter={() => setHoverIdx(i)}
                style={{ cursor: 'crosshair' }}
              >
                {/* Wick */}
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.4" />
                {/* Body */}
                <rect
                  x={x}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  fill={color}
                  rx="1"
                />
              </g>
            );
          })
        ) : (
          <path d={linePath} fill="none" stroke="#40d040" strokeWidth="2.2" />
        )}

        {/* Current price horizontal line & right-axis tag */}
        <line
          x1={padLeft}
          y1={lastY}
          x2={width - padRight}
          y2={lastY}
          stroke={isLastBull ? '#00c853' : '#ff1744'}
          strokeDasharray="4 3"
          strokeOpacity="0.8"
        />
        <rect
          x={width - padRight + 2}
          y={lastY - 10}
          width={padRight - 4}
          height={20}
          rx="4"
          fill={isLastBull ? '#00c853' : '#ff1744'}
        />
        <text
          x={width - padRight + 6}
          y={lastY + 3.5}
          fill="#ffffff"
          fontSize="10"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {formatPrice(lastPrice, market?.symbol)}
        </text>
      </svg>
    </div>
  );
}
