import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import accountRouter from './routes/account.js';
import marketsRouter from './routes/markets.js';
import tradesRouter from './routes/trades.js';
import walletRouter from './routes/wallet.js';
import referralsRouter from './routes/referrals.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/account', accountRouter);
app.use('/api/markets', marketsRouter);
app.use('/api/trades', tradesRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/referrals', referralsRouter);

const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`ProMaxFX Trading Platform listening on http://localhost:${PORT}`);
});
