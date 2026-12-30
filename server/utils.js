import db from './db.js';

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function nextRef(prefix, table) {
  const row = db.prepare(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`).get();
  return `${prefix}-${String(row.maxId + 1001)}`;
}

export function getPrimaryAccount() {
  return db.prepare('SELECT * FROM trading_accounts ORDER BY id ASC LIMIT 1').get();
}
