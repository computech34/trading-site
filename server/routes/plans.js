import { Router } from 'express';
import db from '../db.js';
import { round2 } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { type = '', includeInactive = 'false' } = req.query;
  const conditions = [];
  const params = [];

  if (includeInactive !== 'true') {
    conditions.push('active = 1');
  }
  if (type === 'hotspot' || type === 'pppoe') {
    conditions.push('type = ?');
    params.push(type);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const plans = db
    .prepare(`SELECT * FROM plans ${where} ORDER BY type ASC, price ASC`)
    .all(...params);
  res.json(plans);
});

router.post('/', (req, res) => {
  const {
    name,
    type = 'hotspot',
    price,
    speed_limit = '5M/5M',
    duration_value = 1,
    duration_unit = 'hours',
    data_limit_mb = null,
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Plan name is required.' });
  }
  if (type !== 'hotspot' && type !== 'pppoe') {
    return res.status(400).json({ error: 'Plan type must be hotspot or pppoe.' });
  }
  const numPrice = Number(price);
  const numDur = Number(duration_value);
  if (Number.isNaN(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'Price must be a non-negative number.' });
  }
  if (!Number.isInteger(numDur) || numDur <= 0) {
    return res.status(400).json({ error: 'Duration must be a positive whole number.' });
  }

  const dataCap =
    data_limit_mb !== null && data_limit_mb !== '' ? Number(data_limit_mb) : null;

  const result = db
    .prepare(
      `INSERT INTO plans (name, type, price, speed_limit, duration_value, duration_unit, data_limit_mb)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      type,
      round2(numPrice),
      String(speed_limit).trim() || '5M/5M',
      numDur,
      duration_unit,
      dataCap
    );

  const created = db.prepare('SELECT * FROM plans WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Plan not found.' });

  const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  const type =
    req.body.type === 'hotspot' || req.body.type === 'pppoe' ? req.body.type : existing.type;
  const price = req.body.price !== undefined ? Number(req.body.price) : existing.price;
  const speed_limit =
    req.body.speed_limit !== undefined
      ? String(req.body.speed_limit).trim()
      : existing.speed_limit;
  const duration_value =
    req.body.duration_value !== undefined
      ? Number(req.body.duration_value)
      : existing.duration_value;
  const duration_unit = req.body.duration_unit || existing.duration_unit;
  const data_limit_mb =
    req.body.data_limit_mb !== undefined
      ? req.body.data_limit_mb === '' || req.body.data_limit_mb === null
        ? null
        : Number(req.body.data_limit_mb)
      : existing.data_limit_mb;
  const active = req.body.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;

  if (!name) return res.status(400).json({ error: 'Plan name is required.' });
  if (Number.isNaN(price) || price < 0) {
    return res.status(400).json({ error: 'Price must be non-negative.' });
  }

  db.prepare(
    `UPDATE plans
     SET name = ?, type = ?, price = ?, speed_limit = ?, duration_value = ?, duration_unit = ?, data_limit_mb = ?, active = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, type, round2(price), speed_limit, duration_value, duration_unit, data_limit_mb, active, id);

  res.json(db.prepare('SELECT * FROM plans WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Plan not found.' });

  const subRef = db.prepare('SELECT COUNT(*) AS c FROM subscribers WHERE plan_id = ?').get(id).c;
  const vRef = db.prepare('SELECT COUNT(*) AS c FROM vouchers WHERE plan_id = ?').get(id).c;

  if (subRef > 0 || vRef > 0) {
    db.prepare("UPDATE plans SET active = 0, updated_at = datetime('now') WHERE id = ?").run(id);
    return res.json({ deleted: true, soft: true });
  }

  db.prepare('DELETE FROM plans WHERE id = ?').run(id);
  res.json({ deleted: true, soft: false });
});

export default router;
