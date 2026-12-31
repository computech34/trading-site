import { Router } from 'express';
import db from '../db.js';
import { getPrimaryAccount, nextRef, round2 } from '../utils.js';

const router = Router();

function getAccountFromReq(req) {
  const email = String(req.headers['x-user-email'] || '').trim().toLowerCase();
  if (email) {
    const byEmail = db
      .prepare('SELECT * FROM trading_accounts WHERE LOWER(email) = ? LIMIT 1')
      .get(email);
    if (byEmail) return byEmail;
  }
  return getPrimaryAccount();
}

router.get('/', (req, res) => {
  const account = getAccountFromReq(req);
  const { status = '' } = req.query;
  const conditions = ['account_id = ?'];
  const params = [account.id];

  if (status === 'OPEN' || status === 'CLOSED') {
    conditions.push('status = ?');
    params.push(status);
  }

  const trades = db
    .prepare(`SELECT * FROM trades WHERE ${conditions.join(' AND ')} ORDER BY id DESC LIMIT 200`)
    .all(...params);
  res.json(trades);
});

router.post('/', (req, res) => {
  const {
    symbol,
    direction,
    stake,
    leverage = 10,
    entry_price,
    stop_loss = null,
    take_profit = null,
  } = req.body;

  const dir = direction === 'SELL' ? 'SELL' : 'BUY';
  const numStake = round2(Number(stake));
  const numLev = Number(leverage) || 10;
  const entry = Number(entry_price);

  if (!symbol) return res.status(400).json({ error: 'Market symbol is required.' });
  if (Number.isNaN(numStake) || numStake < 100) {
    return res.status(400).json({ error: 'Minimum trade stake is KSh 100.' });
  }
  if (Number.isNaN(entry) || entry <= 0) {
    return res.status(400).json({ error: 'Invalid entry price.' });
  }

  db.exec('BEGIN');
  try {
    const account = getAccountFromReq(req);
    if (account.balance < numStake) {
      throw new Error(`Insufficient balance (Available: KSh ${account.balance.toFixed(2)}).`);
    }

    const market = db.prepare('SELECT * FROM markets WHERE symbol = ? AND active = 1').get(symbol);
    if (!market) throw new Error('Market not found.');

    db.prepare(
      "UPDATE trading_accounts SET balance = balance - ?, updated_at = datetime('now') WHERE id = ?"
    ).run(numStake, account.id);

    const tradeRef = nextRef('TRD', 'trades');
    const sl = stop_loss !== null && stop_loss !== '' ? Number(stop_loss) : null;
    const tp = take_profit !== null && take_profit !== '' ? Number(take_profit) : null;

    const ins = db
      .prepare(
        `INSERT INTO trades (
          trade_ref, account_id, symbol, direction, stake, leverage,
          entry_price, stop_loss, take_profit, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')`
      )
      .run(tradeRef, account.id, symbol, dir, numStake, numLev, entry, sl, tp);

    db.exec('COMMIT');

    const trade = db.prepare('SELECT * FROM trades WHERE id = ?').get(ins.lastInsertRowid);
    const updatedAcc = getPrimaryAccount();
    res.status(201).json({ trade, account: updatedAcc });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to open trade.' });
  }
});

router.post('/:id/close', (req, res) => {
  const id = Number(req.params.id);
  const { exit_price } = req.body;

  db.exec('BEGIN');
  try {
    const trade = db.prepare("SELECT * FROM trades WHERE id = ? AND status = 'OPEN'").get(id);
    if (!trade) throw new Error('Open trade not found.');

    const exit = Number(exit_price);
    if (Number.isNaN(exit) || exit <= 0) throw new Error('Invalid exit price.');

    const isWin =
      (trade.direction === 'BUY' && exit > trade.entry_price) ||
      (trade.direction === 'SELL' && exit < trade.entry_price);
    const isTie = exit === trade.entry_price;
    const pnl = isTie ? 0 : isWin ? round2(trade.stake * 0.6) : -trade.stake;
    const payout = round2(trade.stake + pnl);

    db.prepare(
      `UPDATE trades
       SET exit_price = ?, pnl = ?, status = 'CLOSED', closed_at = datetime('now')
       WHERE id = ?`
    ).run(exit, pnl, id);

    db.prepare(
      `UPDATE trading_accounts
       SET balance = balance + ?, total_profit = total_profit + ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(payout, pnl, trade.account_id);

    const txRef = nextRef('TXN', 'wallet_transactions');
    db.prepare(
      `INSERT INTO wallet_transactions (tx_ref, account_id, type, method, amount, status, note)
       VALUES (?, ?, 'TRADE_PNL', 'Trading', ?, 'COMPLETED', ?)`
    ).run(
      txRef,
      trade.account_id,
      pnl,
      `Closed ${trade.symbol} ${trade.direction} (${trade.trade_ref})`
    );

    db.exec('COMMIT');

    const closedTrade = db.prepare('SELECT * FROM trades WHERE id = ?').get(id);
    const updatedAcc = getPrimaryAccount();
    res.json({ trade: closedTrade, account: updatedAcc });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to close trade.' });
  }
});

export default router;
