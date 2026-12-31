import { Router } from 'express';
import db from '../db.js';
import { getAccountFromReq } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const account = getAccountFromReq(req);
  if (!account) return res.status(401).json({ error: 'Authentication required.' });

  const referrals = db
    .prepare('SELECT * FROM referrals WHERE account_id = ? ORDER BY id DESC')
    .all(account.id);

  const isMarketer = account.role === 'marketer';
  const tiers = [
    { tier: 'L1', label: 'Direct Referrals', rate: isMarketer ? 15 : 10 },
    { tier: 'L2', label: 'Second Tier', rate: isMarketer ? 8 : 5 },
    { tier: 'L3', label: 'Third Tier', rate: isMarketer ? 4 : 2 },
  ].map((t) => {
    const matches = referrals.filter((r) => r.tier === t.tier);
    return {
      ...t,
      count: matches.length,
      earned: matches.reduce((s, r) => s + r.earned_ksh, 0),
    };
  });

  res.json({ referral_code: account.referral_code, referrals, tiers });
});

export default router;
