import { Router } from 'express';
import db from '../db.js';
import { getAccountFromReq, nextRef, round2 } from '../utils.js';
import { dispatchWithdrawalWebhook } from '../utils/smsWebhook.js';

const router = Router();
const PAYHERO_BASE = 'https://backend.payhero.co.ke/api/v2';

function getPayheroConfig() {
  const basicAuth = process.env.PAYHERO_BASIC_AUTH || '';
  const channelId = process.env.PAYHERO_CHANNEL_ID || '';
  const callbackUrl = process.env.PAYHERO_CALLBACK_URL || '';
  return { basicAuth, channelId, callbackUrl };
}

function creditCompletedTransaction(txRef, mpesaReceipt) {
  db.exec('BEGIN');
  try {
    const tx = db
      .prepare('SELECT * FROM wallet_transactions WHERE tx_ref = ?')
      .get(txRef);
    if (!tx) {
      db.exec('ROLLBACK');
      return null;
    }
    if (tx.status === 'COMPLETED') {
      db.exec('COMMIT');
      return tx;
    }

    db.prepare(
      "UPDATE wallet_transactions SET status = 'COMPLETED', mpesa_code = ? WHERE id = ?"
    ).run(mpesaReceipt || tx.mpesa_code, tx.id);

    db.prepare(
      "UPDATE trading_accounts SET balance = balance + ?, updated_at = datetime('now') WHERE id = ?"
    ).run(tx.amount, tx.account_id);

    db.exec('COMMIT');
    return db.prepare('SELECT * FROM wallet_transactions WHERE id = ?').get(tx.id);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

router.get('/transactions', (req, res) => {
  const account = getAccountFromReq(req);
  if (!account) return res.status(401).json({ error: 'Authentication required.' });
  const rows = db
    .prepare(
      'SELECT * FROM wallet_transactions WHERE account_id = ? ORDER BY id DESC LIMIT 200'
    )
    .all(account.id);
  res.json(rows);
});

router.post('/payhero/stk', async (req, res) => {
  const { amount, phone } = req.body;
  const numAmount = round2(Number(amount));
  const cleanPhone = String(phone || '').trim();

  if (Number.isNaN(numAmount) || numAmount < 100) {
    return res.status(400).json({ error: 'Minimum M-Pesa deposit is KSh 100.' });
  }
  if (!cleanPhone) {
    return res.status(400).json({ error: 'M-Pesa phone number is required.' });
  }

  const { basicAuth, channelId, callbackUrl } = getPayheroConfig();
  if (!basicAuth || !channelId) {
    return res.status(400).json({
      error:
        'PayHero is not configured on the server. Set PAYHERO_BASIC_AUTH and PAYHERO_CHANNEL_ID in your backend environment.',
    });
  }

  const account = getAccountFromReq(req);
  if (!account) return res.status(401).json({ error: 'Authentication required.' });
  const txRef = nextRef('TXN', 'wallet_transactions');

  try {
    const payload = {
      amount: numAmount,
      phone_number: cleanPhone,
      channel_id: Number(channelId) || channelId,
      provider: 'm-pesa',
      external_reference: txRef,
      customer_name: account.full_name,
    };
    if (callbackUrl) {
      payload.callback_url = callbackUrl;
    }

    const phRes = await fetch(`${PAYHERO_BASE}/payments`, {
      method: 'POST',
      headers: {
        Authorization: basicAuth.startsWith('Basic ') ? basicAuth : `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const phData = await phRes.json().catch(() => ({}));
    if (!phRes.ok || phData.success === false) {
      return res.status(400).json({
        error: phData.message || phData.error || 'PayHero STK Push request failed.',
      });
    }

    const ins = db
      .prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, mpesa_code, amount, status, note)
         VALUES (?, ?, 'DEPOSIT', 'PayHero M-Pesa', ?, ?, ?, 'PENDING', ?)`
      )
      .run(
        txRef,
        account.id,
        cleanPhone,
        phData.reference || null,
        numAmount,
        `PayHero STK (${phData.CheckoutRequestID || phData.reference || 'QUEUED'})`
      );

    const transaction = db
      .prepare('SELECT * FROM wallet_transactions WHERE id = ?')
      .get(ins.lastInsertRowid);

    res.status(201).json({
      pending: true,
      tx_ref: txRef,
      reference: phData.reference,
      checkoutRequestId: phData.CheckoutRequestID,
      transaction,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to contact PayHero API.' });
  }
});

router.get('/payhero/status', async (req, res) => {
  const { reference = '', txRef = '' } = req.query;
  const { basicAuth } = getPayheroConfig();
  if (!basicAuth) {
    return res.status(400).json({ error: 'PayHero credentials not configured.' });
  }
  if (!reference) {
    return res.status(400).json({ error: 'PayHero reference is required.' });
  }

  try {
    const phRes = await fetch(
      `${PAYHERO_BASE}/transaction-status?reference=${encodeURIComponent(String(reference))}`,
      {
        headers: {
          Authorization: basicAuth.startsWith('Basic ') ? basicAuth : `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
      }
    );
    const data = await phRes.json().catch(() => ({}));
    const status = String(data.status || '').toUpperCase();
    const extRef = String(txRef || data.external_reference || '');

    if (status === 'SUCCESS' && extRef) {
      const updatedTx = creditCompletedTransaction(
        extRef,
        data.provider_reference || data.third_party_reference || data.reference
      );
      return res.json({
        status: 'SUCCESS',
        transaction: updatedTx,
        account: getAccountFromReq(req),
      });
    }

    if (status === 'FAILED' && extRef) {
      db.prepare("UPDATE wallet_transactions SET status = 'FAILED' WHERE tx_ref = ? AND status = 'PENDING'").run(extRef);
      return res.json({ status: 'FAILED' });
    }

    res.json({ status: status || 'QUEUED' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to check PayHero status.' });
  }
});

router.post('/payhero/callback', (req, res) => {
  const body = req.body || {};
  const resp = body.response || {};
  const extRef = resp.User_Reference || resp.ExternalReference || body.external_reference;
  const mpesaReceipt = resp.MPESA_Reference || resp.MpesaReceiptNumber || resp.Transaction_Reference;
  const isSuccess = body.status === true || resp.ResultCode === 0;

  if (extRef && isSuccess) {
    creditCompletedTransaction(String(extRef), mpesaReceipt);
  } else if (extRef && body.status === false) {
    db.prepare(
      "UPDATE wallet_transactions SET status = 'FAILED' WHERE tx_ref = ? AND status = 'PENDING'"
    ).run(String(extRef));
  }

  res.json({ received: true });
});

router.post('/deposit', (req, res) => {
  const { amount, method = 'M-Pesa', phone = '', mpesa_code = '' } = req.body;
  const numAmount = round2(Number(amount));

  if (Number.isNaN(numAmount) || numAmount < 100) {
    return res.status(400).json({ error: 'Minimum deposit is KSh 100.' });
  }

  db.exec('BEGIN');
  try {
    const account = getAccountFromReq(req);
    if (!account) throw new Error('Authentication required.');
    db.prepare(
      "UPDATE trading_accounts SET balance = balance + ?, updated_at = datetime('now') WHERE id = ?"
    ).run(numAmount, account.id);

    const txRef = nextRef('TXN', 'wallet_transactions');
    const code =
      String(mpesa_code).trim().toUpperCase() ||
      (method === 'M-Pesa' ? `UBK${Math.random().toString(36).slice(2, 9).toUpperCase()}` : null);

    const ins = db
      .prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, mpesa_code, amount, status, note)
         VALUES (?, ?, 'DEPOSIT', ?, ?, ?, ?, 'COMPLETED', ?)`
      )
      .run(
        txRef,
        account.id,
        method,
        String(phone).trim() || account.phone,
        code,
        numAmount,
        `${method} Wallet Deposit`
      );

    db.exec('COMMIT');

    const transaction = db
      .prepare('SELECT * FROM wallet_transactions WHERE id = ?')
      .get(ins.lastInsertRowid);

    // Emit requested (PENDING) followed by confirmed (PAID) lifecycle events
    (async () => {
      try {
        await dispatchWithdrawalWebhook(transaction, account, 'REQUESTED');
        await dispatchWithdrawalWebhook(transaction, account, 'CONFIRMED');
      } catch (err) {
        console.error('[SMS Webhook] Unexpected lifecycle dispatch error:', err);
      }
    })();

    res.status(201).json({ transaction, account: getAccountFromReq(req) });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Deposit failed.' });
  }
});

router.post('/withdraw', (req, res) => {
  const { amount, method = 'M-Pesa', phone = '' } = req.body;
  const numAmount = round2(Number(amount));

  if (Number.isNaN(numAmount) || numAmount < 500) {
    return res.status(400).json({ error: 'Minimum withdrawal is KSh 500.' });
  }

  db.exec('BEGIN');
  try {
    const account = getAccountFromReq(req);
    if (!account) throw new Error('Authentication required.');
    if (account.balance < numAmount) {
      throw new Error(`Insufficient balance (Available: KSh ${account.balance.toFixed(2)}).`);
    }

    db.prepare(
      "UPDATE trading_accounts SET balance = balance - ?, updated_at = datetime('now') WHERE id = ?"
    ).run(numAmount, account.id);

    const txRef = nextRef('TXN', 'wallet_transactions');
    const ins = db
      .prepare(
        `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, phone, amount, status, note)
         VALUES (?, ?, 'WITHDRAWAL', ?, ?, ?, 'COMPLETED', ?)`
      )
      .run(
        txRef,
        account.id,
        method,
        String(phone).trim() || account.phone,
        -numAmount,
        `Payout to ${String(phone).trim() || account.phone}`
      );

    db.exec('COMMIT');

    const transaction = db
      .prepare('SELECT * FROM wallet_transactions WHERE id = ?')
      .get(ins.lastInsertRowid);

    // Emit requested (PENDING) followed by confirmed (PAID) lifecycle events
    (async () => {
      try {
        await dispatchWithdrawalWebhook(transaction, account, 'REQUESTED');
        await dispatchWithdrawalWebhook(transaction, account, 'CONFIRMED');
      } catch (err) {
        console.error('[SMS Webhook] Unexpected lifecycle dispatch error:', err);
      }
    })();

    res.status(201).json({ transaction, account: getAccountFromReq(req) });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Withdrawal failed.' });
  }
});

export default router;
