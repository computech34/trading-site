import { Router } from 'express';
import db from '../db.js';
import { getAccountFromReq, nextRef, round2 } from '../utils.js';

const router = Router();
const ADMIN_EMAILS = new Set([
  'mutwirielias143@gmail.com',
  'shifymast36@gmail.com',
]);

router.use((req, res, next) => {
  const caller = getAccountFromReq(req);
  const callerEmail = String(caller?.email || '').trim().toLowerCase();
  if (!caller || caller.role !== 'admin' || !ADMIN_EMAILS.has(callerEmail)) {
    return res.status(403).json({ error: 'Admin access restricted to authorized emails.' });
  }
  next();
});

router.get('/users', (_req, res) => {
  const users = db
    .prepare(
      `SELECT a.*,
              (SELECT COUNT(*) FROM trades t WHERE t.account_id = a.id AND t.status = 'OPEN') AS open_trades,
              (SELECT COUNT(*) FROM trades t WHERE t.account_id = a.id) AS total_trades
       FROM trading_accounts a
       ORDER BY a.id ASC`
    )
    .all();
  res.json(users);
});

router.post('/users', (req, res) => {
  const {
    full_name,
    username,
    phone,
    email = '',
    role = 'user',
    balance = 0,
  } = req.body;

  if (!full_name || !String(full_name).trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!username || !String(username).trim()) {
    return res.status(400).json({ error: 'Username is required.' });
  }
  if (!phone || !String(phone).trim()) {
    return res.status(400).json({ error: 'Phone number is required.' });
  }

  const cleanRole = role === 'marketer' ? 'marketer' : 'user';
  const numBalance = Math.max(0, round2(Number(balance) || 0));
  const refCode = `CHV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  try {
    const ins = db
      .prepare(
        `INSERT INTO trading_accounts (username, full_name, phone, email, account_tier, role, balance, referral_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(username).trim().toLowerCase(),
        String(full_name).trim(),
        String(phone).trim(),
        String(email).trim() || null,
        cleanRole === 'marketer' ? 'Marketer' : 'Standard',
        cleanRole,
        numBalance,
        refCode
      );
    const created = db
      .prepare('SELECT * FROM trading_accounts WHERE id = ?')
      .get(ins.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Username already exists.' });
    }
    res.status(500).json({ error: err.message || 'Failed to create user.' });
  }
});

router.put('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM trading_accounts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'User not found.' });

  const nextBalance =
    req.body.balance !== undefined ? round2(Number(req.body.balance)) : existing.balance;
  if (Number.isNaN(nextBalance) || nextBalance < 0) {
    return res.status(400).json({ error: 'Balance must be 0 or greater.' });
  }

  const nextRole =
    req.body.role === 'marketer' || req.body.role === 'user' ? req.body.role : existing.role;
  const nextTier = nextRole === 'marketer' ? 'Marketer' : 'Standard';

  db.exec('BEGIN');
  try {
    db.prepare(
      "UPDATE trading_accounts SET balance = ?, role = ?, account_tier = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextBalance, nextRole, nextTier, id);

    const diff = round2(nextBalance - existing.balance);
    if (diff !== 0) {
      const txRef = nextRef('TXN', 'wallet_transactions');
      db.prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, amount, status, note)
         VALUES (?, ?, ?, 'Admin', ?, 'COMPLETED', ?)`
      ).run(
        txRef,
        id,
        diff > 0 ? 'DEPOSIT' : 'WITHDRAWAL',
        diff,
        `Admin balance adjustment (${diff > 0 ? '+' : ''}${diff})`
      );
    }

    db.exec('COMMIT');
    const updated = db.prepare('SELECT * FROM trading_accounts WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to update user.' });
  }
});

export default router;
