import { Router } from 'express';
import db from '../db.js';
import { addDuration, nextReceiptNumber, round2 } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { status = '', search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (status && status !== 'All') {
    conditions.push('s.status = ?');
    params.push(status.toLowerCase());
  }
  if (search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(s.full_name) LIKE ? OR LOWER(s.pppoe_username) LIKE ? OR LOWER(s.phone) LIKE ?)'
    );
    params.push(q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const subscribers = db
    .prepare(
      `SELECT s.*, p.name AS plan_name, p.price AS plan_price, p.speed_limit,
              p.duration_value, p.duration_unit, r.name AS router_name
       FROM subscribers s
       JOIN plans p ON p.id = s.plan_id
       LEFT JOIN routers r ON r.id = s.router_id
       ${where}
       ORDER BY s.id DESC`
    )
    .all(...params);

  res.json(subscribers);
});

router.post('/', (req, res) => {
  const {
    full_name,
    phone,
    email = '',
    pppoe_username,
    pppoe_password,
    plan_id,
    router_id = null,
    ip_address = '',
    mac_address = '',
    days_valid = 30,
  } = req.body;

  if (!full_name || !String(full_name).trim()) {
    return res.status(400).json({ error: 'Subscriber full name is required.' });
  }
  if (!phone || !String(phone).trim()) {
    return res.status(400).json({ error: 'Phone number is required.' });
  }
  if (!pppoe_username || !String(pppoe_username).trim()) {
    return res.status(400).json({ error: 'PPPoE username is required.' });
  }
  if (!pppoe_password || !String(pppoe_password).trim()) {
    return res.status(400).json({ error: 'PPPoE password is required.' });
  }

  const plan = db
    .prepare("SELECT * FROM plans WHERE id = ? AND type = 'pppoe'")
    .get(Number(plan_id));
  if (!plan) return res.status(404).json({ error: 'Selected PPPoE plan not found.' });

  const expiresAt = addDuration(new Date(), Number(days_valid) || 30, 'days');

  try {
    const resIns = db
      .prepare(
        `INSERT INTO subscribers (
          full_name, phone, email, pppoe_username, pppoe_password,
          plan_id, router_id, ip_address, mac_address, status, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
      )
      .run(
        String(full_name).trim(),
        String(phone).trim(),
        String(email).trim() || null,
        String(pppoe_username).trim().toLowerCase(),
        String(pppoe_password).trim(),
        plan.id,
        router_id ? Number(router_id) : null,
        String(ip_address).trim() || null,
        String(mac_address).trim() || null,
        expiresAt
      );

    const created = db
      .prepare(
        `SELECT s.*, p.name AS plan_name, p.price AS plan_price, p.speed_limit,
                p.duration_value, p.duration_unit, r.name AS router_name
         FROM subscribers s
         JOIN plans p ON p.id = s.plan_id
         LEFT JOIN routers r ON r.id = s.router_id
         WHERE s.id = ?`
      )
      .get(resIns.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'PPPoE username already exists.' });
    }
    res.status(500).json({ error: err.message || 'Failed to create subscriber.' });
  }
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM subscribers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Subscriber not found.' });

  const full_name =
    req.body.full_name !== undefined ? String(req.body.full_name).trim() : existing.full_name;
  const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : existing.phone;
  const email = req.body.email !== undefined ? String(req.body.email).trim() || null : existing.email;
  const pppoe_username =
    req.body.pppoe_username !== undefined
      ? String(req.body.pppoe_username).trim().toLowerCase()
      : existing.pppoe_username;
  const pppoe_password =
    req.body.pppoe_password !== undefined
      ? String(req.body.pppoe_password).trim()
      : existing.pppoe_password;
  const plan_id = req.body.plan_id !== undefined ? Number(req.body.plan_id) : existing.plan_id;
  const router_id =
    req.body.router_id !== undefined
      ? req.body.router_id
        ? Number(req.body.router_id)
        : null
      : existing.router_id;
  const ip_address =
    req.body.ip_address !== undefined
      ? String(req.body.ip_address).trim() || null
      : existing.ip_address;
  const mac_address =
    req.body.mac_address !== undefined
      ? String(req.body.mac_address).trim() || null
      : existing.mac_address;
  const status = req.body.status || existing.status;

  try {
    db.prepare(
      `UPDATE subscribers
       SET full_name = ?, phone = ?, email = ?, pppoe_username = ?, pppoe_password = ?,
           plan_id = ?, router_id = ?, ip_address = ?, mac_address = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      full_name,
      phone,
      email,
      pppoe_username,
      pppoe_password,
      plan_id,
      router_id,
      ip_address,
      mac_address,
      status,
      id
    );

    const updated = db
      .prepare(
        `SELECT s.*, p.name AS plan_name, p.price AS plan_price, p.speed_limit,
                p.duration_value, p.duration_unit, r.name AS router_name
         FROM subscribers s
         JOIN plans p ON p.id = s.plan_id
         LEFT JOIN routers r ON r.id = s.router_id
         WHERE s.id = ?`
      )
      .get(id);
    res.json(updated);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'PPPoE username already exists.' });
    }
    res.status(500).json({ error: 'Failed to update subscriber.' });
  }
});

