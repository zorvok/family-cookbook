import { getRecipe } from './recipes.js';
import { completeJsonWithAI } from './aiProvider.js';

export const shoppingSections = [
  ['protein', 'Protein'],
  ['produce', 'Produce'],
  ['pantry', 'Pantry'],
  ['dairy', 'Dairy'],
  ['spice', 'Spices & Rubs'],
  ['other', 'Other']
];

export function buildShoppingList(recipeIds, scale = 1) {
  return sectionItems(buildMergedItems(recipeIds, scale));
}

export async function buildSmartShoppingList(recipeIds, scale = 1) {
  const fallback = buildShoppingList(recipeIds, scale);
  if (process.env.AI_SHOPPING_LIST === 'false') return fallback;

  try {
    const rawItems = collectShoppingItems(recipeIds, scale);
    if (!rawItems.length) return fallback;
    const parsed = await completeJsonWithAI({
      maxTokens: 3072,
      system: `You consolidate grocery lists for a family cookbook.
Return valid JSON only. Do not include markdown.
Combine like ingredients into one practical shopping item, including singular/plural variants and prep wording.
Examples: "4 garlic cloves, minced" plus "1 garlic clove, minced" becomes "5 garlic cloves"; "fresh rosemary, finely chopped" and "fresh rosemary sprig" can become one rosemary item with both quantities if exact conversion is uncertain.
Keep sections limited to: protein, produce, pantry, dairy, spice, other.
Preserve useful quantity information. If quantities cannot be mathematically combined, put both quantities in the amount string.
Return this exact shape:
{
  "sections": [
    {
      "type": "produce",
      "label": "Produce",
      "items": [
        { "amounts": ["5"], "name": "garlic cloves", "ingredient_type": "produce" }
      ]
    }
  ]
}`,
      prompt: JSON.stringify({
        sections: Object.fromEntries(shoppingSections),
        items: rawItems
      })
    });
    return normalizeAIShoppingList(parsed, fallback);
  } catch (error) {
    console.warn('AI shopping list consolidation failed, using fallback:', error.message);
    return fallback;
  }
}

function collectShoppingItems(recipeIds, scale = 1) {
  const items = [];
  for (const id of recipeIds.filter(Boolean)) {
    const recipe = getRecipe(id);
    if (!recipe) continue;
    for (const ingredient of recipe.ingredients) {
      items.push({
        recipe: recipe.title,
        section: ingredient.section,
        amount: scaleAmount(ingredient.amount, scale),
        unit: ingredient.unit || '',
        name: ingredient.name,
        ingredient_type: ingredient.ingredient_type || 'other'
      });
    }
  }
  return items;
}

function buildMergedItems(recipeIds, scale = 1) {
  const merged = new Map();

  for (const ingredient of collectShoppingItems(recipeIds, scale)) {
    const key = normalizeName(ingredient.name);
    const existing = merged.get(key) ?? {
      name: cleanDisplayName(ingredient.name),
      ingredient_type: ingredient.ingredient_type || 'other',
      amounts: []
    };
    const amount = [ingredient.amount, ingredient.unit].filter(Boolean).join(' ');
    if (amount) existing.amounts.push(amount);
    merged.set(key, existing);
  }

  return [...merged.values()];
}

function sectionItems(items) {
  return shoppingSections.map(([type, label]) => ({
    type,
    label,
    items: items
      .filter((item) => (item.ingredient_type || 'other') === type)
      .sort((a, b) => a.name.localeCompare(b.name))
  })).filter((section) => section.items.length);
}

function normalizeAIShoppingList(parsed, fallback) {
  const rawSections = Array.isArray(parsed) ? parsed : parsed.sections;
  if (!Array.isArray(rawSections)) return fallback;
  const labels = Object.fromEntries(shoppingSections);
  const allowed = new Set(shoppingSections.map(([type]) => type));
  return rawSections
    .map((section) => ({
      type: allowed.has(section.type) ? section.type : 'other',
      label: section.label || labels[section.type] || 'Other',
      items: (section.items || []).map((item) => ({
        name: item.name,
        amounts: Array.isArray(item.amounts) ? item.amounts : [item.amount || ''].filter(Boolean),
        ingredient_type: item.ingredient_type || section.type || 'other'
      })).filter((item) => item.name)
    }))
    .filter((section) => section.items.length);
}

function normalizeName(name) {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/,.*$/, '')
    .replace(/\b(finely|rough|thinly|chopped|minced|diced|peeled|trimmed|fresh|low-sodium|unsalted|large|small|medium)\b/g, '')
    .replace(/\bcloves\b/g, 'clove')
    .replace(/\bheads\b/g, 'head')
    .replace(/\bsprigs\b/g, 'sprig')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayName(name) {
  return name.replace(/,.*$/, '').trim();
}

function formatAmount(amount, unit, scale) {
  if (!amount && !unit) return '';
  const scaled = scaleAmount(amount, scale);
  return [scaled, unit].filter(Boolean).join(' ');
}

function scaleAmount(amount, scale) {
  if (!amount || Number(scale) === 1) return amount || '';
  const numeric = Number(String(amount).replace('~', ''));
  if (Number.isFinite(numeric)) {
    const value = Math.round(numeric * Number(scale) * 100) / 100;
    return String(amount).startsWith('~') ? `~${value}` : String(value);
  }
  return amount;
}
