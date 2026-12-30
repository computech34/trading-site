import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (_req, res) => {
  const routers = db
    .prepare(
      `SELECT r.*,
              (SELECT COUNT(*) FROM subscribers s WHERE s.router_id = r.id AND s.status = 'active') AS active_subscribers
       FROM routers r
       ORDER BY r.id ASC`
    )
    .all();
  res.json(routers);
});

router.post('/', (req, res) => {
  const {
    name,
    host,
    router_type = 'MikroTik RouterOS',
    location = 'Main Site',
    nas_secret = 'testing123',
    status = 'online',
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Router name is required.' });
  }
  if (!host || !String(host).trim()) {
    return res.status(400).json({ error: 'Router IP / Host is required.' });
  }

  try {
    const resIns = db
      .prepare(
        'INSERT INTO routers (name, host, router_type, location, nas_secret, status) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        String(name).trim(),
        String(host).trim(),
        String(router_type).trim(),
        String(location).trim(),
        String(nas_secret).trim(),
        status === 'offline' ? 'offline' : 'online'
      );
    const created = db.prepare('SELECT * FROM routers WHERE id = ?').get(resIns.lastInsertRowid);
    res.status(201).json({ ...created, active_subscribers: 0 });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'A router with this IP/Host already exists.' });
    }
    res.status(500).json({ error: 'Failed to add router.' });
  }
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM routers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Router not found.' });

  const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  const host = req.body.host !== undefined ? String(req.body.host).trim() : existing.host;
  const router_type = req.body.router_type || existing.router_type;
  const location = req.body.location !== undefined ? String(req.body.location).trim() : existing.location;
  const nas_secret = req.body.nas_secret !== undefined ? String(req.body.nas_secret).trim() : existing.nas_secret;
  const status = req.body.status === 'offline' ? 'offline' : req.body.status === 'online' ? 'online' : existing.status;

  db.prepare(
    'UPDATE routers SET name = ?, host = ?, router_type = ?, location = ?, nas_secret = ?, status = ? WHERE id = ?'
  ).run(name, host, router_type, location, nas_secret, status, id);

  res.json(db.prepare('SELECT * FROM routers WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM routers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Router not found.' });
  db.prepare('DELETE FROM routers WHERE id = ?').run(id);
  res.json({ deleted: true });
});

export default router;
