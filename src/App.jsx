import { useState, useEffect, useCallback, useRef } from 'react';
import {
  CandlestickChart,
  Wallet,
  Users,
  Plus,
  Activity,
  Sun,
  Moon,
  History,
  Layers,
  LogOut,
} from 'lucide-react';
import { api, formatKsh } from './api';
import AuthView from './components/AuthView';
import AdminPortal from './components/AdminPortal';
import TradingTerminal from './components/TradingTerminal';
import WalletView from './components/WalletView';
import ReferralsView from './components/ReferralsView';
import ActiveTradeCard from './components/ActiveTradeCard';
import TradeResultModal from './components/TradeResultModal';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function generateInitialCandles(basePrice, count = 42) {
  const candles = [];
  let price = basePrice * (1 - 0.004);
  for (let i = 0; i < count; i++) {
    const open = price;
    const move = (Math.random() - 0.48) * basePrice * 0.0022;
    const close = Math.max(0.0001, open + move);
    const wickUp = Math.random() * basePrice * 0.0011;
    const wickDown = Math.random() * basePrice * 0.0011;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.0001, Math.min(open, close) - wickDown);
    candles.push({ open, high, low, close, vol: 25 + Math.random() * 75 });
    price = close;
  }
  return candles;
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.location.hash === '#admin' || window.location.search.includes('admin=1'))
  );
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(api.getSessionUserId()));
  const [tab, setTab] = useState('trade');
  const [theme, setTheme] = useState('dark');
  const [accountMode, setAccountMode] = useState('REAL'); // 'REAL' | 'DEMO'
  const [demoBalance, setDemoBalance] = useState(100000);
  const [demoTrades, setDemoTrades] = useState([]);

  const [account, setAccount] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [candlesMap, setCandlesMap] = useState({});
  const tickCountRef = useRef(0);
  const [trades, setTrades] = useState([]);
  const [walletTxs, setWalletTxs] = useState([]);
  const [referralData, setReferralData] = useState(null);
  const [toast, setToast] = useState(null);
  const [tradeExpiries, setTradeExpiries] = useState({});
  const [nowMs, setNowMs] = useState(Date.now());
  const [tradeResult, setTradeResult] = useState(null);
  const [hiddenProcessingIds, setHiddenProcessingIds] = useState({});
  const marketsRef = useRef([]);
  const closingIdsRef = useRef(new Set());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3200);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [acc, mkts, trds, txs, refs] = await Promise.all([
        api.getAccount(),
        api.getMarkets(),
        api.getTrades(),
        api.getWalletTransactions(),
        api.getReferrals(),
      ]);
      setAccount(acc);
      setTrades(trds);
      setWalletTxs(txs);
      setReferralData(refs);

      setMarkets((prev) => {
        if (prev.length > 0) return prev;
        const initCandles = {};
        for (const m of mkts) {
          initCandles[m.symbol] = generateInitialCandles(m.price, 42);
        }
        setCandlesMap(initCandles);
        return mkts;
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshData();
    }
  }, [isAuthenticated, refreshData]);

  useEffect(() => {
    if (markets.length === 0) return;
    const timer = setInterval(() => {
      tickCountRef.current += 1;
      const shouldStartNewCandle = tickCountRef.current % 6 === 0;

      setMarkets((prev) => {
        const nextMarkets = prev.map((m) => {
          const deltaPct = (Math.random() - 0.492) * 0.0025;
          const nextPrice = Math.max(0.0001, m.price * (1 + deltaPct));
          return {
            ...m,
            price: nextPrice,
            change_24h: m.change_24h + deltaPct * 100,
          };
        });

        setCandlesMap((prevCandles) => {
          const nextCandles = { ...prevCandles };
          for (const m of nextMarkets) {
            const arr = nextCandles[m.symbol] || generateInitialCandles(m.price, 42);
            const last = arr[arr.length - 1];
            if (shouldStartNewCandle) {
              const newCandle = {
                open: last.close,
                high: Math.max(last.close, m.price),
                low: Math.min(last.close, m.price),
                close: m.price,
                vol: 25 + Math.random() * 85,
              };
              nextCandles[m.symbol] = [...arr.slice(-41), newCandle];
            } else {
              const updatedLast = {
                ...last,
                high: Math.max(last.high, m.price),
                low: Math.min(last.low, m.price),
                close: m.price,
                vol: last.vol + Math.random() * 10,
              };
              nextCandles[m.symbol] = [...arr.slice(0, -1), updatedLast];
            }
          }
          return nextCandles;
        });

        return nextMarkets;
      });
    }, 350);
    function handleLogout() {
    api.logout();
    setIsAuthenticated(false);
    setAccount(null);
    setTrades([]);
    setTradeExpiries({});
    setTradeResult(null);
    notify('Signed out.', 'info');
  }

  if (isAdminRoute) {
    return (
      <>
        <AdminPortal
          onExitToSite={() => {
            window.location.hash = '';
            setIsAdminRoute(false);
            setIsAuthenticated(Boolean(api.getSessionUserId()));
            refreshData();
          }}
          onNotify={notify}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthView
          onAuthenticated={async (acc) => {
            setIsAuthenticated(true);
            notify(`Welcome, ${acc.full_name}!`, 'success');
            await refreshData();
          }}
          onOpenAdminPortal={() => {
            window.location.hash = '#admin';
            setIsAdminRoute(true);
          }}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  return () => clearInterval(timer);
  }, [markets.length]);

  useEffect(() => {
    marketsRef.current = markets;
  }, [markets]);

  const registerTradeExpiry = useCallback((tradeId) => {
    setTradeExpiries((prev) => ({ ...prev, [tradeId]: Date.now() + 10000 }));
  }, []);

  function handleDemoTradeOpen(order) {
    if (demoBalance < order.stake) {
      notify(`Insufficient Demo balance (${formatKsh(demoBalance)})`, 'error');
      return;
    }
    setDemoBalance((b) => round2(b - order.stake));
    const id = Date.now();
    setDemoTrades((prev) => [
      {
        id,
        trade_ref: `DEM-${String(id).slice(-4)}`,
        ...order,
        pnl: 0,
        status: 'OPEN',
        opened_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    registerTradeExpiry(id);
    notify(`Demo ${order.direction} ${order.symbol} opened (10s)`, 'success');
  }

  const handleDemoTradeClose = useCallback((id, exitPrice) => {
    const target = demoTrades.find((t) => t.id === id && t.status === 'OPEN');
    if (!target) return;
    const ratio = (exitPrice - target.entry_price) / target.entry_price;
    const signed = target.direction === 'BUY' ? ratio : -ratio;
    const pnl = Math.max(-target.stake, round2(target.stake * target.leverage * signed));
    const newBal = round2(demoBalance + target.stake + pnl);
    setDemoBalance(newBal);
    const closed = { ...target, exit_price: exitPrice, pnl, status: 'CLOSED' };
    setDemoTrades((prev) => prev.map((t) => (t.id === id ? closed : t)));
    setTradeExpiries((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setTradeResult({ ...closed, newBalance: newBal });
  }, [demoTrades, demoBalance]);

  // 10-second auto-close countdown & settlement loop
  useEffect(() => {
    const openEntries = Object.entries(tradeExpiries);
    if (openEntries.length === 0) return;

    const timer = setInterval(async () => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      for (const [idStr, expiresAt] of openEntries) {
        const id = Number(idStr);
        if (currentNow < expiresAt || closingIdsRef.current.has(id)) continue;

        const isDemo = demoTrades.some((t) => t.id === id && t.status === 'OPEN');
        const realTrade = trades.find((t) => t.id === id && t.status === 'OPEN');
        const tradeObj = isDemo
          ? demoTrades.find((t) => t.id === id && t.status === 'OPEN')
          : realTrade;

        if (!tradeObj) continue;

        closingIdsRef.current.add(id);
        const liveMkt = marketsRef.current.find((m) => m.symbol === tradeObj.symbol);
        const exitPrice = liveMkt ? liveMkt.price : tradeObj.entry_price;

        if (isDemo) {
          handleDemoTradeClose(id, exitPrice);
          closingIdsRef.current.delete(id);
        } else {
          try {
            const res = await api.closeTrade(id, exitPrice);
            setTradeExpiries((prev) => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
            setTradeResult({ ...res.trade, newBalance: res.account.balance });
            await refreshData();
          } catch (err) {
            notify(err.message, 'error');
          } finally {
            closingIdsRef.current.delete(id);
          }
        }
      }
    }, 250);

    function handleLogout() {
    api.logout();
    setIsAuthenticated(false);
    setAccount(null);
    setTrades([]);
    setTradeExpiries({});
    setTradeResult(null);
    notify('Signed out.', 'info');
  }

  if (isAdminRoute) {
    return (
      <>
        <AdminPortal
          onExitToSite={() => {
            window.location.hash = '';
            setIsAdminRoute(false);
            setIsAuthenticated(Boolean(api.getSessionUserId()));
            refreshData();
          }}
          onNotify={notify}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthView
          onAuthenticated={async (acc) => {
            setIsAuthenticated(true);
            notify(`Welcome, ${acc.full_name}!`, 'success');
            await refreshData();
          }}
          onOpenAdminPortal={() => {
            window.location.hash = '#admin';
            setIsAdminRoute(true);
          }}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  return () => clearInterval(timer);
  }, [tradeExpiries, demoTrades, trades, handleDemoTradeClose, refreshData, notify]);

  const activeTrades = accountMode === 'DEMO' ? demoTrades : trades;
  const openCount = activeTrades.filter((t) => t.status === 'OPEN').length;
  const displayBalance = accountMode === 'DEMO' ? demoBalance : account?.balance;

  useEffect(() => {
    const onHashChange = () => {
      setIsAdminRoute(
        window.location.hash === '#admin' || window.location.search.includes('admin=1')
      );
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const processingTrade = activeTrades.find(
    (t) => t.status === 'OPEN' && tradeExpiries[t.id] && !hiddenProcessingIds[t.id]
  );
  const processingLivePrice = processingTrade
    ? markets.find((m) => m.symbol === processingTrade.symbol)?.price
    : null;

  function handleLogout() {
    api.logout();
    setIsAuthenticated(false);
    setAccount(null);
    setTrades([]);
    setTradeExpiries({});
    setTradeResult(null);
    notify('Signed out.', 'info');
  }

  if (isAdminRoute) {
    return (
      <>
        <AdminPortal
          onExitToSite={() => {
            window.location.hash = '';
            setIsAdminRoute(false);
            setIsAuthenticated(Boolean(api.getSessionUserId()));
            refreshData();
          }}
          onNotify={notify}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthView
          onAuthenticated={async (acc) => {
            setIsAuthenticated(true);
            notify(`Welcome, ${acc.full_name}!`, 'success');
            await refreshData();
          }}
          onOpenAdminPortal={() => {
            window.location.hash = '#admin';
            setIsAdminRoute(true);
          }}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Activity size={19} />
          </div>
          <span>
            Promax <span style={{ color: 'var(--green)' }}>FX</span>
          </span>
        </div>

        <div className="topbar-right">
          <div className="acct-switch">
            <button
              className={`acct-pill real ${accountMode === 'REAL' ? 'active' : ''}`}
              onClick={() => setAccountMode('REAL')}
            >
              Real
            </button>
            <button
              className={`acct-pill demo ${accountMode === 'DEMO' ? 'active' : ''}`}
              onClick={() => setAccountMode('DEMO')}
            >
              Demo
            </button>
          </div>

          <div className="wallet-pill">
            <div>
              <div style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                {accountMode} • {account?.role === 'marketer' ? 'MARKETER' : 'USER'}
              </div>
              <div className="wallet-balance">{formatKsh(displayBalance)}</div>
            </div>
            <button
              className="btn btn-buy"
              style={{ padding: '6px 12px', fontSize: '0.78rem' }}
              onClick={() => setTab('wallet')}
            >
              <Plus size={14} />
              Deposit
            </button>
          </div>

          <button
            className="theme-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Toggle Dark / Light Theme"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            className="theme-btn"
            onClick={handleLogout}
            title="Sign Out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <div className="workspace-body">
        <nav className="side-rail">
          <button
            className={`rail-btn ${tab === 'trade' ? 'active' : ''}`}
            onClick={() => setTab('trade')}
          >
            <CandlestickChart size={20} />
            <span>Trade</span>
          </button>
          <button
            className={`rail-btn ${tab === 'active' ? 'active' : ''}`}
            onClick={() => setTab('active')}
          >
            <Layers size={20} />
            <span>Active</span>
            {openCount > 0 && <span className="rail-badge">{openCount}</span>}
          </button>
          <button
            className={`rail-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={20} />
            <span>History</span>
          </button>
          <button
            className={`rail-btn ${tab === 'wallet' ? 'active' : ''}`}
            onClick={() => setTab('wallet')}
          >
            <Wallet size={20} />
            <span>Wallet</span>
          </button>
          <button
            className={`rail-btn ${tab === 'referrals' ? 'active' : ''}`}
            onClick={() => setTab('referrals')}
          >
            <Users size={20} />
            <span>Affiliates</span>
          </button>
        </nav>

        <main className="main-content">
          {tab === 'trade' && markets.length > 0 && (
            <TradingTerminal
              account={account}
              accountMode={accountMode}
              demoBalance={demoBalance}
              markets={markets}
              candlesMap={candlesMap}
              trades={activeTrades}
              tradeExpiries={tradeExpiries}
              nowMs={nowMs}
              onTradeOpened={registerTradeExpiry}
              onRealTradeClosed={(res) => setTradeResult({ ...res.trade, newBalance: res.account.balance })}
              onDemoTradeOpen={handleDemoTradeOpen}
              onDemoTradeClose={handleDemoTradeClose}
              onRefresh={refreshData}
              onNotify={notify}
            />
          )}

          {(tab === 'active' || tab === 'history') && (
            <div className="panel" style={{ padding: 18 }}>
              <h2 style={{ marginTop: 0 }}>
                {tab === 'active' ? 'Active Trades' : 'Trade History'} ({accountMode})
              </h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Asset</th>
                      <th>Direction</th>
                      <th>Stake</th>
                      <th>Entry Price</th>
                      <th>{tab === 'active' ? 'Current' : 'Exit Price'}</th>
                      <th>P&amp;L (KSh)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTrades
                      .filter((t) => (tab === 'active' ? t.status === 'OPEN' : t.status === 'CLOSED'))
                      .map((t) => (
                        <tr key={t.id}>
                          <td className="mono">{t.trade_ref}</td>
                          <td style={{ fontWeight: 700 }}>{t.symbol}</td>
                          <td>
                            <span
                              className={`badge ${
                                t.direction === 'BUY' ? 'badge-buy' : 'badge-sell'
                              }`}
                            >
                              {t.direction} {t.leverage}x
                            </span>
                          </td>
                          <td className="mono">{formatKsh(t.stake)}</td>
                          <td className="mono">{t.entry_price}</td>
                          <td className="mono">{t.exit_price ?? t.entry_price}</td>
                          <td className={`mono ${t.pnl >= 0 ? 'up' : 'down'}`} style={{ fontWeight: 700 }}>
                            {t.pnl >= 0 ? '+' : ''}
                            {formatKsh(t.pnl)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'wallet' && (
            <WalletView
              account={account}
              transactions={walletTxs}
              onRefresh={refreshData}
              onNotify={notify}
            />
          )}

          {tab === 'referrals' && (
            <ReferralsView referralData={referralData} onNotify={notify} />
          )}
        </main>
      </div>

      <ActiveTradeCard
        trade={processingTrade}
        livePrice={processingLivePrice}
        expiresAt={processingTrade ? tradeExpiries[processingTrade.id] : null}
        nowMs={nowMs}
        onDismiss={() =>
          processingTrade &&
          setHiddenProcessingIds((prev) => ({ ...prev, [processingTrade.id]: true }))
        }
      />
      <TradeResultModal result={tradeResult} onClose={() => setTradeResult(null)} />
      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
