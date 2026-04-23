const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const adminOnly    = require('../middleware/adminOnly');
const router       = express.Router();

router.use(authenticate, adminOnly);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ── Formatters ───────────────────────────────────────────────────────────────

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

function sanitizeUser(u) {
  return { id: String(u.id), username: u.username, email: u.email, role: u.role };
}

function toReview(r) {
  return {
    id:         String(r.id),
    userId:     String(r.userId),
    recipeId:   String(r.recipeId),
    rating:     r.rating,
    comment:    r.comment,
    username:   r.user?.username || null,
    recipeTitle: r.recipe?.title || null,
    createdAt:  r.createdAt,
    updatedAt:  r.updatedAt,
  };
}

function toMealPlan(p) {
  return {
    id:        String(p.id),
    userId:    String(p.userId),
    username:  p.user?.username || null,
    name:      p.name,
    startDate: p.startDate,
    endDate:   p.endDate,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function toMealPlanItem(item) {
  const base = {
    id:         String(item.id),
    mealPlanId: String(item.mealPlanId),
    recipeId:   String(item.recipeId),
    dayOfWeek:  item.dayOfWeek,
    dayName:    DAY_NAMES[item.dayOfWeek],
    mealType:   item.mealType,
    servings:   item.servings,
    createdAt:  item.createdAt,
  };

  if (item.recipe) {
    base.recipe = {
      id:         String(item.recipe.id),
      title:      item.recipe.title,
      category:   item.recipe.category,
      image:      item.recipe.image,
      calories:   item.recipe.calories,
      difficulty: item.recipe.difficulty,
    };
  }

  return base;
}

// ── Helper: recalculate recipe rating after review mutations ─────────────────
async function recalculateRating(recipeId) {
  const agg = await prisma.review.aggregate({
    where: { recipeId },
    _avg:   { rating: true },
    _count: { rating: true },
  });

  const avg = agg._avg.rating !== null
    ? parseFloat(agg._avg.rating.toFixed(1))
    : 0;

  await prisma.recipe.update({
    where: { id: recipeId },
    data:  { rating: avg },
  });

  return { averageRating: avg, reviewCount: agg._count.rating };
}

// ═════════════════════════════════════════════════════════════════════════════
// STATS
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get('/stats', asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalRecipes,
    adminUsers,
    regularUsers,
    totalReviews,
    totalMealPlans,
    totalFavorites,
    byDifficultyRaw,
    byCategoryRaw,
    categoriesRaw,
  ] = await prisma.$transaction([
    prisma.user.count(),
    prisma.recipe.count(),
    prisma.user.count({ where: { role: 'admin' } }),
    prisma.user.count({ where: { role: 'user' } }),
    prisma.review.count(),
    prisma.mealPlan.count(),
    prisma.favorite.count(),
    prisma.recipe.groupBy({ by: ['difficulty'], _count: { _all: true } }),
    prisma.recipe.groupBy({ by: ['category'],   _count: { _all: true } }),
    prisma.recipe.findMany({ distinct: ['category'], select: { category: true } }),
  ]);

  const byDifficulty = {};
  for (const row of byDifficultyRaw) byDifficulty[row.difficulty] = row._count._all;

  const byCategory = {};
  for (const row of byCategoryRaw) byCategory[row.category] = row._count._all;

  res.json({
    totalUsers,
    totalRecipes,
    totalCategories: categoriesRaw.length,
    adminUsers,
    regularUsers,
    totalReviews,
    totalMealPlans,
    totalFavorites,
    byDifficulty,
    byCategory,
  });
}));

// ═════════════════════════════════════════════════════════════════════════════
// USERS
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get('/users', asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    select:  { id: true, username: true, email: true, role: true },
    orderBy: { id: 'asc' },
  });
  res.json(users.map(sanitizeUser));
}));

// ── PUT /api/admin/users/:id ──────────────────────────────────────────────────
router.put('/users/:id', asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!role || !['user', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Valid role (user or admin) is required' });
  }

  try {
    const user = await prisma.user.update({
      where:  { id: parseInt(req.params.id) },
      data:   { role },
      select: { id: true, username: true, email: true, role: true },
    });
    res.json(sanitizeUser(user));
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'User not found' });
    throw err;
  }
}));

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────
router.delete('/users/:id', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);

  const user = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.role === 'admin') {
    return res.status(400).json({ error: 'Cannot delete an admin user' });
  }

  await prisma.user.delete({ where: { id } });
  res.json({ message: 'User deleted successfully' });
}));

// ═════════════════════════════════════════════════════════════════════════════
// RECIPES
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/recipes ────────────────────────────────────────────────────
router.get('/recipes', asyncHandler(async (req, res) => {
  const recipes = await prisma.recipe.findMany({ orderBy: { id: 'asc' } });
  res.json(recipes.map(toRecipe));
}));

// ── DELETE /api/admin/recipes/:id ─────────────────────────────────────────────
router.delete('/recipes/:id', asyncHandler(async (req, res) => {
  try {
    await prisma.recipe.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Recipe deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Recipe not found' });
    throw err;
  }
}));

