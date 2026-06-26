import express from 'express';
import multer from 'multer';
import { extract } from '@extractus/article-extractor';
import { parseRecipeWithAI } from '../lib/aiProvider.js';

const upload = multer({ storage: multer.memoryStorage() });
export const aiRouter = express.Router();

aiRouter.post('/parse-text', async (req, res, next) => {
  try {
    const parsed = await parseRecipeWithAI({ text: req.body.text, notes: req.body.notes });
    res.json(parsed);
  } catch (error) {
    next(error);
  }
});

aiRouter.post('/parse-photo', upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Photo is required.' });
    const parsed = await parseRecipeWithAI({
      text: '',
      notes: req.body.notes,
      image: { mimeType: req.file.mimetype, base64: req.file.buffer.toString('base64') }
    });
    res.json(parsed);
  } catch (error) {
    next(error);
  }
});

aiRouter.post('/parse-url', async (req, res, next) => {
  try {
    const { url, notes } = req.body;
    const article = await extract(url);
    const rawText = [article?.title, article?.description, article?.content].filter(Boolean).join('\n\n');
    if (!rawText) return res.status(422).json({ error: 'Could not extract recipe from that URL.' });
    const parsed = await parseRecipeWithAI({
      text: `Source URL: ${url}\n\nExtracted content:\n${rawText}`,
      notes
    });
    parsed.source_url = url;
    res.json(parsed);
  } catch (error) {
    next(error);
  }
});
