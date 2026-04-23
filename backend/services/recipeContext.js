const { prisma } = require('../config/db');

let cachedContext = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetches all recipes from the DB and returns a compact text representation
 * suitable for injecting into a GPT system prompt.
 *
 * Results are cached for 5 minutes to avoid a DB query on every chat message.
 * Each recipe is ~80-100 tokens, so 25 recipes ≈ 2,000-2,500 tokens.
 */
async function getRecipeContext() {
  const now = Date.now();
  if (cachedContext && (now - cacheTimestamp) < CACHE_TTL) {
    return cachedContext;
  }

  const rows = await prisma.recipe.findMany({ orderBy: { id: 'asc' } });

  const lines = rows.map(r =>
    `[#${r.id}] ${r.title} | ${r.category} | ${r.difficulty} | ` +
    `${r.cookTime + r.prepTime}min total | ${r.calories}cal | ` +
    `Rating: ${r.rating} | ` +
    `Ingredients: ${r.ingredients.join(', ')} | ` +
    `Tags: ${(r.tags || []).join(', ')}`
  );

  cachedContext = lines.join('\n');
  cacheTimestamp = now;
  return cachedContext;
}

module.exports = { getRecipeContext };