router.post('/:id/renew', (req, res) => {
  const id = Number(req.params.id);
  const {
    cycles = 1,
    paymentMethod = 'M-Pesa',
    mpesaCode = '',
    discountAmount = 0,
    taxRate = 0,
    amountTendered = null,
  } = req.body;

  const numCycles = Number(cycles);
  if (!Number.isInteger(numCycles) || numCycles < 1 || numCycles > 24) {
    return res.status(400).json({ error: 'Renewal cycles must be between 1 and 24.' });
  }

  db.exec('BEGIN');
  try {
    const sub = db
      .prepare(
        `SELECT s.*, p.name AS plan_name, p.price AS plan_price, p.duration_value, p.duration_unit
         FROM subscribers s
         JOIN plans p ON p.id = s.plan_id
         WHERE s.id = ?`
      )
      .get(id);
    if (!sub) throw new Error('Subscriber not found.');

    const now = new Date();
    const currentExp = new Date(sub.expires_at);
    const baseDate = currentExp > now ? currentExp : now;
    const newExpiry = addDuration(baseDate, sub.duration_value * numCycles, sub.duration_unit);

    db.prepare(
      "UPDATE subscribers SET status = 'active', expires_at = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(newExpiry, id);

    const subtotal = round2(sub.plan_price * numCycles);
    const disc = Math.min(subtotal, Math.max(0, round2(Number(discountAmount) || 0)));
    const taxable = round2(subtotal - disc);
    const taxPct = Math.max(0, Number(taxRate) || 0);
    const taxAmt = round2(taxable * (taxPct / 100));
    const total = round2(taxable + taxAmt);

    let tendered = amountTendered !== null && amountTendered !== '' ? Number(amountTendered) : total;
    let changeDue = 0;
    if (paymentMethod === 'Cash') {
      if (tendered < total) throw new Error('Cash tendered is less than total.');
      changeDue = round2(tendered - total);
    } else {
      tendered = total;
    }

    const receiptNumber = nextReceiptNumber();
    const txRes = db
      .prepare(
        `INSERT INTO transactions (
          receipt_number, category, customer_name, customer_phone, plan_name,
          reference_code, subtotal, discount_amount, tax_rate, tax_amount, total,
          payment_method, mpesa_code, amount_tendered, change_due
        ) VALUES (?, 'pppoe', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        receiptNumber,
        sub.full_name,
        sub.phone,
        `${sub.plan_name} (${numCycles}x)`,
        sub.pppoe_username,
        subtotal,
        disc,
        taxPct,
        taxAmt,
        total,
        paymentMethod,
        String(mpesaCode).trim().toUpperCase() || null,
        tendered,
        changeDue
      );

    db.exec('COMMIT');

    const updatedSub = db
      .prepare(
        `SELECT s.*, p.name AS plan_name, p.price AS plan_price, p.speed_limit,
                p.duration_value, p.duration_unit, r.name AS router_name
         FROM subscribers s
         JOIN plans p ON p.id = s.plan_id
         LEFT JOIN routers r ON r.id = s.router_id
         WHERE s.id = ?`
      )
      .get(id);
    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txRes.lastInsertRowid);
    res.status(201).json({ subscriber: updatedSub, transaction });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to renew subscription.' });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM subscribers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Subscriber not found.' });
  db.prepare('DELETE FROM subscribers WHERE id = ?').run(id);
  res.json({ deleted: true });
});

export default router;
