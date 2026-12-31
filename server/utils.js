import db from './db.js';

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function nextRef(prefix, table) {
  const row = db.prepare(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`).get();
  return `${prefix}-${String(row.maxId + 1001)}`;
}

export function getPrimaryAccount() {
  return db.prepare('SELECT * FROM trading_accounts ORDER BY id ASC LIMIT 1').get();
}

export function getAccountFromReq(req) {
  const userId = req.headers['x-user-id'] ? Number(req.headers['x-user-id']) : null;
  const email = String(req.headers['x-user-email'] || '').trim().toLowerCase();

  if (userId && email) {
    return (
      db
        .prepare('SELECT * FROM trading_accounts WHERE id = ? AND LOWER(email) = ? LIMIT 1')
        .get(userId, email) || null
    );
  }
  if (userId) {
    return db.prepare('SELECT * FROM trading_accounts WHERE id = ? LIMIT 1').get(userId) || null;
  }
  if (email) {
    return (
      db.prepare('SELECT * FROM trading_accounts WHERE LOWER(email) = ? LIMIT 1').get(email) || null
    );
  }
  return null;
}
