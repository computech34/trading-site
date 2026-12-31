import crypto from 'node:crypto';
import db from './db.js';

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const TOKEN_SECRET = process.env.SESSION_SECRET || process.env.PAYHERO_BASIC_AUTH || 'chartovia-hmac-secret-2026';

export function signSessionToken(account) {
  const payload = Buffer.from(
    JSON.stringify({ id: account.id, email: account.email || '' })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function nextRef(prefix, table) {
  const row = db.prepare(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`).get();
  return `${prefix}-${String(row.maxId + 1001)}`;
}

export function getPrimaryAccount() {
  return db.prepare('SELECT * FROM trading_accounts ORDER BY id ASC LIMIT 1').get();
}

export function getAccountFromReq(req) {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const parsed = verifySessionToken(authHeader.slice(7).trim());
    if (!parsed || !parsed.id) return null;
    return db.prepare('SELECT * FROM trading_accounts WHERE id = ? LIMIT 1').get(parsed.id) || null;
  }
  return null;
}
