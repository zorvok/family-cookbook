import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeDatabase } from './db/schema.js';
import { recipesRouter } from './routes/recipes.js';
import { aiRouter } from './routes/ai.js';
import { plannerRouter } from './routes/planner.js';
import { buildSmartShoppingList } from './lib/shopping.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 4781);
const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, 'uploads'));
const clientDist = path.resolve(__dirname, '../client/dist');

initializeDatabase();
fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ai_provider: process.env.AI_PROVIDER || 'anthropic' });
});
app.use('/api/recipes', recipesRouter);
app.use('/api/ai', aiRouter);
app.use('/api/planner', plannerRouter);
app.post('/api/shopping-list', async (req, res, next) => {
  try {
    res.json(await buildSmartShoppingList(req.body.recipe_ids ?? [], req.body.scale ?? 1));
  } catch (error) {
    next(error);
  }
});

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: error.message || 'Unexpected server error.' });
});

app.listen(port, () => {
  console.log(`Family Cookbook server listening on ${port}`);
});
