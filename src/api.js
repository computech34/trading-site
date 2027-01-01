const REMOTE_API = 'https://chartovia-api-production.up.railway.app/api';
const BASE =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? REMOTE_API
    : '/api';
const STORAGE_KEY = 'promaxfx_local_state_v2';
const SESSION_KEY = 'promaxfx_session_uid';
const SESSION_EMAIL_KEY = 'promaxfx_session_email';
const SESSION_TOKEN_KEY = 'chartovia_session_token';
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const ADMIN_EMAILS = [
  'mutwirielias143@gmail.com',
  'shifymast36@gmail.com',
];

export const isAdminEmail = (email) =>
  ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());

function getInitialLocalState() {
  return {
    activeUserId: 1,
    users: [
      {
        id: 1,
        username: 'trader.ke',
        full_name: 'Alex Kamau',
        phone: '0712345678',
        email: 'alex@chartovia.com',
        account_tier: 'Pro VIP',
        role: 'user',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-7821',
        total_profit: 0,
        created_at: '2026-12-28 08:00:00',
      },
      {
        id: 2,
        username: 'dennis.mkt',
        full_name: 'Dennis Kiprop',
        phone: '0722110099',
        email: 'dennis@chartovia.com',
        account_tier: 'Marketer',
        role: 'marketer',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-MKT1',
        total_profit: 0,
        created_at: '2026-12-28 11:30:00',
      },
      {
        id: 3,
        username: 'grace.m',
        full_name: 'Grace Mutua',
        phone: '0733445566',
        email: 'grace@chartovia.com',
        account_tier: 'Standard',
        role: 'user',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-3310',
        total_profit: 0,
        created_at: '2026-12-29 14:15:00',
      },
      {
        id: 4,
        username: 'kevin.mkt',
        full_name: 'Kevin Otieno',
        phone: '0711998877',
        email: 'kevin@chartovia.com',
        account_tier: 'Marketer',
        role: 'marketer',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-MKT2',
        total_profit: 0,
        created_at: '2026-12-30 09:45:00',
      },
      {
        id: 5,
        username: 'mutwirielias',
        full_name: 'Elias Mutwiri',
        phone: '0700000001',
        email: 'mutwirielias143@gmail.com',
        account_tier: 'Admin',
        role: 'admin',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-ADM1',
        total_profit: 0,
        created_at: '2026-12-31 09:00:00',
      },
      {
        id: 6,
        username: 'shifymast',
        full_name: 'Shify Mast',
        phone: '0700000002',
        email: 'shifymast36@gmail.com',
        account_tier: 'Admin',
        role: 'admin',
        password: '123456',
        balance: 0,
        referral_code: 'CHV-ADM2',
        total_profit: 0,
        created_at: '2026-12-31 09:00:00',
      },
    ],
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
      { id: 3, account_id: 1, tx_ref: 'TXN-1003', type: 'REFERRAL', method: 'Affiliate', phone: null, mpesa_code: null, amount: 650, status: 'COMPLETED', note: 'L1 Referral Commission', created_at: '2026-12-30 09:00:00' },
      { id: 2, account_id: 1, tx_ref: 'TXN-1002', type: 'TRADE_PNL', method: 'Trading', phone: null, mpesa_code: null, amount: 4350, status: 'COMPLETED', note: 'Closed EUR/USD BUY profit', created_at: '2026-12-30 08:30:00' },
      { id: 1, account_id: 1, tx_ref: 'TXN-1001', type: 'DEPOSIT', method: 'M-Pesa', phone: '0712345678', mpesa_code: 'UBK4M92X1A', amount: 20000, status: 'COMPLETED', note: 'Initial M-Pesa funding', created_at: '2026-12-30 08:00:00' },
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
    if (raw) {
      const parsed = JSON.parse(raw);
      // Ensure enrolled admin emails always exist in local state
      const defaults = getInitialLocalState().users;
      for (const adm of defaults.filter((u) => isAdminEmail(u.email))) {
        if (!parsed.users.some((u) => (u.email || '').toLowerCase() === adm.email.toLowerCase())) {
          const nextId = Math.max(0, ...parsed.users.map((u) => u.id)) + 1;
          parsed.users.push({ ...adm, id: nextId });
        }
      }
      return parsed;
    }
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

function getActiveUser(state) {
  return state.users.find((u) => u.id === state.activeUserId) || state.users[0];
}

let useLocalMode =
  typeof window !== 'undefined' && window.location.protocol === 'file:';

async function request(path, options = {}, localFallback) {
  if (!useLocalMode) {
    try {
      const sessionId = localStorage.getItem(SESSION_KEY) || '';
      const sessionEmail = localStorage.getItem(SESSION_EMAIL_KEY) || '';
      const sessionToken = localStorage.getItem(SESSION_TOKEN_KEY) || '';
      const res = await fetch(`${BASE}${path}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          ...(sessionId ? { 'x-user-id': sessionId } : {}),
          ...(sessionEmail ? { 'x-user-email': sessionEmail } : {}),
          ...options.headers,
        },
        ...options,
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
      }
      if (window.location.protocol !== 'file:') {
        throw new Error(`Server returned unexpected response (${res.status}).`);
      }
      useLocalMode = true;
    } catch (err) {
      if (window.location.protocol !== 'file:') {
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
      const acc = getActiveUser(s);
      const openTrades = s.trades.filter((t) => t.account_id === acc.id && t.status === 'OPEN');
      return {
        ...acc,
        open_trades: openTrades.length,
        locked_margin: round2(openTrades.reduce((sum, t) => sum + t.stake, 0)),
        referral_count: s.referrals.length,
        referral_earnings: round2(s.referrals.reduce((sum, r) => sum + r.earned_ksh, 0)),
      };
    }),

  getSessionUserId: () => {
    const val = localStorage.getItem(SESSION_KEY);
    const email = localStorage.getItem(SESSION_EMAIL_KEY);
    const token = localStorage.getItem(SESSION_TOKEN_KEY);
    return val && email && token ? Number(val) : null;
  },

  logout: () => {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_EMAIL_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
  },

  forgotPassword: (body) =>
    request('/account/forgot-password', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const email = String(body.email || '').trim().toLowerCase();
      const user = s.users.find((u) => (u.email || '').toLowerCase() === email);
      if (!user) throw new Error('No account found with that email address.');
      const code = String(Math.floor(100000 + Math.random() * 900000));
      s.resets = s.resets || {};
      s.resets[email] = { code, expiresAt: Date.now() + 15 * 60 * 1000 };
      saveLocal(s);
      return {
        sent: true,
        emailSent: false,
        message: `Reset code generated for ${user.email}.`,
        demo_code: code,
      };
    }),

  resetPassword: (body) =>
    request('/account/reset-password', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const email = String(body.email || '').trim().toLowerCase();
      const rec = s.resets?.[email];
      if (!rec || rec.code !== String(body.code || '').trim()) {
        throw new Error('Invalid reset code.');
      }
      if (Date.now() > rec.expiresAt) throw new Error('Reset code expired.');
      const user = s.users.find((u) => (u.email || '').toLowerCase() === email);
      if (!user) throw new Error('Account not found.');
      user.password = String(body.new_password);
      delete s.resets[email];
      saveLocal(s);
      return { reset: true, message: 'Password updated! You can now sign in.' };
    }),

  login: (body) =>
    request('/account/login', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const iden = String(body.username || '').trim().toLowerCase();
      const pw = String(body.password || '');
      const user = s.users.find(
        (u) =>
          ((u.email && u.email.toLowerCase() === iden) ||
            u.username.toLowerCase() === iden ||
            u.phone === iden) &&
          (u.password || '123456') === pw
      );
      if (!user) throw new Error('Invalid username/phone or password.');
      s.activeUserId = user.id;
      saveLocal(s);
      localStorage.setItem(SESSION_KEY, String(user.id));
      localStorage.setItem(SESSION_EMAIL_KEY, String(user.email || ''));
      return { account: user };
    }).then((res) => {
      if (res?.account?.id) {
        const s = loadLocal();
        if (!s.users.some((u) => u.id === res.account.id)) {
          s.users.push(res.account);
        }
        s.activeUserId = res.account.id;
        saveLocal(s);
        localStorage.setItem(SESSION_KEY, String(res.account.id));
        localStorage.setItem(SESSION_EMAIL_KEY, String(res.account.email || ''));
        if (res.token) localStorage.setItem(SESSION_TOKEN_KEY, res.token);
      }
      return res;
    }),

  register: (body) =>
    request('/account/register', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const username = String(body.username || '').trim().toLowerCase();
      if (!String(body.full_name || '').trim()) throw new Error('Full name is required.');
      if (!username) throw new Error('Username is required.');
      if (!String(body.phone || '').trim()) throw new Error('Phone number is required.');
      const pw = String(body.password || '');
      if (
        pw.length < 8 ||
        !/[A-Z]/.test(pw) ||
        !/[a-z]/.test(pw) ||
        !/[0-9]/.test(pw) ||
        !/[^A-Za-z0-9]/.test(pw)
      ) {
        throw new Error(
          'Password must be at least 8 characters with uppercase, lowercase, number, and special character.'
        );
      }
      if (s.users.some((u) => u.username.toLowerCase() === username)) {
        throw new Error('Username already exists.');
      }
      const role = body.role === 'marketer' ? 'marketer' : 'user';
      const newId = Math.max(0, ...s.users.map((u) => u.id)) + 1;
      const newUser = {
        id: newId,
        username,
        full_name: String(body.full_name).trim(),
        phone: String(body.phone).trim(),
        email: String(body.email || '').trim() || null,
        account_tier: role === 'marketer' ? 'Marketer' : 'Standard',
        role,
        password: String(body.password),
        balance: 0,
        referral_code: `CHV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        total_profit: 0,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      s.users.push(newUser);
      s.activeUserId = newUser.id;
      saveLocal(s);
      localStorage.setItem(SESSION_KEY, String(newUser.id));
      localStorage.setItem(SESSION_EMAIL_KEY, String(newUser.email || ''));
      return { account: newUser };
    }).then((res) => {
      if (res?.account?.id) {
        const s = loadLocal();
        if (!s.users.some((u) => u.id === res.account.id)) {
          s.users.push(res.account);
        }
        s.activeUserId = res.account.id;
        saveLocal(s);
        localStorage.setItem(SESSION_KEY, String(res.account.id));
        localStorage.setItem(SESSION_EMAIL_KEY, String(res.account.email || ''));
        if (res.token) localStorage.setItem(SESSION_TOKEN_KEY, res.token);
      }
      return res;
    }),

  getMarkets: () => request('/markets', {}, () => loadLocal().markets),

  getTrades: (status = '') =>
    request(`/trades${status ? `?status=${encodeURIComponent(status)}` : ''}`, {}, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      const userTrades = s.trades.filter((t) => t.account_id === acc.id);
      return status ? userTrades.filter((t) => t.status === status) : userTrades;
    }),

  openTrade: (body) =>
    request('/trades', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      const stake = round2(Number(body.stake));
      if (Number.isNaN(stake) || stake < 100) throw new Error('Minimum trade stake is KSh 100.');
      if (acc.balance < stake) {
        throw new Error(`Insufficient balance (Available: KSh ${acc.balance.toFixed(2)}).`);
      }
      acc.balance = round2(acc.balance - stake);
      const id = (s.trades[0]?.id || 0) + 1;
      const trade = {
        id,
        trade_ref: `TRD-${1000 + id}`,
        account_id: acc.id,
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
      return { trade, account: acc };
    }),

  closeTrade: (id, exitPrice) =>
    request(`/trades/${id}/close`, { method: 'POST', body: JSON.stringify({ exit_price: exitPrice }) }, () => {
      const s = loadLocal();
      const trade = s.trades.find((t) => t.id === Number(id) && t.status === 'OPEN');
      if (!trade) throw new Error('Open trade not found.');
      const acc = s.users.find((u) => u.id === trade.account_id) || getActiveUser(s);
      const exit = Number(exitPrice);
      const isWin =
        (trade.direction === 'BUY' && exit > trade.entry_price) ||
        (trade.direction === 'SELL' && exit < trade.entry_price);
      const isTie = exit === trade.entry_price;
      const pnl = isTie ? 0 : isWin ? round2(trade.stake * 0.6) : -trade.stake;
      trade.exit_price = exit;
      trade.pnl = pnl;
      trade.status = 'CLOSED';
      trade.closed_at = new Date().toISOString();

      acc.balance = round2(acc.balance + trade.stake + pnl);
      acc.total_profit = round2((acc.total_profit || 0) + pnl);

      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      s.walletTransactions.unshift({
        id: txId,
        account_id: acc.id,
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
      return { trade, account: acc };
    }),

  getWalletTransactions: () =>
    request('/wallet/transactions', {}, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      return s.walletTransactions.filter((tx) => !tx.account_id || tx.account_id === acc.id);
    }),

  initiatePayheroStk: (body) =>
    request('/wallet/payhero/stk', { method: 'POST', body: JSON.stringify(body) }, () => {
      throw new Error(
        'Real PayHero M-Pesa STK Push requires the Node.js backend server with PAYHERO_BASIC_AUTH and PAYHERO_CHANNEL_ID configured.'
      );
    }),

  checkPayheroStatus: (reference, txRef) =>
    request(
      `/wallet/payhero/status?reference=${encodeURIComponent(reference)}&txRef=${encodeURIComponent(txRef || '')}`,
      {},
      () => ({ status: 'QUEUED' })
    ),

  deposit: (body) =>
    request('/wallet/deposit', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      const amount = round2(Number(body.amount));
      if (Number.isNaN(amount) || amount < 100) throw new Error('Minimum deposit is KSh 100.');
      acc.balance = round2(acc.balance + amount);
      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      const transaction = {
        id: txId,
        account_id: acc.id,
        tx_ref: `TXN-${1000 + txId}`,
        type: 'DEPOSIT',
        method: body.method || 'M-Pesa',
        phone: body.phone || acc.phone,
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
      return { transaction, account: acc };
    }),

  withdraw: (body) =>
    request('/wallet/withdraw', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      const amount = round2(Number(body.amount));
      if (Number.isNaN(amount) || amount < 500) throw new Error('Minimum withdrawal is KSh 500.');
      if (acc.balance < amount) {
        throw new Error(`Insufficient balance (Available: KSh ${acc.balance.toFixed(2)}).`);
      }
      acc.balance = round2(acc.balance - amount);
      const txId = (s.walletTransactions[0]?.id || 0) + 1;
      const transaction = {
        id: txId,
        account_id: acc.id,
        tx_ref: `TXN-${1000 + txId}`,
        type: 'WITHDRAWAL',
        method: body.method || 'M-Pesa',
        phone: body.phone || acc.phone,
        mpesa_code: null,
        amount: -amount,
        status: 'COMPLETED',
        note: `Payout to ${body.phone || acc.phone}`,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      s.walletTransactions.unshift(transaction);
      saveLocal(s);
      return { transaction, account: acc };
    }),

  getReferrals: () =>
    request('/referrals', {}, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      const isMarketer = acc.role === 'marketer';
      const tiers = [
        { tier: 'L1', label: 'Direct Referrals', rate: isMarketer ? 15 : 10 },
        { tier: 'L2', label: 'Second Tier', rate: isMarketer ? 8 : 5 },
        { tier: 'L3', label: 'Third Tier', rate: isMarketer ? 4 : 2 },
      ].map((t) => {
        const matches = s.referrals.filter((r) => r.tier === t.tier);
        return { ...t, count: matches.length, earned: matches.reduce((sum, r) => sum + r.earned_ksh, 0) };
      });
      return { referral_code: acc.referral_code, referrals: s.referrals, tiers };
    }),

  // Admin Endpoints (restricted to enrolled admin emails)
  getAdminUsers: () =>
    request('/admin/users', {}, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      if (!isAdminEmail(acc?.email)) {
        throw new Error('Admin access restricted to authorized emails.');
      }
      return s.users.map((u) => ({
        ...u,
        open_trades: s.trades.filter((t) => t.account_id === u.id && t.status === 'OPEN').length,
        total_trades: s.trades.filter((t) => t.account_id === u.id).length,
      }));
    }),

  createAdminUser: (body) =>
    request('/admin/users', { method: 'POST', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      if (!isAdminEmail(acc?.email)) {
        throw new Error('Admin access restricted to authorized emails.');
      }
      const username = String(body.username || '').trim().toLowerCase();
      if (!username) throw new Error('Username is required.');
      if (s.users.some((u) => u.username === username)) {
        throw new Error('Username already exists.');
      }
      const role = body.role === 'marketer' ? 'marketer' : 'user';
      const newId = Math.max(0, ...s.users.map((u) => u.id)) + 1;
      const newUser = {
        id: newId,
        username,
        full_name: String(body.full_name || '').trim(),
        phone: String(body.phone || '').trim(),
        email: String(body.email || '').trim() || null,
        account_tier: role === 'marketer' ? 'Marketer' : 'Standard',
        role,
        balance: Math.max(0, round2(Number(body.balance) || 0)),
        referral_code: `CHV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        total_profit: 0,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      s.users.push(newUser);
      saveLocal(s);
      return newUser;
    }),

  updateAdminUser: (id, body) =>
    request(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }, () => {
      const s = loadLocal();
      const acc = getActiveUser(s);
      if (!isAdminEmail(acc?.email)) {
        throw new Error('Admin access restricted to authorized emails.');
      }
      const user = s.users.find((u) => u.id === Number(id));
      if (!user) throw new Error('User not found.');
      const nextBalance =
        body.balance !== undefined ? round2(Number(body.balance)) : user.balance;
      if (Number.isNaN(nextBalance) || nextBalance < 0) {
        throw new Error('Balance must be 0 or greater.');
      }
      const diff = round2(nextBalance - user.balance);
      user.balance = nextBalance;
      if (body.role === 'marketer' || body.role === 'user') {
        user.role = body.role;
        user.account_tier = body.role === 'marketer' ? 'Marketer' : 'Standard';
      }
      if (diff !== 0) {
        const txId = (s.walletTransactions[0]?.id || 0) + 1;
        s.walletTransactions.unshift({
          id: txId,
          account_id: user.id,
          tx_ref: `TXN-${1000 + txId}`,
          type: diff > 0 ? 'DEPOSIT' : 'WITHDRAWAL',
          method: 'Admin',
          phone: user.phone,
          mpesa_code: null,
          amount: diff,
          status: 'COMPLETED',
          note: `Admin balance update (${diff > 0 ? '+' : ''}${diff})`,
          created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
        });
      }
      saveLocal(s);
      return user;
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