// ═════════════════════════════════════════════════════════════════════════════
// REVIEWS  (new — admin can list all, edit any, delete any)
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/reviews ────────────────────────────────────────────────────
// List ALL reviews across all users. Supports optional ?recipeId= and ?userId= filters.
router.get('/reviews', asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.recipeId) where.recipeId = parseInt(req.query.recipeId);
  if (req.query.userId)   where.userId   = parseInt(req.query.userId);

  const reviews = await prisma.review.findMany({
    where,
    include: {
      user:   { select: { username: true } },
      recipe: { select: { title: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ reviews: reviews.map(toReview), total: reviews.length });
}));

// ── PUT /api/admin/reviews/:id ────────────────────────────────────────────────
// Admin can edit any review (rating and/or comment).
router.put('/reviews/:id', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const { rating, comment } = req.body;

  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5' });
  }

  const data = {};
  if (rating  !== undefined) data.rating  = rating;
  if (comment !== undefined) data.comment = comment;

  if (Object.keys(data).length === 0) {
    return res.status(400).json({ error: 'Provide rating and/or comment to update' });
  }

  try {
    const review = await prisma.review.update({
      where: { id },
      data,
      include: {
        user:   { select: { username: true } },
        recipe: { select: { title: true } },
      },
    });

    const stats = await recalculateRating(review.recipeId);

    res.json({ review: toReview(review), ...stats });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Review not found' });
    throw err;
  }
}));

// ── DELETE /api/admin/reviews/:id ─────────────────────────────────────────────
// Admin can delete any review.
router.delete('/reviews/:id', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);

  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Review not found' });
  }

  await prisma.review.delete({ where: { id } });

  const stats = await recalculateRating(existing.recipeId);

  res.json({ message: 'Review deleted successfully', ...stats });
}));

// ═════════════════════════════════════════════════════════════════════════════
// MEAL PLANS  (new — admin can list all, view any, delete any)
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/meal-plans ─────────────────────────────────────────────────
// List ALL meal plans across all users. Supports optional ?userId= filter.
router.get('/meal-plans', asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.userId) where.userId = parseInt(req.query.userId);

  const plans = await prisma.mealPlan.findMany({
    where,
    include: {
      user:   { select: { username: true } },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    mealPlans: plans.map(p => ({
      ...toMealPlan(p),
      itemCount: p._count.items,
    })),
    total: plans.length,
  });
}));

// ── GET /api/admin/meal-plans/:id ─────────────────────────────────────────────
// View any user's meal plan with its items and recipe details.
router.get('/meal-plans/:id', asyncHandler(async (req, res) => {
  const plan = await prisma.mealPlan.findUnique({
    where:   { id: parseInt(req.params.id) },
    include: { user: { select: { username: true } } },
  });

  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  const items = await prisma.mealPlanItem.findMany({
    where:   { mealPlanId: plan.id },
    include: { recipe: true },
    orderBy: [{ dayOfWeek: 'asc' }, { mealType: 'asc' }],
  });

  res.json({
    ...toMealPlan(plan),
    items: items.map(toMealPlanItem),
  });
}));

// ── DELETE /api/admin/meal-plans/:id ──────────────────────────────────────────
// Admin can delete any user's meal plan (cascade deletes items).
router.delete('/meal-plans/:id', asyncHandler(async (req, res) => {
  try {
    await prisma.mealPlan.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Meal plan deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Meal plan not found' });
    throw err;
  }
}));

// ═════════════════════════════════════════════════════════════════════════════
// FAVORITES  (new — admin can list all, delete any)
// ═════════════════════════════════════════════════════════════════════════════

// ── GET /api/admin/favorites ──────────────────────────────────────────────────
// List ALL favorites across all users. Supports optional ?userId= and ?recipeId= filters.
router.get('/favorites', asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.userId)   where.userId   = parseInt(req.query.userId);
  if (req.query.recipeId) where.recipeId = parseInt(req.query.recipeId);

  const favorites = await prisma.favorite.findMany({
    where,
    include: {
      user:   { select: { username: true } },
      recipe: { select: { id: true, title: true, category: true, image: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    favorites: favorites.map(f => ({
      id:          String(f.id),
      userId:      String(f.userId),
      username:    f.user?.username || null,
      recipeId:    String(f.recipeId),
      recipeTitle: f.recipe?.title || null,
      recipeCategory: f.recipe?.category || null,
      recipeImage: f.recipe?.image || null,
      favoritedAt: f.createdAt,
    })),
    total: favorites.length,
  });
}));

// ── DELETE /api/admin/favorites/:id ───────────────────────────────────────────
// Admin can remove any user's favorite.
router.delete('/favorites/:id', asyncHandler(async (req, res) => {
  try {
    await prisma.favorite.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Favorite removed successfully' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Favorite not found' });
    throw err;
  }
}));

module.exports = router;
