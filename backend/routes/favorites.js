const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const router       = express.Router();

function toRecipe(r) {
  return {
    id:            String(r.id),
    title:         r.title,
    description:   r.description,
    ingredients:   r.ingredients,
    instructions:  r.instructions,
    cookTime:      r.cookTime,
    prepTime:      r.prepTime,
    servings:      r.servings,
    difficulty:    r.difficulty,
    category:      r.category,
    image:         r.image,
    calories:      r.calories,
    rating:        r.rating,
    tags:          r.tags,
    nutritionInfo: r.nutritionInfo,
  };
}

// ── GET /api/favorites ───────────────────────────────────────────────────────
// Authenticated – get all favorited recipes for the logged-in user
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);

  const rows = await prisma.favorite.findMany({
    where:   { userId },
    include: { recipe: true },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    favorites: rows.map(f => ({
      ...toRecipe(f.recipe),
      favoritedAt: f.createdAt,
    })),
    total: rows.length,
  });
}));

// ── POST /api/favorites/:recipeId ────────────────────────────────────────────
// Authenticated – add a recipe to favorites
router.post('/:recipeId', authenticate, asyncHandler(async (req, res) => {
  const userId   = parseInt(req.user.userId);
  const recipeId = parseInt(req.params.recipeId);

  // verify recipe exists
  const recipe = await prisma.recipe.findUnique({ where: { id: recipeId }, select: { id: true } });
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }

  // check if already favorited
  const existing = await prisma.favorite.findUnique({
    where: { userId_recipeId: { userId, recipeId } },
  });
  if (existing) {
    return res.status(409).json({ error: 'Recipe already in favorites' });
  }

  await prisma.favorite.create({ data: { userId, recipeId } });

  res.status(201).json({ message: 'Recipe added to favorites', recipeId: String(recipeId) });
}));

// ── DELETE /api/favorites/:recipeId ──────────────────────────────────────────
// Authenticated – remove a recipe from favorites
router.delete('/:recipeId', authenticate, asyncHandler(async (req, res) => {
  const userId   = parseInt(req.user.userId);
  const recipeId = parseInt(req.params.recipeId);

  const deleted = await prisma.favorite.deleteMany({
    where: { userId, recipeId },
  });

  if (deleted.count === 0) {
    return res.status(404).json({ error: 'Recipe not in favorites' });
  }

  res.json({ message: 'Recipe removed from favorites', recipeId: String(recipeId) });
}));

// ── GET /api/favorites/check/:recipeId ───────────────────────────────────────
// Authenticated – check if a specific recipe is favorited
router.get('/check/:recipeId', authenticate, asyncHandler(async (req, res) => {
  const userId   = parseInt(req.user.userId);
  const recipeId = parseInt(req.params.recipeId);

  const fav = await prisma.favorite.findUnique({
    where: { userId_recipeId: { userId, recipeId } },
    select: { id: true },
  });

  res.json({ isFavorited: !!fav, recipeId: String(recipeId) });
}));

// ── GET /api/favorites/recommendations ───────────────────────────────────────
// Authenticated – personalized recipe recommendations based on favorites
router.get('/recommendations', authenticate, asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);

  // get user's favorited recipes (via the relation)
  const favRows = await prisma.favorite.findMany({
    where:   { userId },
    include: { recipe: true },
  });
  const favRecipes = favRows.map(f => f.recipe);

  // if no favorites, fall back to top-rated recipes
  if (favRecipes.length === 0) {
    const topRated = await prisma.recipe.findMany({
      orderBy: { rating: 'desc' },
      take:    6,
    });
    return res.json({
      recommendations: topRated.map(r => ({
        ...toRecipe(r),
        reason: 'Top rated recipe',
      })),
      message: 'You have no favorites yet! Here are our top-rated recipes to get you started.',
    });
  }

  // get the IDs of favorited recipes to exclude them
  const favIds = favRecipes.map(r => r.id);

  // build preference profile from favorites
  const profile = buildPreferenceProfile(favRecipes);

  // get all non-favorited recipes
  const candidates = await prisma.recipe.findMany({
    where: { id: { notIn: favIds } },
  });

  // score each candidate against the preference profile
  const scored = candidates.map(recipe => {
    const { score, reasons } = scoreRecipe(recipe, profile);
    return { recipe, score, reasons };
  });

  // sort by score descending and take top 6
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 6).filter(s => s.score > 0);

  // if no good matches, return top-rated
  if (top.length === 0) {
    const topRated = await prisma.recipe.findMany({
      where:   { id: { notIn: favIds } },
      orderBy: { rating: 'desc' },
      take:    6,
    });
    return res.json({
      recommendations: topRated.map(r => ({
        ...toRecipe(r),
        reason: 'Highly rated by the community',
      })),
      message: 'Here are some highly rated recipes you haven\'t tried yet!',
    });
  }

  res.json({
    recommendations: top.map(({ recipe, reasons }) => ({
      ...toRecipe(recipe),
      reason: reasons[0] || 'Matches your taste profile',
    })),
    message: `Based on your ${favRecipes.length} favorite${favRecipes.length > 1 ? 's' : ''}, here are recipes you'll love!`,
    profile: {
      topCategories: profile.categories.slice(0, 3).map(c => c.name),
      topTags:       profile.tags.slice(0, 5).map(t => t.name),
      avgDifficulty: profile.avgDifficulty,
      avgCalories:   profile.avgCalories,
    },
  });
}));

