import crypto from 'node:crypto';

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

function mapStatuses(status = 'COMPLETED') {
  const s = String(status).trim().toUpperCase();
  if (s === 'COMPLETED' || s === 'CONFIRMED') {
    return { transaction_status: 'CONFIRMED', payment_status: 'PAID' };
  }
  if (s === 'FAILED') {
    return { transaction_status: 'FAILED', payment_status: 'FAILED' };
  }
  return { transaction_status: 'PENDING', payment_status: 'PENDING' };
}

export function buildWithdrawalPayload(transaction, account) {
  const { transaction_status, payment_status } = mapStatuses(transaction.status);
  const txRef = String(transaction.tx_ref);
  return {
    event_id: `evt_${txRef}_${transaction_status.toLowerCase()}`,
    transaction_id: `tx_${txRef}`,
    username: account.username,
    amount: Math.abs(Number(transaction.amount)),
    currency: 'KES',
    transaction_status,
    payment_status,
    payment_method: mapPaymentMethod(transaction.method),
    transaction_timestamp: new Date().toISOString(),
  };
}

export function signWebhookBody(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function dispatchWithdrawalWebhook(transaction, account) {
  const url = process.env.SMS_WEBHOOK_URL || DEFAULT_WEBHOOK_URL;
  const apiKey = process.env.CHARTOVIA_API_KEY || '';
  const secret = process.env.CHARTOVIA_WEBHOOK_SECRET || '';

  if (!apiKey || !secret) {
    console.warn(
      `[SMS Webhook] Skipped for ${transaction.tx_ref}: CHARTOVIA_API_KEY or CHARTOVIA_WEBHOOK_SECRET not set.`
    );
    return { skipped: true };
  }

  const payload = buildWithdrawalPayload(transaction, account);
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

      if (res.status === 200 || res.status === 201 || res.status === 202) {
        return { ok: true, status: res.status, event_id: payload.event_id };
      }

      if (res.status === 400) {
        console.error(`[SMS Webhook] 400 Invalid payload for ${payload.event_id}; not retrying.`);
        return { ok: false, status: 400 };
      }
      if (res.status === 401) {
        console.error(`[SMS Webhook] 401 Unauthorized/bad signature for ${payload.event_id}; not retrying.`);
        return { ok: false, status: 401 };
      }
      if (res.status === 409) {
        console.error(`[SMS Webhook] 409 Conflicting duplicate (${payload.event_id} / ${payload.transaction_id}); not retrying.`);
        return { ok: false, status: 409 };
      }

      // 5xx or unexpected status -> retry with exponential backoff using same event_id & rawBody
      if (attempt < MAX_RETRIES) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      console.error(`[SMS Webhook] Failed with HTTP ${res.status} after retries for ${payload.event_id}.`);
      return { ok: false, status: res.status };
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      console.error(`[SMS Webhook] Network/timeout error for ${payload.event_id}:`, err.message);
      return { ok: false, error: err.message };
    }
  }
}
