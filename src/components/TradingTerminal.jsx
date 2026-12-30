import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Search, ShieldAlert, XCircle } from 'lucide-react';
import { api, formatKsh, formatPrice } from '../api';
import LiveChart from './LiveChart';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function TradingTerminal({
  account,
  markets,
  priceHistoryMap,
  trades,
  onRefresh,
  onNotify,
}) {
  const [selectedSymbol, setSelectedSymbol] = useState(markets[0]?.symbol || 'EUR/USD');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('BUY');
  const [stake, setStake] = useState('500');
  const [leverage, setLeverage] = useState(10);
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [posTab, setPosTab] = useState('OPEN');
  const [submitting, setSubmitting] = useState(false);

  const selectedMarket = useMemo(
    () => markets.find((m) => m.symbol === selectedSymbol) || markets[0],
    [markets, selectedSymbol]
  );

  const filteredMarkets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return markets.filter((m) => {
      const cMatch = category === 'All' || m.category === category;
      const qMatch = !q || m.symbol.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
      return cMatch && qMatch;
    });
  }, [markets, category, search]);

  const marketBySymbol = useMemo(() => {
    const map = new Map();
    for (const m of markets) map.set(m.symbol, m);
    return map;
  }, [markets]);

  const openTrades = useMemo(() => trades.filter((t) => t.status === 'OPEN'), [trades]);
  const closedTrades = useMemo(() => trades.filter((t) => t.status === 'CLOSED'), [trades]);

  function calcLivePnl(trade) {
    const mkt = marketBySymbol.get(trade.symbol);
    const currentPrice = mkt ? mkt.price : trade.entry_price;
    const ratio = (currentPrice - trade.entry_price) / trade.entry_price;
    const signed = trade.direction === 'BUY' ? ratio : -ratio;
    return Math.max(-trade.stake, round2(trade.stake * trade.leverage * signed));
  }

  async function handleOpenTrade(e) {
    e.preventDefault();
    if (!selectedMarket) return;
    setSubmitting(true);
    try {
      const res = await api.openTrade({
        symbol: selectedMarket.symbol,
        direction,
        stake: Number(stake),
        leverage: Number(leverage),
        entry_price: selectedMarket.price,
        stop_loss: stopLoss,
        take_profit: takeProfit,
      });
      onNotify(
        `Opened ${res.trade.direction} ${res.trade.symbol} (${formatKsh(res.trade.stake)})`,
        'success'
      );
      setStopLoss('');
      setTakeProfit('');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCloseTrade(trade) {
    const mkt = marketBySymbol.get(trade.symbol);
    const exitPrice = mkt ? mkt.price : trade.entry_price;
    try {
      const res = await api.closeTrade(trade.id, exitPrice);
      const pnl = res.trade.pnl;
      onNotify(
        `Closed ${trade.symbol}: ${pnl >= 0 ? '+' : ''}${formatKsh(pnl)}`,
        pnl >= 0 ? 'success' : 'error'
      );
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="terminal-grid">
      {/* Left: Watchlist */}
      <aside className="panel watchlist-panel">
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            className="dark-input"
            style={{ paddingLeft: 32, fontSize: '0.82rem' }}
            placeholder="Search symbol..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="cat-tabs">
          {['All', 'Forex', 'Crypto', 'Commodities', 'Indices'].map((c) => (
            <button
              key={c}
              className={`pill ${category === c ? 'active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {filteredMarkets.map((m) => (
            <button
              key={m.symbol}
              className={`market-row ${selectedMarket?.symbol === m.symbol ? 'active' : ''}`}
              onClick={() => setSelectedSymbol(m.symbol)}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{m.symbol}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{m.category}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                  {formatPrice(m.price, m.symbol)}
                </div>
                <div
                  className={`mono ${m.change_24h >= 0 ? 'up' : 'down'}`}
                  style={{ fontSize: '0.72rem' }}
                >
                  {m.change_24h >= 0 ? '+' : ''}
                  {m.change_24h.toFixed(2)}%
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Center: Live Chart + Positions */}
      <div>
        <LiveChart
          market={selectedMarket}
          priceHistory={priceHistoryMap[selectedMarket?.symbol]}
        />

        <div className="panel" style={{ padding: 14 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button
              className={`pill ${posTab === 'OPEN' ? 'active' : ''}`}
              onClick={() => setPosTab('OPEN')}
            >
              Open Positions ({openTrades.length})
            </button>
            <button
              className={`pill ${posTab === 'CLOSED' ? 'active' : ''}`}
              onClick={() => setPosTab('CLOSED')}
            >
              Trade History ({closedTrades.length})
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Symbol</th>
                  <th>Side</th>
                  <th>Stake (KSh)</th>
                  <th>Entry</th>
                  <th>{posTab === 'OPEN' ? 'Current' : 'Exit'}</th>
                  <th>P&amp;L (KSh)</th>
                  {posTab === 'OPEN' && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {(posTab === 'OPEN' ? openTrades : closedTrades).length === 0 ? (
                  <tr>
                    <td
                      colSpan={posTab === 'OPEN' ? 8 : 7}
                      style={{ textAlign: 'center', padding: 26, color: 'var(--text-muted)' }}
                    >
                      {posTab === 'OPEN'
                        ? 'No open positions. Place a BUY or SELL order on the right.'
                        : 'No closed trades yet.'}
                    </td>
                  </tr>
                ) : (
                  (posTab === 'OPEN' ? openTrades : closedTrades).map((t) => {
                    const livePnl = posTab === 'OPEN' ? calcLivePnl(t) : t.pnl;
                    const currentPrice = marketBySymbol.get(t.symbol)?.price ?? t.entry_price;
                    return (
                      <tr key={t.id}>
                        <td className="mono" style={{ fontSize: '0.78rem' }}>
                          {t.trade_ref}
                        </td>
                        <td style={{ fontWeight: 700 }}>{t.symbol}</td>
                        <td>
                          <span className={`badge ${t.direction === 'BUY' ? 'badge-buy' : 'badge-sell'}`}>
                            {t.direction} {t.leverage}x
                          </span>
                        </td>
                        <td className="mono">{formatKsh(t.stake)}</td>
                        <td className="mono">{formatPrice(t.entry_price, t.symbol)}</td>
                        <td className="mono">
                          {formatPrice(posTab === 'OPEN' ? currentPrice : t.exit_price, t.symbol)}
                        </td>
                        <td
                          className={`mono ${livePnl >= 0 ? 'up' : 'down'}`}
                          style={{ fontWeight: 700 }}
                        >
                          {livePnl >= 0 ? '+' : ''}
                          {formatKsh(livePnl)}
                        </td>
                        {posTab === 'OPEN' && (
                          <td>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                              onClick={() => handleCloseTrade(t)}
                            >
                              <XCircle size={13} />
                              Close
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right: Order Execution Ticket */}
      <aside className="panel order-panel">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <strong style={{ fontSize: '1rem' }}>Place Order — {selectedMarket?.symbol}</strong>
          <span className="badge badge-gold">{account?.account_tier || 'Standard'}</span>
        </div>

        <form onSubmit={handleOpenTrade}>
          <div className="dir-switch">
            <button
              type="button"
              className={`dir-btn buy ${direction === 'BUY' ? 'active' : ''}`}
              onClick={() => setDirection('BUY')}
            >
              <TrendingUp size={16} />
              BUY
            </button>
            <button
              type="button"
              className={`dir-btn sell ${direction === 'SELL' ? 'active' : ''}`}
              onClick={() => setDirection('SELL')}
            >
              <TrendingDown size={16} />
              SELL
            </button>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="field-label">Stake Amount (Min KSh 100)</label>
            <input
              className="dark-input mono"
              type="number"
              min="100"
              step="50"
              value={stake}
              onChange={(e) => setStake(e.target.value)}
              required
            />
            <div className="preset-chips">
              {[100, 500, 1000, 5000, 10000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className="chip-btn"
                  onClick={() => setStake(String(amt))}
                >
                  {amt.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="field-label">Leverage Multiplier</label>
            <select
              className="dark-input"
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
            >
              {[1, 5, 10, 20, 30, 50]
                .filter((l) => l <= (selectedMarket?.max_leverage || 50))
                .map((l) => (
                  <option key={l} value={l}>
                    {l}x Leverage
                  </option>
                ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            <div>
              <label className="field-label">
                <ShieldAlert size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Stop Loss
              </label>
              <input
                className="dark-input mono"
                type="number"
                step="any"
                placeholder="Optional"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Take Profit</label>
              <input
                className="dark-input mono"
                type="number"
                step="any"
                placeholder="Optional"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 10,
              fontSize: '0.8rem',
              marginBottom: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Market Price</span>
              <span className="mono">{formatPrice(selectedMarket?.price, selectedMarket?.symbol)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Position Exposure</span>
              <span className="mono">{formatKsh((Number(stake) || 0) * leverage)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Available Balance</span>
              <span className="mono up">{formatKsh(account?.balance)}</span>
            </div>
          </div>

          <button
            type="submit"
            className={`btn ${direction === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
            style={{ width: '100%', padding: '12px' }}
            disabled={submitting}
          >
            {submitting
              ? 'Executing...'
              : `${direction} ${selectedMarket?.symbol} • ${formatKsh(Number(stake) || 0)}`}
          </button>
        </form>
      </aside>
    </div>
  );
}
