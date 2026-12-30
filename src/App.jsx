import { useState, useEffect, useCallback } from 'react';
import { CandlestickChart, Wallet, Users, Plus, Activity } from 'lucide-react';
import { api, formatKsh, formatPrice } from './api';
import TradingTerminal from './components/TradingTerminal';
import WalletView from './components/WalletView';
import ReferralsView from './components/ReferralsView';

export default function App() {
  const [tab, setTab] = useState('trade');
  const [account, setAccount] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [priceHistoryMap, setPriceHistoryMap] = useState({});
  const [trades, setTrades] = useState([]);
  const [walletTxs, setWalletTxs] = useState([]);
  const [referralData, setReferralData] = useState(null);
  const [toast, setToast] = useState(null);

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
        const initHist = {};
        for (const m of mkts) {
          initHist[m.symbol] = Array.from({ length: 30 }, (_, i) =>
            m.price * (1 + Math.sin(i * 0.45) * 0.0018)
          );
        }
        setPriceHistoryMap(initHist);
        return mkts;
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Live simulated market price ticks every 1.8s
  useEffect(() => {
    if (markets.length === 0) return;
    const timer = setInterval(() => {
      setMarkets((prev) => {
        const nextMarkets = prev.map((m) => {
          const deltaPct = (Math.random() - 0.495) * 0.0018;
          const nextPrice = Math.max(0.0001, m.price * (1 + deltaPct));
          return {
            ...m,
            price: nextPrice,
            change_24h: m.change_24h + deltaPct * 100,
          };
        });

        setPriceHistoryMap((histPrev) => {
          const nextHist = { ...histPrev };
          for (const m of nextMarkets) {
            const arr = nextHist[m.symbol] || [m.price];
            nextHist[m.symbol] = [...arr.slice(-39), m.price];
          }
          return nextHist;
        });

        return nextMarkets;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [markets.length]);

  return (
    <div className="app-shell">
      {/* Live Market Ticker Strip */}
      <div className="ticker-strip">
        {markets.map((m) => (
          <div key={m.symbol} className="ticker-item">
            <span className="ticker-sym">{m.symbol}</span>
            <span>{formatPrice(m.price, m.symbol)}</span>
            <span className={m.change_24h >= 0 ? 'up' : 'down'}>
              {m.change_24h >= 0 ? '+' : ''}
              {m.change_24h.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>

      {/* Top Navigation */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Activity size={19} />
          </div>
          <span>
            ProMax<span style={{ color: 'var(--buy)' }}>FX</span>
          </span>
        </div>

        <nav className="nav-tabs">
          <button
            className={`nav-tab ${tab === 'trade' ? 'active' : ''}`}
            onClick={() => setTab('trade')}
          >
            <CandlestickChart size={16} />
            Trading Terminal
          </button>
          <button
            className={`nav-tab ${tab === 'wallet' ? 'active' : ''}`}
            onClick={() => setTab('wallet')}
          >
            <Wallet size={16} />
            Wallet &amp; M-Pesa
          </button>
          <button
            className={`nav-tab ${tab === 'referrals' ? 'active' : ''}`}
            onClick={() => setTab('referrals')}
          >
            <Users size={16} />
            Referrals
          </button>
        </nav>

        <div className="wallet-pill">
          <div>
            <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Balance
            </div>
            <div className="wallet-balance">{formatKsh(account?.balance)}</div>
          </div>
          <button
            className="btn btn-buy"
            style={{ padding: '7px 12px', fontSize: '0.8rem' }}
            onClick={() => setTab('wallet')}
          >
            <Plus size={14} />
            Deposit
          </button>
        </div>
      </header>

      <main className="main-content">
        {tab === 'trade' && markets.length > 0 && (
          <TradingTerminal
            account={account}
            markets={markets}
            priceHistoryMap={priceHistoryMap}
            trades={trades}
            onRefresh={refreshData}
            onNotify={notify}
          />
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

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
