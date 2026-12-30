import { Router } from 'express';
import db from '../db.js';
import { getPrimaryAccount, nextRef, round2 } from '../utils.js';

const router = Router();

router.get('/transactions', (_req, res) => {
  const account = getPrimaryAccount();
  const rows = db
    .prepare(
      'SELECT * FROM wallet_transactions WHERE account_id = ? ORDER BY id DESC LIMIT 200'
    )
    .all(account.id);
  res.json(rows);
});

router.post('/deposit', (req, res) => {
  const { amount, method = 'M-Pesa', phone = '', mpesa_code = '' } = req.body;
  const numAmount = round2(Number(amount));

  if (Number.isNaN(numAmount) || numAmount < 100) {
    return res.status(400).json({ error: 'Minimum deposit is KSh 100.' });
  }

  db.exec('BEGIN');
  try {
    const account = getPrimaryAccount();
    db.prepare(
      "UPDATE trading_accounts SET balance = balance + ?, updated_at = datetime('now') WHERE id = ?"
    ).run(numAmount, account.id);

    const txRef = nextRef('TXN', 'wallet_transactions');
    const code =
      String(mpesa_code).trim().toUpperCase() ||
      (method === 'M-Pesa' ? `UBK${Math.random().toString(36).slice(2, 9).toUpperCase()}` : null);

    const ins = db
      .prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, mpesa_code, amount, status, note)
         VALUES (?, ?, 'DEPOSIT', ?, ?, ?, ?, 'COMPLETED', ?)`
      )
      .run(
        txRef,
        account.id,
        method,
        String(phone).trim() || account.phone,
        code,
        numAmount,
        `${method} Wallet Deposit`
      );

    db.exec('COMMIT');

    const transaction = db
      .prepare('SELECT * FROM wallet_transactions WHERE id = ?')
      .get(ins.lastInsertRowid);
    res.status(201).json({ transaction, account: getPrimaryAccount() });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Deposit failed.' });
  }
});

router.post('/withdraw', (req, res) => {
  const { amount, method = 'M-Pesa', phone = '' } = req.body;
  const numAmount = round2(Number(amount));

  if (Number.isNaN(numAmount) || numAmount < 500) {
    return res.status(400).json({ error: 'Minimum withdrawal is KSh 500.' });
  }

  db.exec('BEGIN');
  try {
    const account = getPrimaryAccount();
    if (account.balance < numAmount) {
      throw new Error(`Insufficient balance (Available: KSh ${account.balance.toFixed(2)}).`);
    }

    db.prepare(
      "UPDATE trading_accounts SET balance = balance - ?, updated_at = datetime('now') WHERE id = ?"
    ).run(numAmount, account.id);

    const txRef = nextRef('TXN', 'wallet_transactions');
    const ins = db
      .prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, amount, status, note)
         VALUES (?, ?, 'WITHDRAWAL', ?, ?, ?, 'COMPLETED', ?)`
      )
      .run(
        txRef,
        account.id,
        method,
        String(phone).trim() || account.phone,
        -numAmount,
        `Payout to ${String(phone).trim() || account.phone}`
      );

    db.exec('COMMIT');

    const transaction = db
      .prepare('SELECT * FROM wallet_transactions WHERE id = ?')
      .get(ins.lastInsertRowid);
    res.status(201).json({ transaction, account: getPrimaryAccount() });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Withdrawal failed.' });
  }
});

export default router;
