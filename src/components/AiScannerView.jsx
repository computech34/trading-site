import { BrainCircuit, TrendingUp, TrendingDown, Sparkles, ArrowRight } from 'lucide-react';
import { formatPrice } from '../api';

function calcEMA(values, period) {
  if (!values.length) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(values, period = 14) {
  if (values.length < 2) return 50;
  const slice = values.slice(-Math.min(values.length, period + 1));
  let gains = 0;
  let losses = 0;
  for (let i = 1; i < slice.length; i++) {
    const diff = slice[i] - slice[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return gains === 0 ? 50 : 85;
  const rs = gains / losses;
  return Math.round(100 - 100 / (1 + rs));
}

export function analyzeMarketSignal(market, candles = []) {
  const closes = candles.length ? candles.map((c) => c.close) : [market.price];
  const emaFast = calcEMA(closes, 9);
  const emaSlow = calcEMA(closes, 21);
  const rsi = calcRSI(closes, 14);

  const recent = candles.slice(-5);
  const bullCandles = recent.filter((c) => c.close >= c.open).length;
  const bearCandles = recent.length - bullCandles;

  const emaDiffPct = emaSlow ? ((emaFast - emaSlow) / emaSlow) * 100 : 0;
  const isBull = emaDiffPct >= 0;
  const direction = isBull ? 'BUY' : 'SELL';

  // Score components (0 to 46) added onto 50% base -> 52% to 96%
  const trendStrength = Math.min(22, Math.abs(emaDiffPct) * 140);
  const momentumAlignment = isBull
    ? (bullCandles / Math.max(1, recent.length)) * 14
    : (bearCandles / Math.max(1, recent.length)) * 14;
  const rsiAlignment = isBull
    ? rsi >= 52 && rsi <= 72
      ? 10
      : rsi < 35
      ? 8
      : 3
    : rsi <= 48 && rsi >= 28
    ? 10
    : rsi > 65
    ? 8
    : 3;

  const confidence = Math.min(96, Math.max(52, Math.round(50 + trendStrength + momentumAlignment + rsiAlignment)));

  let reason = isBull
    ? 'EMA-9 above EMA-21 with bullish candle momentum'
    : 'EMA-9 below EMA-21 with bearish candle pressure';
  if (isBull && rsi < 35) reason = 'Oversold RSI bounce + upward momentum shift';
  if (!isBull && rsi > 65) reason = 'Overbought RSI reversal + downward pressure';

  return {
    symbol: market.symbol,
    name: market.name,
    category: market.category,
    price: market.price,
    change_24h: market.change_24h,
    direction,
    confidence,
    rsi,
    emaTrend: isBull ? 'Bullish' : 'Bearish',
    reason,
  };
}

export default function AiScannerView({ markets, candlesMap, onSelectSymbolToTrade }) {
  const signals = markets
    .map((m) => analyzeMarketSignal(m, candlesMap[m.symbol]))
    .sort((a, b) => b.confidence - a.confidence);

  const topPick = signals[0];

  return (
    <div>
      <div className="panel" style={{ padding: 18, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <BrainCircuit size={22} color="var(--green)" />
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>AI Market Scanner</h2>
          <span className="badge badge-buy">LIVE</span>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Real-time technical scan using EMA-9/21 crossovers, RSI-14, and candle momentum. Higher confidence indicates stronger indicator alignment.
        </p>
      </div>

      {topPick && (
        <div
          className="panel"
          style={{
            padding: 18,
            marginBottom: 16,
            borderColor: topPick.direction === 'BUY' ? 'var(--green)' : 'var(--red)',
            background:
              topPick.direction === 'BUY' ? 'var(--green-bg)' : 'var(--red-bg)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Sparkles size={16} color="var(--gold)" />
                <span className="badge badge-gold">TOP AI PICK</span>
                <span className="mono" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                  {topPick.confidence}% Confidence
                </span>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                {topPick.symbol}{' '}
                <span className={`badge ${topPick.direction === 'BUY' ? 'badge-buy' : 'badge-sell'}`}>
                  {topPick.direction}
                </span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                {topPick.reason} • RSI(14): {topPick.rsi} • Price: {formatPrice(topPick.price, topPick.symbol)}
              </div>
            </div>

            <button
              className={`btn ${topPick.direction === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
              onClick={() => onSelectSymbolToTrade(topPick.symbol)}
            >
              Trade {topPick.symbol}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      <div className="panel" style={{ padding: 16 }}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>All Scanned Markets</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>Live Price</th>
                <th>AI Signal</th>
                <th>Confidence</th>
                <th>RSI (14)</th>
                <th>Analysis</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => {
                const isBuy = s.direction === 'BUY';
                const confColor =
                  s.confidence >= 80
                    ? 'var(--green)'
                    : s.confidence >= 68
                    ? 'var(--gold)'
                    : 'var(--text-secondary)';
                return (
                  <tr key={s.symbol}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{s.symbol}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        {s.category}
                      </div>
                    </td>
                    <td className="mono">{formatPrice(s.price, s.symbol)}</td>
                    <td>
                      <span
                        className={`badge ${isBuy ? 'badge-buy' : 'badge-sell'}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        {isBuy ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {s.direction}
                      </span>
                    </td>
                    <td style={{ minWidth: 130 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong className="mono" style={{ color: confColor }}>
                          {s.confidence}%
                        </strong>
                        <div
                          style={{
                            flex: 1,
                            height: 6,
                            background: 'var(--bg-elevated)',
                            borderRadius: 999,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${s.confidence}%`,
                              height: '100%',
                              background: confColor,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="mono">{s.rsi}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: 260 }}>
                      {s.reason}
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                        onClick={() => onSelectSymbolToTrade(s.symbol)}
                      >
                        Trade
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
