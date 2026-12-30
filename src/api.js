const BASE = '/api';
const STORAGE_KEY = 'promaxfx_local_state_v1';
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function getInitialLocalState() {
  return {
    account: {
      id: 1,
      username: 'trader.ke',
      full_name: 'Alex Kamau',
      phone: '0712345678',
      email: 'alex@promaxtrade.ke',
      account_tier: 'Pro VIP',
      balance: 25000,
      referral_code: 'PROMAX-7821',
      total_profit: 4350,
    },
    markets: [
      { id: 1, symbol: 'EUR/USD', name: 'Euro / US Dollar', category: 'Forex', price: 1.0842, change_24h: 0.42, spread: 0.0002, min_stake: 100, max_leverage: 50 },
      { id: 2, symbol: 'GBP/USD', name: 'British Pound / US Dollar', category: 'Forex', price: 1.2695, change_24h: -0.18, spread: 0.0003, min_stake: 100, max_leverage: 50 },
      { id: 3, symbol: 'USD/KES', name: 'US Dollar / Kenyan Shilling', category: 'Forex', price: 129.45, change_24h: 0.12, spread: 0.15, min_stake: 100, max_leverage: 20 },
      { id: 4, symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', category: 'Forex', price: 156.82, change_24h: 0.65, spread: 0.02, min_stake: 100, max_leverage: 50 },
      { id: 5, symbol: 'BTC/USD', name: 'Bitcoin / US Dollar', category: 'Crypto', price: 94250.0, change_24h: 2.34, spread: 15.0, min_stake: 100, max_leverage: 20 },
      { id: 6, symbol: 'ETH/USD', name: 'Ethereum / US Dollar', category: 'Crypto', price: 3412.5, change_24h: 1.85, spread: 1.2, min_stake: 100, max_leverage: 20 },
      { id: 7, symbol: 'XAU/USD', name: 'Gold Spot / US Dollar', category: 'Commodities', price: 2648.3, change_24h: 0.74, spread: 0.35, min_stake: 100, max_leverage: 30 },
      { id: 8, symbol: 'NAS100', name: 'US Tech 100 Index', category: 'Indices', price: 21340.0, change_24h: 1.12, spread: 1.5, min_stake: 100, max_leverage: 30 },
    ],
    trades: [],
    walletTransactions: [
      { id: 3, tx_ref: 'TXN-1003', type: 'REFERRAL', method: 'Affiliate', phone: null, mpesa_code: null, amount: 650, status: 'COMPLETED', note: 'L1 Referral Commission', created_at: '2026-12-30 09:00:00' },
      { id: 2, tx_ref: 'TXN-1002', type: 'TRADE_PNL', method: 'Trading', phone: null, mpesa_code: null, amount: 4350, status: 'COMPLETED', note: 'Closed EUR/USD BUY profit', created_at: '2026-12-30 08:30:00' },
      { id: 1, tx_ref: 'TXN-1001', type: 'DEPOSIT', method: 'M-Pesa', phone: '0712345678', mpesa_code: 'UBK4M92X1A', amount: 20000, status: 'COMPLETED', note: 'Initial M-Pesa funding', created_at: '2026-12-30 08:00:00' },
    ],
    referrals: [
      { id: 1, referred_name: 'Dennis Kiprop', referred_phone: '0722110099', tier: 'L1', commission_rate: 10, volume_ksh: 4500, earned_ksh: 450 },
      { id: 2, referred_name: 'Grace Mutua', referred_phone: '0733445566', tier: 'L2', commission_rate: 5, volume_ksh: 4000, earned_ksh: 200 },
      { id: 3, referred_name: 'Kevin Otieno', referred_phone: '0711998877', tier: 'L3', commission_rate: 2, volume_ksh: 2500, earned_ksh: 50 },
    ],
  };
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage parse error
  }
  const init = getInitialLocalState();
  saveLocal(init);
  return init;
}

function saveLocal(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let useLocalMode =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:');

async function request(path, options = {}, localFallback) {
  if (!useLocalMode) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        headers: { 'Content-Type': 'application/json', ...options.headers },
        ...options,
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
      }
      // Non-JSON (e.g. static host 404 HTML) -> switch to local mode
      useLocalMode = true;
    } catch (err) {
      if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
        throw err;
      }
      useLocalMode = true;
    }
  }
  return localFallback();
}

