import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const { category = '', search = '' } = req.query;
  const conditions = ['active = 1'];
  const params = [];

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push('(LOWER(symbol) LIKE ? OR LOWER(name) LIKE ?)');
    params.push(q, q);
  }

  const markets = db
    .prepare(`SELECT * FROM markets WHERE ${conditions.join(' AND ')} ORDER BY id ASC`)
    .all(...params);
  res.json(markets);
});

export default router;
