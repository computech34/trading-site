import { Router } from 'express';
import db from '../db.js';
import { getPrimaryAccount } from '../utils.js';

const router = Router();

function sanitizeAccount(acc) {
  if (!acc) return null;
  const { password: _pw, ...safe } = acc;
  return safe;
}

router.get('/', (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  const headerEmail = String(req.headers['x-user-email'] || '').trim().toLowerCase();
  const account = userId
    ? db.prepare('SELECT * FROM trading_accounts WHERE id = ?').get(userId)
    : headerEmail
    ? db.prepare('SELECT * FROM trading_accounts WHERE LOWER(email) = ? LIMIT 1').get(headerEmail) || getPrimaryAccount()
    : getPrimaryAccount();
  if (!account) return res.status(404).json({ error: 'Account not found.' });

  const openStats = db
    .prepare(
      "SELECT COUNT(*) AS open_count, COALESCE(SUM(stake), 0) AS locked_margin FROM trades WHERE account_id = ? AND status = 'OPEN'"
    )
    .get(account.id);

  const refStats = db
    .prepare(
      'SELECT COUNT(*) AS referral_count, COALESCE(SUM(earned_ksh), 0) AS referral_earnings FROM referrals WHERE account_id = ?'
    )
    .get(account.id);

  res.json({
    ...sanitizeAccount(account),
    open_trades: openStats.open_count || 0,
    locked_margin: openStats.locked_margin || 0,
    referral_count: refStats.referral_count || 0,
    referral_earnings: refStats.referral_earnings || 0,
  });
});

router.post('/login', (req, res) => {
  const { username = '', password = '' } = req.body;
  const identifier = String(username).trim().toLowerCase();
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username/phone and password are required.' });
  }

  const acc = db
    .prepare(
      'SELECT * FROM trading_accounts WHERE LOWER(email) = ? OR LOWER(username) = ? OR phone = ? LIMIT 1'
    )
    .get(identifier, identifier, identifier);

  if (!acc || acc.password !== String(password)) {
    return res.status(401).json({ error: 'Invalid username/phone or password.' });
  }

  res.json({ account: sanitizeAccount(acc) });
});

router.post('/register', (req, res) => {
  const {
    full_name = '',
    username = '',
    phone = '',
    email = '',
    password = '',
    role = 'user',
  } = req.body;

  if (!String(full_name).trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!String(username).trim()) {
    return res.status(400).json({ error: 'Username is required.' });
  }
  if (!String(phone).trim()) {
    return res.status(400).json({ error: 'Phone number is required.' });
  }
  const pw = String(password || '');
  if (
    pw.length < 8 ||
    !/[A-Z]/.test(pw) ||
    !/[a-z]/.test(pw) ||
    !/[0-9]/.test(pw) ||
    !/[^A-Za-z0-9]/.test(pw)
  ) {
    return res.status(400).json({
      error:
        'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
    });
  }

  const cleanRole = role === 'marketer' ? 'marketer' : 'user';
  const refCode = `CHV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  try {
    const ins = db
      .prepare(
        `INSERT INTO trading_accounts (username, full_name, phone, email, account_tier, role, password, balance, referral_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(
        String(username).trim().toLowerCase(),
        String(full_name).trim(),
        String(phone).trim(),
        String(email).trim() || null,
        cleanRole === 'marketer' ? 'Marketer' : 'Standard',
        cleanRole,
        String(password),
        refCode
      );
    const created = db
      .prepare('SELECT * FROM trading_accounts WHERE id = ?')
      .get(ins.lastInsertRowid);
    res.status(201).json({ account: sanitizeAccount(created) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Username already exists.' });
    }
    res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

router.put('/', (req, res) => {
  const account = getPrimaryAccount();
  if (!account) return res.status(404).json({ error: 'Account not found.' });

  const full_name =
    req.body.full_name !== undefined ? String(req.body.full_name).trim() : account.full_name;
  const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : account.phone;
  const email = req.body.email !== undefined ? String(req.body.email).trim() : account.email;

  db.prepare(
    "UPDATE trading_accounts SET full_name = ?, phone = ?, email = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(full_name, phone, email, account.id);

  res.json(sanitizeAccount(getPrimaryAccount()));
});

export default router;
