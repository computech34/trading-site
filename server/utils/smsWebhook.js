import crypto from 'node:crypto';
import db from '../db.js';

const DEFAULT_WEBHOOK_URL = 'https://pulsesms-chartovia.netlify.app/api/chartovia/withdrawals';
const MAX_RETRIES = 3;
const TIMEOUT_MS = 10_000;

function mapPaymentMethod(method = '') {
  const m = String(method).trim().toUpperCase();
  if (m.includes('MPESA') || m.includes('M-PESA')) return 'MPESA';
  if (m.includes('BANK')) return 'BANK';
  if (m.includes('CARD')) return 'CARD';
  return m || 'MPESA';
}

function mapStageToStatuses(stage) {
  const s = String(stage || 'CONFIRMED').trim().toUpperCase();
  if (s === 'COMPLETED' || s === 'CONFIRMED') {
    return { stage: 'confirmed', transaction_status: 'CONFIRMED', payment_status: 'PAID' };
  }
  if (s === 'FAILED') {
    return { stage: 'failed', transaction_status: 'FAILED', payment_status: 'FAILED' };
  }
  if (s === 'CANCELLED') {
    return { stage: 'cancelled', transaction_status: 'CANCELLED', payment_status: 'CANCELLED' };
  }
  if (s === 'PROCESSING') {
    return { stage: 'processing', transaction_status: 'PENDING', payment_status: 'PENDING' };
  }
  return { stage: 'requested', transaction_status: 'PENDING', payment_status: 'PENDING' };
}

function toUtcIso(sqliteTs) {
  if (!sqliteTs) return new Date().toISOString();
  const str = String(sqliteTs);
  if (str.endsWith('Z') || str.includes('T')) {
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  const d = new Date(`${str.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export function buildWithdrawalPayload(transaction, account, stageOverride = null) {
  const { stage, transaction_status, payment_status } = mapStageToStatuses(
    stageOverride || transaction.status
  );
  const txRef = String(transaction.tx_ref);
  const normalizedEmail = String(account.email || '').trim().toLowerCase();

  return {
    stage,
    payload: {
      event_id: `evt_${txRef}_${stage}`,
      chartovia_user_id: account.id,
      email: normalizedEmail,
      username: account.username,
      transaction_id: `tx_${txRef}`,
      transaction_reference: txRef,
      amount: Math.abs(Number(transaction.amount)),
      currency: 'KES',
      payment_method: mapPaymentMethod(transaction.method),
      transaction_status,
      payment_status,
      transaction_timestamp: toUtcIso(transaction.created_at),
    },
  };
}

export function signWebhookBody(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function dispatchWithdrawalWebhook(transaction, account, stageOverride = null) {
  const url = process.env.SMS_WEBHOOK_URL || DEFAULT_WEBHOOK_URL;
  const apiKey = process.env.CHARTOVIA_API_KEY || '';
  const secret = process.env.CHARTOVIA_WEBHOOK_SECRET || '';

  const { stage, payload } = buildWithdrawalPayload(transaction, account, stageOverride);

  if (!payload.email) {
    console.warn(`[SMS Webhook] Skipped ${payload.event_id}: user #${account.id} has no registered email.`);
    return { skipped: true, reason: 'missing_email' };
  }

  // Duplicate event prevention
  const existing = db
    .prepare('SELECT * FROM webhook_deliveries WHERE event_id = ?')
    .get(payload.event_id);
  if (existing && existing.delivered === 1) {
    return { ok: true, duplicatePrevented: true, status: existing.http_status, event_id: payload.event_id };
  }

  if (!existing) {
    db.prepare(
      `INSERT INTO webhook_deliveries (event_id, transaction_id, account_id, email, stage)
       VALUES (?, ?, ?, ?, ?)`
    ).run(payload.event_id, payload.transaction_id, account.id, payload.email, stage);
  }

  if (!apiKey || !secret) {
    const msg = 'CHARTOVIA_API_KEY or CHARTOVIA_WEBHOOK_SECRET not set';
    db.prepare(
      "UPDATE webhook_deliveries SET last_error = ?, updated_at = datetime('now') WHERE event_id = ?"
    ).run(msg, payload.event_id);
    console.warn(`[SMS Webhook] Skipped ${payload.event_id}: ${msg}.`);
    return { skipped: true, reason: 'missing_credentials' };
  }

  const rawBody = JSON.stringify(payload);
  const signature = signWebhookBody(rawBody, secret);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'x-chartovia-signature': signature,
        },
        body: rawBody,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const responseText = await res.text().catch(() => '');

      if (res.status === 200 || res.status === 201 || res.status === 202) {
        db.prepare(
          `UPDATE webhook_deliveries
           SET http_status = ?, attempts = ?, delivered = 1, last_error = NULL, updated_at = datetime('now')
           WHERE event_id = ?`
        ).run(res.status, attempt + 1, payload.event_id);
        return { ok: true, status: res.status, event_id: payload.event_id, body: responseText };
      }

      if (res.status === 400 || res.status === 401 || res.status === 409) {
        db.prepare(
          `UPDATE webhook_deliveries
           SET http_status = ?, attempts = ?, delivered = ?, last_error = ?, updated_at = datetime('now')
           WHERE event_id = ?`
        ).run(res.status, attempt + 1, res.status === 409 ? 1 : 0, responseText.slice(0, 300), payload.event_id);
        console.error(`[SMS Webhook] HTTP ${res.status} for ${payload.event_id}: ${responseText}`);
        return { ok: false, status: res.status, body: responseText };
      }

      if (attempt < MAX_RETRIES) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }

      db.prepare(
        `UPDATE webhook_deliveries
         SET http_status = ?, attempts = ?, last_error = ?, updated_at = datetime('now')
         WHERE event_id = ?`
      ).run(res.status, attempt + 1, responseText.slice(0, 300), payload.event_id);
      return { ok: false, status: res.status, body: responseText };
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      db.prepare(
        `UPDATE webhook_deliveries
         SET attempts = ?, last_error = ?, updated_at = datetime('now')
         WHERE event_id = ?`
      ).run(attempt + 1, err.message, payload.event_id);
      return { ok: false, error: err.message };
    }
  }
}
