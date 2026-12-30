import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const { search = '', category = '', includeInactive = 'false' } = req.query;
  const conditions = [];
  const params = [];

  if (includeInactive !== 'true') {
    conditions.push('active = 1');
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (search.trim()) {
    conditions.push('(LOWER(name) LIKE ? OR LOWER(sku) LIKE ?)');
    const q = `%${search.trim().toLowerCase()}%`;
    params.push(q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = db
    .prepare(`SELECT * FROM products ${where} ORDER BY category ASC, name ASC`)
    .all(...params);

  res.json(products);
});

router.get('/categories', (_req, res) => {
  const rows = db
    .prepare('SELECT DISTINCT category FROM products WHERE active = 1 ORDER BY category ASC')
    .all();
  res.json(rows.map((r) => r.category));
});

router.post('/', (req, res) => {
  const { name, sku, category = 'General', price, stock = 0 } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Product name is required.' });
  }
  if (!sku || !String(sku).trim()) {
    return res.status(400).json({ error: 'SKU is required.' });
  }
  const numPrice = Number(price);
  const numStock = Number(stock);
  if (Number.isNaN(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'Price must be a non-negative number.' });
  }
  if (!Number.isInteger(numStock) || numStock < 0) {
    return res.status(400).json({ error: 'Stock must be a non-negative whole number.' });
  }

  try {
    const result = db
      .prepare(
        'INSERT INTO products (name, sku, category, price, stock) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        String(name).trim(),
        String(sku).trim().toUpperCase(),
        String(category).trim() || 'General',
        Math.round(numPrice * 100) / 100,
        numStock
      );

    const created = db
      .prepare('SELECT * FROM products WHERE id = ?')
      .get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'A product with this SKU already exists.' });
    }
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  const sku =
    req.body.sku !== undefined ? String(req.body.sku).trim().toUpperCase() : existing.sku;
  const category =
    req.body.category !== undefined
      ? String(req.body.category).trim() || 'General'
      : existing.category;
  const price = req.body.price !== undefined ? Number(req.body.price) : existing.price;
  const stock = req.body.stock !== undefined ? Number(req.body.stock) : existing.stock;
  const active = req.body.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;

  if (!name) return res.status(400).json({ error: 'Product name is required.' });
  if (!sku) return res.status(400).json({ error: 'SKU is required.' });
  if (Number.isNaN(price) || price < 0) {
    return res.status(400).json({ error: 'Price must be a non-negative number.' });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'Stock must be a non-negative whole number.' });
  }

  try {
    db.prepare(
      `UPDATE products
       SET name = ?, sku = ?, category = ?, price = ?, stock = ?, active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(name, sku, category, Math.round(price * 100) / 100, stock, active, id);

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'A product with this SKU already exists.' });
    }
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const ref = db
    .prepare('SELECT COUNT(*) AS count FROM bill_items WHERE product_id = ?')
    .get(id);

  if (ref.count > 0) {
    db.prepare("UPDATE products SET active = 0, updated_at = datetime('now') WHERE id = ?").run(id);
    return res.json({ deleted: true, soft: true });
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ deleted: true, soft: false });
});

export default router;
