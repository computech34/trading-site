import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

try {
  process.loadEnvFile();
} catch {
  // .env optional
}
import accountRouter from './routes/account.js';
import marketsRouter from './routes/markets.js';
import tradesRouter from './routes/trades.js';
import walletRouter from './routes/wallet.js';
import referralsRouter from './routes/referrals.js';
import adminRouter from './routes/admin.js';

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
app.use('/api/admin', adminRouter);

const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'assets');
if (fs.existsSync(assetsDir)) {
  app.use('/assets', express.static(assetsDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(rootDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Chartovia Trading Platform listening on http://localhost:${PORT}`);
});
