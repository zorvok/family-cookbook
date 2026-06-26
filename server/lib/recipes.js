import { db, transaction } from '../db/db.js';

const recipeFields = `
  id, title, category, protein, starch, cook_method, serves_min, serves_max,
  cook_time, notes, photo_path, source_url, created_at
`;

export function listRecipes({ protein, method, category, q } = {}) {
  const where = [];
  const params = {};

  if (category && category !== 'all') {
    where.push('category = @category');
    params.category = category;
  }
  if (protein && protein !== 'all') {
    where.push('protein = @protein');
    params.protein = protein;
  }
  if (method && method !== 'all') {
    where.push('cook_method = @method');
    params.method = method;
  }
  if (q) {
    where.push('(title LIKE @q OR notes LIKE @q)');
    params.q = `%${q}%`;
  }

  const sql = `
    SELECT ${recipeFields},
      (SELECT COUNT(*) FROM ingredients WHERE recipe_id = recipes.id) AS ingredient_count
    FROM recipes
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY datetime(created_at) DESC, id DESC
  `;
  return db.prepare(sql).all(params);
}

export function getRecipe(id) {
  const recipe = db.prepare(`SELECT ${recipeFields} FROM recipes WHERE id = ?`).get(id);
  if (!recipe) return null;
  recipe.ingredients = db.prepare('SELECT * FROM ingredients WHERE recipe_id = ? ORDER BY sort_order, id').all(id);
  recipe.ingredients = addIngredientLinks(recipe.ingredients, id);
  recipe.steps = db.prepare('SELECT * FROM steps WHERE recipe_id = ? ORDER BY sort_order, id').all(id);
  return recipe;
}

export const createRecipe = transaction((recipe) => {
  const serves = parseServes(recipe.serves);
  const result = db.prepare(`
    INSERT INTO recipes (
      title, category, protein, starch, cook_method, serves_min, serves_max,
      cook_time, notes, photo_path, source_url
    ) VALUES (
      @title, @category, @protein, @starch, @cook_method, @serves_min, @serves_max,
      @cook_time, @notes, @photo_path, @source_url
    )
  `).run({
    title: recipe.title,
    category: recipe.category,
    protein: recipe.protein ?? null,
    starch: recipe.starch ?? null,
    cook_method: recipe.cook_method ?? null,
    serves_min: recipe.serves_min ?? serves.min,
    serves_max: recipe.serves_max ?? serves.max,
    cook_time: recipe.cook_time ?? '',
    notes: recipe.notes ?? '',
    photo_path: recipe.photo_path ?? null,
    source_url: recipe.source_url ?? null
  });

  replaceRecipeChildren(result.lastInsertRowid, recipe.ingredients ?? [], recipe.steps ?? []);
  return getRecipe(result.lastInsertRowid);
});

export const updateRecipe = transaction((id, recipe) => {
  const current = getRecipe(id);
  if (!current) return null;
  const serves = parseServes(recipe.serves);
  db.prepare(`
    UPDATE recipes SET
      title = @title,
      category = @category,
      protein = @protein,
      starch = @starch,
      cook_method = @cook_method,
      serves_min = @serves_min,
      serves_max = @serves_max,
      cook_time = @cook_time,
      notes = @notes,
      photo_path = @photo_path,
      source_url = @source_url
    WHERE id = @id
  `).run({
    id,
    title: recipe.title ?? current.title,
    category: recipe.category ?? current.category,
    protein: recipe.protein ?? null,
    starch: recipe.starch ?? null,
    cook_method: recipe.cook_method ?? null,
    serves_min: recipe.serves_min ?? serves.min ?? current.serves_min,
    serves_max: recipe.serves_max ?? serves.max ?? current.serves_max,
    cook_time: recipe.cook_time ?? current.cook_time,
    notes: recipe.notes ?? current.notes,
    photo_path: recipe.photo_path ?? current.photo_path,
    source_url: recipe.source_url ?? current.source_url
  });
  replaceRecipeChildren(id, recipe.ingredients ?? current.ingredients, recipe.steps ?? current.steps);
  return getRecipe(id);
});

export function deleteRecipe(id) {
  return db.prepare('DELETE FROM recipes WHERE id = ?').run(id).changes > 0;
}

export function setRecipePhoto(id, photoPath) {
  db.prepare('UPDATE recipes SET photo_path = ? WHERE id = ?').run(photoPath, id);
  return getRecipe(id);
}

function replaceRecipeChildren(recipeId, ingredients, steps) {
  db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(recipeId);
  db.prepare('DELETE FROM steps WHERE recipe_id = ?').run(recipeId);

  const insertIngredient = db.prepare(`
    INSERT INTO ingredients (recipe_id, section, sort_order, amount, unit, name, ingredient_type)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  ingredients.forEach((ingredient, index) => {
    insertIngredient.run(
      recipeId,
      ingredient.section ?? null,
      ingredient.sort_order ?? index + 1,
      ingredient.amount ?? '',
      ingredient.unit ?? '',
      ingredient.name,
      ingredient.ingredient_type ?? 'other'
    );
  });

  const insertStep = db.prepare(`
    INSERT INTO steps (recipe_id, sort_order, section, content)
    VALUES (?, ?, ?, ?)
  `);
  steps.forEach((step, index) => {
    const content = typeof step === 'string' ? step : step.content;
    insertStep.run(recipeId, step.sort_order ?? index + 1, step.section ?? null, content);
  });
}

function addIngredientLinks(ingredients, currentRecipeId) {
  const linkableRecipes = db.prepare(`
    SELECT id, title, category
    FROM recipes
    WHERE id != ? AND category IN ('sauce', 'rub')
  `).all(currentRecipeId);

  return ingredients.map((ingredient) => {
    const ingredientKey = normalizeForLink(ingredient.name);
    const linked = linkableRecipes.find((recipe) => ingredientKey.includes(normalizeForLink(recipe.title)));
    if (!linked) return ingredient;
    return {
      ...ingredient,
      linked_recipe_id: linked.id,
      linked_recipe_title: linked.title,
      linked_recipe_category: linked.category
    };
  });
}

function normalizeForLink(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseServes(value) {
  if (!value || typeof value !== 'string') return { min: null, max: null };
  const nums = value.match(/\d+/g)?.map(Number) ?? [];
  return { min: nums[0] ?? null, max: nums[1] ?? nums[0] ?? null };
}
