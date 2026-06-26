import express from 'express';
import { db } from '../db/db.js';
import { buildSmartShoppingList } from '../lib/shopping.js';

export const plannerRouter = express.Router();

plannerRouter.get('/:week_start', (req, res) => {
  const rows = db.prepare('SELECT day_of_week, meal_data FROM week_plan WHERE week_start = ? ORDER BY day_of_week')
    .all(req.params.week_start);
  res.json(rows.map((row) => ({ day_of_week: row.day_of_week, meal_data: JSON.parse(row.meal_data) })));
});

plannerRouter.put('/:week_start', (req, res) => {
  const meals = req.body.meals ?? [];
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM week_plan WHERE week_start = ?').run(req.params.week_start);
    const insert = db.prepare('INSERT INTO week_plan (week_start, day_of_week, meal_data) VALUES (?, ?, ?)');
    for (const meal of meals) {
      if (meal.meal_data) insert.run(req.params.week_start, meal.day_of_week, JSON.stringify(meal.meal_data));
    }
  });
  tx();
  res.json({ ok: true });
});

plannerRouter.post('/shopping-list', async (req, res, next) => {
  try {
  const rows = db.prepare('SELECT meal_data FROM week_plan WHERE week_start = ?').all(req.body.week_start);
  const recipeIds = rows.flatMap((row) => {
    const meal = JSON.parse(row.meal_data);
    return [meal.main_id, ...(meal.side_ids ?? [])];
  });
  res.json(await buildSmartShoppingList(recipeIds));
  } catch (error) {
    next(error);
  }
});
