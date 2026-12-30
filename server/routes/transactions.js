import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const { search = '', category = '' } = req.query;
  const conditions = [];
  const params = [];

  if (category === 'hotspot' || category === 'pppoe') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(receipt_number) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(COALESCE(reference_code, "")) LIKE ? OR LOWER(COALESCE(mpesa_code, "")) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const transactions = db
    .prepare(`SELECT * FROM transactions ${where} ORDER BY id DESC LIMIT 250`)
    .all(...params);

  const txStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_count,
         COALESCE(SUM(total), 0) AS total_sales,
         COALESCE(SUM(CASE WHEN date(created_at) = date('now') THEN total ELSE 0 END), 0) AS today_sales,
         SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) AS today_count
       FROM transactions`
    )
    .get();

  const subStats = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_pppoe,
         SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_pppoe
       FROM subscribers`
    )
    .get();

  const voucherStats = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'unused' THEN 1 ELSE 0 END) AS unused_vouchers,
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_vouchers
       FROM vouchers`
    )
    .get();

  res.json({
    transactions,
    summary: {
      total_count: txStats.total_count || 0,
      total_sales: txStats.total_sales || 0,
      today_sales: txStats.today_sales || 0,
      today_count: txStats.today_count || 0,
      active_pppoe: subStats.active_pppoe || 0,
      expired_pppoe: subStats.expired_pppoe || 0,
      unused_vouchers: voucherStats.unused_vouchers || 0,
      active_vouchers: voucherStats.active_vouchers || 0,
    },
  });
});

router.get('/:id', (req, res) => {
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(Number(req.params.id));
  if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
  res.json(tx);
});

export default router;