// ── Recommendation engine helpers ────────────────────────────────────────────

function buildPreferenceProfile(favRecipes) {
  const catCounts = {};
  const tagCounts = {};
  const diffCounts = { easy: 0, medium: 0, hard: 0 };
  let totalCalories = 0;

  for (const r of favRecipes) {
    catCounts[r.category] = (catCounts[r.category] || 0) + 1;
    for (const tag of (r.tags || [])) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
    diffCounts[r.difficulty] = (diffCounts[r.difficulty] || 0) + 1;
    totalCalories += r.calories || 0;
  }

  const categories = Object.entries(catCounts)
    .map(([name, count]) => ({ name, count, weight: count / favRecipes.length }))
    .sort((a, b) => b.count - a.count);

  const tags = Object.entries(tagCounts)
    .map(([name, count]) => ({ name, count, weight: count / favRecipes.length }))
    .sort((a, b) => b.count - a.count);

  const avgDifficulty = Object.entries(diffCounts)
    .sort((a, b) => b[1] - a[1])[0][0];

  const avgCalories = Math.round(totalCalories / favRecipes.length);

  return { categories, tags, avgDifficulty, avgCalories, diffCounts, totalRecipes: favRecipes.length };
}

function scoreRecipe(recipe, profile) {
  let score = 0;
  const reasons = [];

  // Category match (strongest signal, up to 40 points)
  const catMatch = profile.categories.find(c => c.name === recipe.category);
  if (catMatch) {
    score += 40 * catMatch.weight;
    reasons.push(`Because you like ${recipe.category} recipes`);
  }

  // Tag overlap (up to 30 points)
  const recipeTags = recipe.tags || [];
  let tagMatchCount = 0;
  for (const tag of recipeTags) {
    const tagMatch = profile.tags.find(t => t.name === tag);
    if (tagMatch) {
      tagMatchCount++;
      score += 10 * tagMatch.weight;
    }
  }
  if (tagMatchCount > 0 && !catMatch) {
    const matchedTags = recipeTags.filter(t => profile.tags.some(pt => pt.name === t));
    reasons.push(`Matches your interest in ${matchedTags.slice(0, 2).join(' and ')}`);
  }

  // Difficulty match (up to 15 points)
  if (recipe.difficulty === profile.avgDifficulty) {
    score += 15;
    if (reasons.length === 0) {
      reasons.push(`Based on your preference for ${profile.avgDifficulty} recipes`);
    }
  }

  // Calorie range match (up to 15 points) — within 30% of average
  if (profile.avgCalories > 0) {
    const diff = Math.abs(recipe.calories - profile.avgCalories);
    const tolerance = profile.avgCalories * 0.3;
    if (diff <= tolerance) {
      score += 15 * (1 - diff / tolerance);
      if (reasons.length === 0) {
        reasons.push('Matches your typical calorie preference');
      }
    }
  }

  // Bonus for high rating
  const rating = parseFloat(recipe.rating) || 0;
  score += rating * 2; // up to 10 bonus points

  if (reasons.length === 0 && score > 0) {
    reasons.push('Highly rated by the community');
  }

  return { score, reasons };
}

module.exports = router;
