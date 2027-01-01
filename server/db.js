import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.resolve(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'billing.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS trading_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    account_tier TEXT NOT NULL DEFAULT 'Standard',
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'marketer', 'admin')),
    password TEXT NOT NULL DEFAULT '123456',
    balance REAL NOT NULL DEFAULT 0 CHECK(balance >= 0),
    referral_code TEXT NOT NULL UNIQUE,
    total_profit REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS markets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('Forex', 'Crypto', 'Commodities', 'Indices')),
    price REAL NOT NULL,
    change_24h REAL NOT NULL DEFAULT 0,
    spread REAL NOT NULL DEFAULT 0.0002,
    min_stake REAL NOT NULL DEFAULT 100,
    max_leverage INTEGER NOT NULL DEFAULT 50,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trade_ref TEXT NOT NULL UNIQUE,
    account_id INTEGER NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    direction TEXT NOT NULL CHECK(direction IN ('BUY', 'SELL')),
    stake REAL NOT NULL CHECK(stake >= 100),
    leverage INTEGER NOT NULL DEFAULT 10,
    entry_price REAL NOT NULL,
    exit_price REAL,
    stop_loss REAL,
    take_profit REAL,
    pnl REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN', 'CLOSED')),
    opened_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS wallet_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_ref TEXT NOT NULL UNIQUE,
    account_id INTEGER NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK(type IN ('DEPOSIT', 'WITHDRAWAL', 'TRADE_PNL', 'REFERRAL')),
    method TEXT NOT NULL DEFAULT 'M-Pesa',
    phone TEXT,
    mpesa_code TEXT,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK(status IN ('PENDING', 'COMPLETED', 'FAILED')),
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    referred_name TEXT NOT NULL,
    referred_phone TEXT NOT NULL,
    tier TEXT NOT NULL CHECK(tier IN ('L1', 'L2', 'L3')),
    commission_rate REAL NOT NULL,
    volume_ksh REAL NOT NULL DEFAULT 0,
    earned_ksh REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL UNIQUE,
    transaction_id TEXT NOT NULL,
    account_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    stage TEXT NOT NULL,
    http_status INTEGER,
    attempts INTEGER NOT NULL DEFAULT 0,
    delivered INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Migrate existing trading_accounts table if created before role/password were added
