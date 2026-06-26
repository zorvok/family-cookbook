import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { createRecipe, deleteRecipe, getRecipe, listRecipes, setRecipePhoto, updateRecipe } from '../lib/recipes.js';

const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.jpg';
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
  })
});

export const recipesRouter = express.Router();

recipesRouter.get('/', (req, res) => {
  res.json(listRecipes(req.query));
});

recipesRouter.get('/:id', (req, res) => {
  const recipe = getRecipe(Number(req.params.id));
  if (!recipe) return res.status(404).json({ error: 'Recipe not found.' });
  res.json(recipe);
});

recipesRouter.post('/', (req, res) => {
  res.status(201).json(createRecipe(req.body));
});

recipesRouter.put('/:id', (req, res) => {
  const recipe = updateRecipe(Number(req.params.id), req.body);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found.' });
  res.json(recipe);
});

recipesRouter.delete('/:id', (req, res) => {
  if (!deleteRecipe(Number(req.params.id))) return res.status(404).json({ error: 'Recipe not found.' });
  res.status(204).end();
});

recipesRouter.post('/:id/photo', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Photo is required.' });
  const recipe = setRecipePhoto(Number(req.params.id), `/uploads/${req.file.filename}`);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found.' });
  res.json(recipe);
});
