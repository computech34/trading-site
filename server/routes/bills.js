import { Router } from 'express';
import db from '../db.js';

const router = Router();
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

router.get('/', (req, res) => {
  const { search = '' } = req.query;
  const q = search.trim().toLowerCase();

  const bills = q
    ? db
        .prepare(
          `SELECT b.*,
                  (SELECT COALESCE(SUM(quantity), 0) FROM bill_items WHERE bill_id = b.id) AS item_count
           FROM bills b
           WHERE LOWER(b.bill_number) LIKE ? OR LOWER(b.customer_name) LIKE ?
           ORDER BY b.id DESC
           LIMIT 200`
        )
        .all(`%${q}%`, `%${q}%`)
    : db
        .prepare(
          `SELECT b.*,
                  (SELECT COALESCE(SUM(quantity), 0) FROM bill_items WHERE bill_id = b.id) AS item_count
           FROM bills b
           ORDER BY b.id DESC
           LIMIT 200`
        )
        .all();

  const summary = db
    .prepare(
      `SELECT
         COUNT(*) AS total_bills,
         COALESCE(SUM(total), 0) AS total_sales,
         COALESCE(SUM(CASE WHEN date(created_at) = date('now') THEN total ELSE 0 END), 0) AS today_sales,
         SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) AS today_bills
       FROM bills`
    )
    .get();

  res.json({ bills, summary });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(id);
  if (!bill) {
    return res.status(404).json({ error: 'Bill not found.' });
  }
  const items = db.prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY id ASC').all(id);
  res.json({ ...bill, items });
});

router.post('/', (req, res) => {
  const {
    items,
    customerName = 'Walk-in Customer',
    discountType = 'percent',
    discountValue = 0,
    taxRate = 0,
    paymentMethod = 'Cash',
    amountTendered = null,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'At least one item is required to create a bill.' });
  }

  const discType = discountType === 'fixed' ? 'fixed' : 'percent';
  const discVal = Math.max(0, Number(discountValue) || 0);
  const taxPct = Math.max(0, Number(taxRate) || 0);

  db.exec('BEGIN');
  try {
    const resolvedItems = [];
    let subtotal = 0;

    const getProduct = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1');
    const decrementStock = db.prepare(
      "UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?"
    );

    for (const entry of items) {
      const productId = Number(entry.productId);
      const quantity = Number(entry.quantity);

      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new Error('Item quantity must be a positive whole number.');
      }

      const product = getProduct.get(productId);
      if (!product) {
        throw new Error(`Product #${productId} was not found or is inactive.`);
      }
      if (product.stock < quantity) {
        throw new Error(
          `Insufficient stock for "${product.name}" (available: ${product.stock}, requested: ${quantity}).`
        );
      }

      const updateResult = decrementStock.run(quantity, productId, quantity);
      if (updateResult.changes === 0) {
        throw new Error(`Insufficient stock for "${product.name}".`);
      }

      const lineTotal = round2(product.price * quantity);
      subtotal = round2(subtotal + lineTotal);

      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unitPrice: product.price,
        quantity,
        lineTotal,
      });
    }

    const rawDiscount =
      discType === 'percent' ? round2(subtotal * (Math.min(discVal, 100) / 100)) : round2(discVal);
    const discountAmount = Math.min(subtotal, rawDiscount);
    const taxableAmount = round2(subtotal - discountAmount);
    const taxAmount = round2(taxableAmount * (taxPct / 100));
    const total = round2(taxableAmount + taxAmount);

    let tendered = amountTendered !== null && amountTendered !== '' ? Number(amountTendered) : null;
    let changeDue = 0;
    if (paymentMethod === 'Cash' && tendered !== null && !Number.isNaN(tendered)) {
      if (tendered < total) {
        throw new Error('Amount tendered is less than the bill total.');
      }
      changeDue = round2(tendered - total);
    } else {
      tendered = total;
      changeDue = 0;
    }

    const lastRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM bills').get();
    const billNumber = `INV-${String(lastRow.maxId + 1).padStart(4, '0')}`;

    const billResult = db
      .prepare(
        `INSERT INTO bills (
          bill_number, customer_name, subtotal, discount_type, discount_value,
          discount_amount, tax_rate, tax_amount, total, payment_method,
          amount_tendered, change_due
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        billNumber,
        String(customerName).trim() || 'Walk-in Customer',
        subtotal,
        discType,
        discVal,
        discountAmount,
        taxPct,
        taxAmount,
        total,
        paymentMethod,
        tendered,
        changeDue
      );

    const billId = billResult.lastInsertRowid;
    const insertItem = db.prepare(
      `INSERT INTO bill_items (
        bill_id, product_id, product_name, sku, unit_price, quantity, line_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of resolvedItems) {
      insertItem.run(
        billId,
        item.productId,
        item.productName,
        item.sku,
        item.unitPrice,
        item.quantity,
        item.lineTotal
      );
    }

    db.exec('COMMIT');

    const createdBill = db.prepare('SELECT * FROM bills WHERE id = ?').get(billId);
    const createdItems = db
      .prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY id ASC')
      .all(billId);

    res.status(201).json({ ...createdBill, items: createdItems });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to complete bill.' });
  }
});

export default router;
