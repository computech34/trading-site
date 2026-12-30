import { Router } from 'express';
import db from '../db.js';
import { addDuration, generateVoucherCode, nextReceiptNumber, round2 } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { status = '', search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status.toLowerCase());
  }
  if (search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push('(LOWER(code) LIKE ? OR LOWER(plan_name) LIKE ? OR LOWER(COALESCE(customer_phone, "")) LIKE ?)');
    params.push(q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const vouchers = db
    .prepare(`SELECT * FROM vouchers ${where} ORDER BY id DESC LIMIT 300`)
    .all(...params);
  res.json(vouchers);
});

router.post('/generate', (req, res) => {
  const { planId, count = 5 } = req.body;
  const qty = Number(count);
  if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
    return res.status(400).json({ error: 'Batch count must be between 1 and 100.' });
  }

  const plan = db
    .prepare("SELECT * FROM plans WHERE id = ? AND type = 'hotspot' AND active = 1")
    .get(Number(planId));
  if (!plan) {
    return res.status(404).json({ error: 'Active Hotspot plan not found.' });
  }

  const insert = db.prepare(
    `INSERT INTO vouchers (code, plan_id, plan_name, speed_limit, duration_value, duration_unit, price, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'unused')`
  );

  const created = [];
  db.exec('BEGIN');
  try {
    for (let i = 0; i < qty; i++) {
      let code = generateVoucherCode();
      while (db.prepare('SELECT 1 FROM vouchers WHERE code = ?').get(code)) {
        code = generateVoucherCode();
      }
      const resInsert = insert.run(
        code,
        plan.id,
        plan.name,
        plan.speed_limit,
        plan.duration_value,
        plan.duration_unit,
        plan.price
      );
      created.push(db.prepare('SELECT * FROM vouchers WHERE id = ?').get(resInsert.lastInsertRowid));
    }
    db.exec('COMMIT');
    res.status(201).json(created);
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message || 'Failed to generate vouchers.' });
  }
});

router.post('/sell', (req, res) => {
  const {
    planId,
    voucherId = null,
    customerName = 'Hotspot Guest',
    customerPhone = '',
    paymentMethod = 'M-Pesa',
    mpesaCode = '',
    discountAmount = 0,
    taxRate = 0,
    amountTendered = null,
  } = req.body;

  db.exec('BEGIN');
  try {
    let voucher;
    if (voucherId) {
      voucher = db.prepare("SELECT * FROM vouchers WHERE id = ? AND status = 'unused'").get(Number(voucherId));
      if (!voucher) throw new Error('Selected voucher is not available.');
    } else {
      const plan = db
        .prepare("SELECT * FROM plans WHERE id = ? AND type = 'hotspot' AND active = 1")
        .get(Number(planId));
      if (!plan) throw new Error('Active Hotspot plan not found.');

      let code = generateVoucherCode();
      while (db.prepare('SELECT 1 FROM vouchers WHERE code = ?').get(code)) {
        code = generateVoucherCode();
      }
      const ins = db
        .prepare(
          `INSERT INTO vouchers (code, plan_id, plan_name, speed_limit, duration_value, duration_unit, price, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'unused')`
        )
        .run(code, plan.id, plan.name, plan.speed_limit, plan.duration_value, plan.duration_unit, plan.price);
      voucher = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(ins.lastInsertRowid);
    }

    const now = new Date();
    const expiresAt = addDuration(now, voucher.duration_value, voucher.duration_unit);

    db.prepare(
      `UPDATE vouchers
       SET status = 'active', customer_phone = ?, activated_at = ?, expires_at = ?
       WHERE id = ?`
    ).run(String(customerPhone).trim() || null, now.toISOString(), expiresAt, voucher.id);

    const subtotal = round2(voucher.price);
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
        ) VALUES (?, 'hotspot', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        receiptNumber,
        String(customerName).trim() || 'Hotspot Guest',
        String(customerPhone).trim() || null,
        voucher.plan_name,
        voucher.code,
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

    const updatedVoucher = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucher.id);
    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txRes.lastInsertRowid);
    res.status(201).json({ voucher: updatedVoucher, transaction });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to sell voucher.' });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const v = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
  if (!v) return res.status(404).json({ error: 'Voucher not found.' });
  db.prepare('DELETE FROM vouchers WHERE id = ?').run(id);
  res.json({ deleted: true });
});

export default router;
