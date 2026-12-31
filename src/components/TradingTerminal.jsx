import { useState, useMemo, useEffect } from 'react';
import { TrendingUp, TrendingDown, ShieldAlert, XCircle, Clock, BrainCircuit } from 'lucide-react';
import { api, formatKsh, formatPrice } from '../api';
import { analyzeMarketSignal } from './AiScannerView';
import LiveChart from './LiveChart';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function TradingTerminal({
  account,
  accountMode,
  demoBalance,
  markets,
  candlesMap,
  trades,
  tradeExpiries = {},
  nowMs = Date.now(),
  onTradeOpened,
  onRealTradeClosed,
  onDemoTradeOpen,
  onDemoTradeClose,
  preferredSymbol,
  onRefresh,
  onNotify,
}) {
  const [selectedSymbol, setSelectedSymbol] = useState(preferredSymbol || markets[0]?.symbol || 'EUR/USD');

  useEffect(() => {
    if (preferredSymbol) setSelectedSymbol(preferredSymbol);
  }, [preferredSymbol]);
  const [category, setCategory] = useState('All');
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
    if (category === 'All') return markets;
    return markets.filter((m) => m.category === category);
  }, [markets, category]);

  const marketBySymbol = useMemo(() => {
    const map = new Map();
    for (const m of markets) map.set(m.symbol, m);
    return map;
  }, [markets]);

  const openTrades = useMemo(() => trades.filter((t) => t.status === 'OPEN'), [trades]);
  const closedTrades = useMemo(() => trades.filter((t) => t.status === 'CLOSED'), [trades]);

  const aiSignal = useMemo(
    () =>
      selectedMarket
        ? analyzeMarketSignal(selectedMarket, candlesMap[selectedMarket.symbol])
        : null,
    [selectedMarket, candlesMap]
  );

  function calcLivePnl(trade) {
    const mkt = marketBySymbol.get(trade.symbol);
    const currentPrice = mkt ? mkt.price : trade.entry_price;
    const isWin =
      (trade.direction === 'BUY' && currentPrice > trade.entry_price) ||
      (trade.direction === 'SELL' && currentPrice < trade.entry_price);
    const isTie = currentPrice === trade.entry_price;
    return isTie ? 0 : isWin ? round2(trade.stake * 0.6) : -trade.stake;
  }

  async function executeOrder(dir) {
    if (!selectedMarket) return;
    const numStake = Number(stake);
    if (Number.isNaN(numStake) || numStake < 100) {
      onNotify('Minimum stake is KSh 100.', 'error');
      return;
    }

    if (accountMode === 'DEMO') {
      onDemoTradeOpen({
        symbol: selectedMarket.symbol,
        direction: dir,
        stake: numStake,
        leverage: Number(leverage),
        entry_price: selectedMarket.price,
        stop_loss: stopLoss ? Number(stopLoss) : null,
        take_profit: takeProfit ? Number(takeProfit) : null,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.openTrade({
        symbol: selectedMarket.symbol,
        direction: dir,
        stake: numStake,
        leverage: Number(leverage),
        entry_price: selectedMarket.price,
        stop_loss: stopLoss,
        take_profit: takeProfit,
      });
      onTradeOpened?.(res.trade.id);
      onNotify(
        `Opened ${res.trade.direction} ${res.trade.symbol} (${formatKsh(res.trade.stake)}) • 10s`,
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

    if (accountMode === 'DEMO') {
      onDemoTradeClose(trade.id, exitPrice);
      return;
    }

    try {
      const res = await api.closeTrade(trade.id, exitPrice);
      onRealTradeClosed?.(res);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  const activeBalance = accountMode === 'DEMO' ? demoBalance : account?.balance;

  return (
    <div>
      {/* Top Category & Asset Strip */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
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

      <div className="asset-strip">
        {filteredMarkets.map((m) => (
          <button
            key={m.symbol}
            className={`asset-tab ${selectedMarket?.symbol === m.symbol ? 'active' : ''}`}
            onClick={() => setSelectedSymbol(m.symbol)}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{m.symbol}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>{m.category}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontWeight: 700, fontSize: '0.82rem' }}>
                {formatPrice(m.price, m.symbol)}
              </div>
              <div
                className={`mono ${m.change_24h >= 0 ? 'up' : 'down'}`}
                style={{ fontSize: '0.7rem' }}
              >
                {m.change_24h >= 0 ? '+' : ''}
                {m.change_24h.toFixed(2)}%
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="terminal-grid">
        {/* Chart */}
        <div className="terminal-chart-area">
          <LiveChart
            market={selectedMarket}
            candles={candlesMap[selectedMarket?.symbol]}
          />
        </div>

        {/* Positions Table */}
        <div className="panel terminal-positions-area" style={{ padding: 14 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button
                className={`pill ${posTab === 'OPEN' ? 'active' : ''}`}
                onClick={() => setPosTab('OPEN')}
              >
                Active Trades ({openTrades.length})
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
                    <th>Asset</th>
                    <th>Side</th>
                    <th>Stake</th>
                    <th>Entry</th>
                    <th>{posTab === 'OPEN' ? 'Live' : 'Exit'}</th>
                    <th>P&amp;L (KSh)</th>
                    {posTab === 'OPEN' && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {(posTab === 'OPEN' ? openTrades : closedTrades).length === 0 ? (
                    <tr>
                      <td
                        colSpan={posTab === 'OPEN' ? 8 : 7}
                        style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}
                      >
                        {posTab === 'OPEN'
                          ? 'No active trades. Choose your stake and click BUY or SELL.'
                          : 'No closed trades yet.'}
                      </td>
                    </tr>
                  ) : (
                    (posTab === 'OPEN' ? openTrades : closedTrades).map((t) => {
                      const livePnl = posTab === 'OPEN' ? calcLivePnl(t) : t.pnl;
                      const currentPrice = marketBySymbol.get(t.symbol)?.price ?? t.entry_price;
                      return (
                        <tr key={t.id}>
                          <td className="mono" style={{ fontSize: '0.76rem' }}>
                            {t.trade_ref}
                          </td>
                          <td style={{ fontWeight: 700 }}>{t.symbol}</td>
                          <td>
                            <span
                              className={`badge ${t.direction === 'BUY' ? 'badge-buy' : 'badge-sell'}`}
                            >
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
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                {tradeExpiries[t.id] && (
                                  <span className="badge badge-gold mono">
                                    {Math.max(0, Math.ceil((tradeExpiries[t.id] - nowMs) / 1000))}s
                                  </span>
                                )}
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                                  onClick={() => handleCloseTrade(t)}
                                >
                                  <XCircle size={13} />
                                  Close
                                </button>
                              </div>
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

        {/* Right: Order Execution Ticket */}
        <aside className="order-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <strong style={{ fontSize: '0.98rem' }}>{selectedMarket?.symbol} Order</strong>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span className="badge badge-blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={11} /> 10s
              </span>
              <span className={`badge ${accountMode === 'DEMO' ? 'badge-gold' : 'badge-buy'}`}>
                {accountMode}
              </span>
            </div>
          </div>

          {aiSignal && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: 8,
                marginBottom: 12,
                background: aiSignal.direction === 'BUY' ? 'var(--green-bg)' : 'var(--red-bg)',
                border: `1px solid ${aiSignal.direction === 'BUY' ? 'rgba(0,200,83,0.35)' : 'rgba(255,23,68,0.35)'}`,
                fontSize: '0.78rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <BrainCircuit size={14} />
                AI: {aiSignal.direction}
              </span>
              <span className="mono" style={{ fontWeight: 700 }}>
                {aiSignal.confidence}% Conf
              </span>
            </div>
          )}

          <div style={{ marginBottom: 12 }}>
            <label className="field-label">Stake Amount (Min KSh 100)</label>
            <input
              className="dark-input mono"
              type="number"
              min="100"
              step="50"
              value={stake}
              onChange={(e) => setStake(e.target.value)}
            />
            <div className="preset-chips">
              {[100, 500, 1000, 5000, 10000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className="chip-btn"
                  onClick={() => setStake(String(amt))}
                >
                  {amt >= 1000 ? `${amt / 1000}k` : amt}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="field-label">Multiplier / Leverage</label>
            <select
              className="dark-input"
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
            >
              {[1, 5, 10, 20, 30, 50]
                .filter((l) => l <= (selectedMarket?.max_leverage || 50))
                .map((l) => (
                  <option key={l} value={l}>
                    {l}x Multiplier
                  </option>
                ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <div>
              <label className="field-label">
                <ShieldAlert size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Stop Loss
              </label>
              <input
                className="dark-input mono"
                type="number"
                step="any"
                placeholder="Auto"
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
                placeholder="Auto"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 10,
              fontSize: '0.78rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Win Profit (+60%)</span>
              <span className="mono up">+{formatKsh((Number(stake) || 0) * 0.6)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Available</span>
              <span className="mono up">{formatKsh(activeBalance)}</span>
            </div>
          </div>

          <div className="trade-actions-col">
            <button
              type="button"
              className="btn btn-buy"
              disabled={submitting}
              onClick={() => executeOrder('BUY')}
            >
              <TrendingUp size={16} />
              BUY
            </button>
            <button
              type="button"
              className="btn btn-sell"
              disabled={submitting}
              onClick={() => executeOrder('SELL')}
            >
              <TrendingDown size={16} />
              SELL
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
