import { db, transaction } from './db.js';
import { seedRecipes } from './seedData.js';

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('main','side','sauce','rub')),
      protein TEXT,
      starch TEXT,
      cook_method TEXT,
      serves_min INTEGER,
      serves_max INTEGER,
      cook_time TEXT,
      notes TEXT,
      photo_path TEXT,
      source_url TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
      section TEXT,
      sort_order INTEGER,
      amount TEXT,
      unit TEXT,
      name TEXT NOT NULL,
      ingredient_type TEXT
    );

    CREATE TABLE IF NOT EXISTS steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      section TEXT,
      content TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS week_plan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_start TEXT NOT NULL,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      meal_data TEXT NOT NULL,
      UNIQUE(week_start, day_of_week)
    );
  `);

  migrateRecipeCategories();
  db.prepare("UPDATE recipes SET category = 'rub' WHERE title = 'Sweet BBQ Rub'").run();

  const count = db.prepare('SELECT COUNT(*) AS count FROM recipes').get().count;
  if (count === 0) seedDatabase();
}

function migrateRecipeCategories() {
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'recipes'").get()?.sql || '';
  if (sql.includes("'rub'")) return;

  db.exec(`
    PRAGMA foreign_keys = OFF;

    CREATE TABLE recipes_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('main','side','sauce','rub')),
      protein TEXT,
      starch TEXT,
      cook_method TEXT,
      serves_min INTEGER,
      serves_max INTEGER,
      cook_time TEXT,
      notes TEXT,
      photo_path TEXT,
      source_url TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    INSERT INTO recipes_new (
      id, title, category, protein, starch, cook_method, serves_min, serves_max,
      cook_time, notes, photo_path, source_url, created_at
    )
    SELECT
      id,
      title,
      CASE WHEN category = 'sauce' AND lower(title) LIKE '%rub%' THEN 'rub' ELSE category END,
      protein,
      starch,
      cook_method,
      serves_min,
      serves_max,
      cook_time,
      notes,
      photo_path,
      source_url,
      created_at
    FROM recipes;

    DROP TABLE recipes;
    ALTER TABLE recipes_new RENAME TO recipes;

    PRAGMA foreign_keys = ON;
  `);
}

const seedDatabase = transaction(() => {
  const insertRecipe = db.prepare(`
    INSERT INTO recipes (
      title, category, protein, starch, cook_method, serves_min, serves_max,
      cook_time, notes, photo_path, source_url
    ) VALUES (
      @title, @category, @protein, @starch, @cook_method, @serves_min, @serves_max,
      @cook_time, @notes, @photo_path, @source_url
    )
  `);
  const insertIngredient = db.prepare(`
    INSERT INTO ingredients (recipe_id, section, sort_order, amount, unit, name, ingredient_type)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertStep = db.prepare(`
    INSERT INTO steps (recipe_id, sort_order, section, content)
    VALUES (?, ?, ?, ?)
  `);

  for (const recipe of seedRecipes) {
    const result = insertRecipe.run({
      title: recipe.title,
      category: recipe.category,
      protein: recipe.protein ?? null,
      starch: recipe.starch ?? null,
      cook_method: recipe.cook_method ?? null,
      serves_min: recipe.serves_min ?? null,
      serves_max: recipe.serves_max ?? null,
      cook_time: recipe.cook_time ?? '',
      notes: recipe.notes ?? '',
      photo_path: null,
      source_url: null
    });

    recipe.ingredients.forEach(([section, amount, unit, name, type], index) => {
      insertIngredient.run(result.lastInsertRowid, section === 'main' ? null : section, index + 1, amount, unit, name, type);
    });

    recipe.steps.forEach((step, index) => {
      insertStep.run(result.lastInsertRowid, index + 1, null, step);
    });
  }
});