export const api = {
  getAccount: () =>
    request('/account', {}, () => {
      const s = loadLocal();
      const openTrades = s.trades.filter((t) => t.status === 'OPEN');
      return {
        ...s.account,
        open_trades: openTrades.length,
        locked_margin: round2(openTrades.reduce((sum, t) => sum + t.stake, 0)),
        referral_count: s.referrals.length,
        referral_earnings: round2(s.referrals.reduce((sum, r) => sum + r.earned_ksh, 0)),
      };
    }),

  getMarkets: () => request('/markets', {}, () => loadLocal().markets),

  getTrades: (status = '') =>
    request(`/trades${status ? `?status=${encodeURIComponent(status)}` : ''}`, {}, () => {
      const s = loadLocal();
      return status ? s.trades.filter((t) => t.status === status) : s.trades;
    }),

  openTrade: (body) =>
    request('/trades', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const stake = round2(Number(body.stake));
      if (Number.isNaN(stake) || stake < 100) throw new Error('Minimum trade stake is KSh 100.');
      if (s.account.balance < stake) {
        throw new Error(`Insufficient balance (Available: KSh ${s.account.balance.toFixed(2)}).`);
      }
      s.account.balance = round2(s.account.balance - stake);
      const id = (s.trades[0]?.id || 0) + 1;
      const trade = {
        id,
        trade_ref: `TRD-${1000 + id}`,
        account_id: 1,
        symbol: body.symbol,
        direction: body.direction === 'SELL' ? 'SELL' : 'BUY',
        stake,
        leverage: Number(body.leverage) || 10,
        entry_price: Number(body.entry_price),
        exit_price: null,
        stop_loss: body.stop_loss ? Number(body.stop_loss) : null,
        take_profit: body.take_profit ? Number(body.take_profit) : null,
        pnl: 0,
        status: 'OPEN',
        opened_at: new Date().toISOString(),
      };
      s.trades.unshift(trade);
      saveLocal(s);
      return { trade, account: s.account };
    }),

  closeTrade: (id, exitPrice) =>
    request(`/trades/${id}/close`, { method: 'POST', body: JSON.stringify({ exit_price: exitPrice }) }, () => {
      const s = loadLocal();
      const trade = s.trades.find((t) => t.id === Number(id) && t.status === 'OPEN');
      if (!trade) throw new Error('Open trade not found.');
      const exit = Number(exitPrice);
      const ratio = (exit - trade.entry_price) / trade.entry_price;
      const signed = trade.direction === 'BUY' ? ratio : -ratio;
      const pnl = Math.max(-trade.stake, round2(trade.stake * trade.leverage * signed));
      trade.exit_price = exit;
      trade.pnl = pnl;
      trade.status = 'CLOSED';
      trade.closed_at = new Date().toISOString();

      s.account.balance = round2(s.account.balance + trade.stake + pnl);
      s.account.total_profit = round2(s.account.total_profit + pnl);

      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      s.walletTransactions.unshift({
        id: txId,
        tx_ref: `TXN-${1000 + txId}`,
        type: 'TRADE_PNL',
        method: 'Trading',
        phone: null,
        mpesa_code: null,
        amount: pnl,
        status: 'COMPLETED',
        note: `Closed ${trade.symbol} ${trade.direction}`,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      });
      saveLocal(s);
      return { trade, account: s.account };
    }),

  getWalletTransactions: () => request('/wallet/transactions', {}, () => loadLocal().walletTransactions),

  deposit: (body) =>
    request('/wallet/deposit', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const amount = round2(Number(body.amount));
      if (Number.isNaN(amount) || amount < 100) throw new Error('Minimum deposit is KSh 100.');
      s.account.balance = round2(s.account.balance + amount);
      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      const transaction = {
        id: txId,
        tx_ref: `TXN-${1000 + txId}`,
        type: 'DEPOSIT',
        method: body.method || 'M-Pesa',
        phone: body.phone || s.account.phone,
        mpesa_code:
          body.mpesa_code ||
          (body.method === 'M-Pesa' ? `UBK${Math.random().toString(36).slice(2, 9).toUpperCase()}` : null),
        amount,
        status: 'COMPLETED',
        note: `${body.method || 'M-Pesa'} Wallet Deposit`,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      s.walletTransactions.unshift(transaction);
      saveLocal(s);
      return { transaction, account: s.account };
    }),

  withdraw: (body) =>
    request('/wallet/withdraw', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const amount = round2(Number(body.amount));
      if (Number.isNaN(amount) || amount < 500) throw new Error('Minimum withdrawal is KSh 500.');
      if (s.account.balance < amount) {
        throw new Error(`Insufficient balance (Available: KSh ${s.account.balance.toFixed(2)}).`);
      }
      s.account.balance = round2(s.account.balance - amount);
      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      const transaction = {
        id: txId,
        tx_ref: `TXN-${1000 + txId}`,
        type: 'WITHDRAWAL',
        method: body.method || 'M-Pesa',
        phone: body.phone || s.account.phone,
        mpesa_code: null,
        amount: -amount,
        status: 'COMPLETED',
        note: `Payout to ${body.phone || s.account.phone}`,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      s.walletTransactions.unshift(transaction);
      saveLocal(s);
      return { transaction, account: s.account };
    }),

  getReferrals: () =>
    request('/referrals', {}, () => {
      const s = loadLocal();
      const tiers = [
        { tier: 'L1', label: 'Direct Referrals', rate: 10 },
        { tier: 'L2', label: 'Second Tier', rate: 5 },
        { tier: 'L3', label: 'Third Tier', rate: 2 },
      ].map((t) => {
        const matches = s.referrals.filter((r) => r.tier === t.tier);
        return { ...t, count: matches.length, earned: matches.reduce((sum, r) => sum + r.earned_ksh, 0) };
      });
      return { referral_code: s.account.referral_code, referrals: s.referrals, tiers };
    }),
};

export const formatKsh = (amount) =>
  `KSh ${new Intl.NumberFormat('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0)}`;

export const formatPrice = (price, symbol = '') => {
  const n = Number(price) || 0;
  if (symbol.includes('JPY') || symbol.includes('KES') || n > 100) {
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return n.toFixed(4);
};
