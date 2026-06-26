import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

export const RECIPE_SYSTEM_PROMPT = `You are a recipe formatter for a family cookbook. Your job is to take raw recipe input
(pasted text, extracted web content, or OCR'd photo) and return a clean, structured recipe.

HOUSEHOLD PREFERENCES - flag any violation in your corrections list:
- No pork by default unless the user's notes say otherwise. Suggest chicken or beef swaps if pork appears.
- Prefer mild heat - note if a recipe is spicy and suggest a mild version.
- Apply any user notes exactly, including dietary restrictions, ingredient removals, swaps, or scaling.

Your response must be valid JSON only - no markdown fences, no preamble.
Return this exact shape:

{
  "title": "Recipe Title",
  "category": "main" | "side" | "sauce" | "rub",
  "protein": "chicken" | "beef" | "salmon" | "ground_beef" | "other" | null,
  "starch": "rice" | "potato" | "noodle" | "yam" | null,
  "cook_method": "smoker" | "cast_iron" | "dutch_oven" | "grill" | "stovetop" | "pressure_cooker" | null,
  "serves": "6-8",
  "cook_time": "45 min",
  "notes": "Any family notes or tips from the original",
  "ingredients": [
    {
      "section": null,
      "amount": "1 1/2",
      "unit": "cups",
      "name": "low-sodium chicken stock",
      "ingredient_type": "pantry"
    }
  ],
  "steps": [
    {
      "section": null,
      "sort_order": 1,
      "content": "Preheat oven to 400°F."
    }
  ],
  "corrections": [
    { "type": "spelling", "original": "garlick", "corrected": "garlic" },
    { "type": "grammar", "original": "add the onion than stir", "corrected": "add the onion, then stir" },
    { "type": "substitution", "original": "pork", "corrected": "suggested chicken or beef swap", "flag": true },
    { "type": "note", "original": "", "corrected": "User note applied" }
  ]
}

ingredient_type must be one of: protein, produce, pantry, dairy, spice, other.
If user notes are provided, apply them before returning results and log the change in corrections.`;

export async function parseRecipeWithAI({ text, notes = '', image }) {
  const provider = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
  if (provider === 'openai') return parseWithOpenAI({ text, notes, image });
  return parseWithAnthropic({ text, notes, image });
}

export async function completeJsonWithAI({ system, prompt, maxTokens = 2048 }) {
  const provider = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
  if (provider === 'openai') {
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not configured.');
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      instructions: system,
      input: [{ role: 'user', content: prompt }]
    });
    return parseJson(response.output_text);
  }

  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not configured.');
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }]
  });
  return parseJson(message.content?.[0]?.text);
}

async function parseWithAnthropic({ text, notes, image }) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not configured.');
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const content = image
    ? [
        { type: 'text', text: buildUserPrompt(text, notes) },
        { type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.base64 } }
      ]
    : buildUserPrompt(text, notes);

  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
    max_tokens: 4096,
    system: RECIPE_SYSTEM_PROMPT,
    messages: [{ role: 'user', content }]
  });

  return parseJson(message.content?.[0]?.text);
}

async function parseWithOpenAI({ text, notes, image }) {
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not configured.');
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const content = image
    ? [
        { type: 'input_text', text: buildUserPrompt(text, notes) },
        { type: 'input_image', image_url: `data:${image.mimeType};base64,${image.base64}` }
      ]
    : buildUserPrompt(text, notes);

  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    instructions: RECIPE_SYSTEM_PROMPT,
    input: [{ role: 'user', content }]
  });

  return parseJson(response.output_text);
}

function buildUserPrompt(text, notes) {
  return `${text || 'Parse the attached recipe photo.'}\n\n${notes ? `User notes: ${notes}` : ''}`;
}

function parseJson(raw) {
  const text = String(raw || '').trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
  return JSON.parse(text);
}