const cols = db.prepare('PRAGMA table_info(trading_accounts)').all().map((c) => c.name);
if (!cols.includes('role')) {
  db.exec("ALTER TABLE trading_accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
}
if (!cols.includes('password')) {
  db.exec("ALTER TABLE trading_accounts ADD COLUMN password TEXT NOT NULL DEFAULT '123456'");
}

// Ensure enrolled admin emails always exist
for (const adm of [
  ['mutwirielias', 'Elias Mutwiri', '0700000001', 'mutwirielias143@gmail.com', 'CHV-ADM1'],
  ['shifymast', 'Shify Mast', '0700000002', 'shifymast36@gmail.com', 'CHV-ADM2'],
]) {
  const exists = db
    .prepare('SELECT 1 FROM trading_accounts WHERE LOWER(email) = ?')
    .get(adm[3]);
  if (!exists) {
    db.prepare(
      `INSERT INTO trading_accounts (username, full_name, phone, email, account_tier, role, password, balance, referral_code)
       VALUES (?, ?, ?, ?, 'Admin', 'admin', '123456', 0, ?)`
    ).run(...adm);
  }
}

// Ensure seeded accounts without completed PayHero deposits start at KSh 0.00
db.exec(`
  UPDATE trading_accounts
  SET balance = 0, total_profit = 0
  WHERE username IN ('trader.ke', 'dennis.mkt', 'grace.m', 'kevin.mkt', 'mutwirielias', 'shifymast')
    AND id NOT IN (
      SELECT DISTINCT account_id FROM wallet_transactions
      WHERE method = 'PayHero M-Pesa' AND status = 'COMPLETED'
    )
    AND id NOT IN (
      SELECT DISTINCT account_id FROM wallet_transactions
      WHERE method = 'Admin' AND status = 'COMPLETED'
    );
`);

const { count: accCount } = db.prepare('SELECT COUNT(*) AS count FROM trading_accounts').get();
if (accCount === 0) {
  const insAcc = db.prepare(
    `INSERT INTO trading_accounts (username, full_name, phone, email, account_tier, role, balance, referral_code, total_profit)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insAcc.run('trader.ke', 'Alex Kamau', '0712345678', 'alex@chartovia.com', 'Pro VIP', 'user', 0, 'CHV-7821', 0);
  insAcc.run('dennis.mkt', 'Dennis Kiprop', '0722110099', 'dennis@chartovia.com', 'Marketer', 'marketer', 0, 'CHV-MKT1', 0);
  insAcc.run('grace.m', 'Grace Mutua', '0733445566', 'grace@chartovia.com', 'Standard', 'user', 0, 'CHV-3310', 0);
  insAcc.run('kevin.mkt', 'Kevin Otieno', '0711998877', 'kevin@chartovia.com', 'Marketer', 'marketer', 0, 'CHV-MKT2', 0);
  insAcc.run('mutwirielias', 'Elias Mutwiri', '0700000001', 'mutwirielias143@gmail.com', 'Admin', 'admin', 0, 'CHV-ADM1', 0);
  insAcc.run('shifymast', 'Shify Mast', '0700000002', 'shifymast36@gmail.com', 'Admin', 'admin', 0, 'CHV-ADM2', 0);
}

const { count: mktCount } = db.prepare('SELECT COUNT(*) AS count FROM markets').get();
if (mktCount === 0) {
  const seedMarkets = [
    ['EUR/USD', 'Euro / US Dollar', 'Forex', 1.0842, 0.42, 0.0002, 100, 50],
    ['GBP/USD', 'British Pound / US Dollar', 'Forex', 1.2695, -0.18, 0.0003, 100, 50],
    ['USD/KES', 'US Dollar / Kenyan Shilling', 'Forex', 129.45, 0.12, 0.15, 100, 20],
    ['USD/JPY', 'US Dollar / Japanese Yen', 'Forex', 156.82, 0.65, 0.02, 100, 50],
    ['BTC/USD', 'Bitcoin / US Dollar', 'Crypto', 94250.0, 2.34, 15.0, 100, 20],
    ['ETH/USD', 'Ethereum / US Dollar', 'Crypto', 3412.5, 1.85, 1.2, 100, 20],
    ['XAU/USD', 'Gold Spot / US Dollar', 'Commodities', 2648.3, 0.74, 0.35, 100, 30],
    ['NAS100', 'US Tech 100 Index', 'Indices', 21340.0, 1.12, 1.5, 100, 30],
  ];
  const insertMkt = db.prepare(
    `INSERT INTO markets (symbol, name, category, price, change_24h, spread, min_stake, max_leverage)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const row of seedMarkets) {
    insertMkt.run(...row);
  }
}

const { count: txCount } = db.prepare('SELECT COUNT(*) AS count FROM wallet_transactions').get();
if (txCount === 0) {
  const acc = db.prepare('SELECT id FROM trading_accounts LIMIT 1').get();
  if (acc) {
    const insTx = db.prepare(
      `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, mpesa_code, amount, status, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`
    );
    insTx.run('TXN-1001', acc.id, 'DEPOSIT', 'M-Pesa', '0712345678', 'UBK4M92X1A', 20000, 'Initial M-Pesa funding');
    insTx.run('TXN-1002', acc.id, 'TRADE_PNL', 'Trading', null, null, 4350, 'Closed EUR/USD BUY profit');
    insTx.run('TXN-1003', acc.id, 'REFERRAL', 'Affiliate', null, null, 650, 'L1 Referral Commission');
  }
}

const { count: refCount } = db.prepare('SELECT COUNT(*) AS count FROM referrals').get();
if (refCount === 0) {
  const acc = db.prepare('SELECT id FROM trading_accounts LIMIT 1').get();
  if (acc) {
    const insRef = db.prepare(
      `INSERT INTO referrals (account_id, referred_name, referred_phone, tier, commission_rate, volume_ksh, earned_ksh)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insRef.run(acc.id, 'Dennis Kiprop', '0722110099', 'L1', 10, 4500, 450);
    insRef.run(acc.id, 'Grace Mutua', '0733445566', 'L2', 5, 4000, 200);
    insRef.run(acc.id, 'Kevin Otieno', '0711998877', 'L3', 2, 2500, 50);
  }
}

export default db;
