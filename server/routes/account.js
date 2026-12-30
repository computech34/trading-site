import { Router } from 'express';
import db from '../db.js';
import { getPrimaryAccount } from '../utils.js';

const router = Router();

router.get('/', (_req, res) => {
  const account = getPrimaryAccount();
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
    ...account,
    open_trades: openStats.open_count || 0,
    locked_margin: openStats.locked_margin || 0,
    referral_count: refStats.referral_count || 0,
    referral_earnings: refStats.referral_earnings || 0,
  });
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

  res.json(getPrimaryAccount());
});

export default router;
