const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const router       = express.Router();

// ── Helper: recalculate and persist the average rating for a recipe ──────────
async function recalculateRating(recipeId) {
  const agg = await prisma.review.aggregate({
    where: { recipeId },
    _avg:   { rating: true },
    _count: { rating: true },
  });

  const avg = agg._avg.rating !== null
    ? parseFloat(agg._avg.rating.toFixed(1))
    : 0;
  const reviewCount = agg._count.rating;

  await prisma.recipe.update({
    where: { id: recipeId },
    data:  { rating: avg },
  });

  return { averageRating: avg, reviewCount };
}

// ── Helper: format a review for the API response ─────────────────────────────
function toReview(r) {
  return {
    id:        String(r.id),
    userId:    String(r.userId),
    recipeId:  String(r.recipeId),
    rating:    r.rating,
    comment:   r.comment,
    username:  r.user?.username || null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

// ── GET /api/recipes/:recipeId/reviews ────────────────────────────────────────
// Public – get all reviews for a recipe (with reviewer usernames)
router.get('/recipes/:recipeId/reviews', asyncHandler(async (req, res) => {
  const recipeId = parseInt(req.params.recipeId);

  // verify recipe exists
  const recipe = await prisma.recipe.findUnique({ where: { id: recipeId }, select: { id: true } });
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }

  const reviews = await prisma.review.findMany({
    where:   { recipeId },
    include: { user: { select: { username: true } } },
    orderBy: { createdAt: 'desc' },
  });

  // aggregate info
  const agg = await prisma.review.aggregate({
    where: { recipeId },
    _avg:   { rating: true },
    _count: { rating: true },
  });

  res.json({
    reviews:       reviews.map(toReview),
    averageRating: agg._avg.rating !== null ? parseFloat(agg._avg.rating.toFixed(1)) : 0,
    reviewCount:   agg._count.rating,
  });
}));

// ── POST /api/recipes/:recipeId/reviews ───────────────────────────────────────
// Authenticated – create or update a review (one per user per recipe)
router.post('/recipes/:recipeId/reviews', authenticate, asyncHandler(async (req, res) => {
  const recipeId = parseInt(req.params.recipeId);
  const { rating, comment } = req.body;
  const userId = parseInt(req.user.userId);

  // validate rating
  if (!rating || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5' });
  }

  // verify recipe exists
  const recipe = await prisma.recipe.findUnique({ where: { id: recipeId }, select: { id: true } });
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }

  // upsert: insert or update if user already reviewed this recipe
  const review = await prisma.review.upsert({
    where:  { userId_recipeId: { userId, recipeId } },
    update: { rating, comment: comment || '' },
    create: { userId, recipeId, rating, comment: comment || '' },
    include: { user: { select: { username: true } } },
  });

  // recalculate the recipe's average rating
  const stats = await recalculateRating(recipeId);

  res.status(201).json({
    review: toReview(review),
    ...stats,
  });
}));

// ── PUT /api/reviews/:id ──────────────────────────────────────────────────────
// Authenticated – edit own review
router.put('/reviews/:id', authenticate, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const { rating, comment } = req.body;
  const userId = parseInt(req.user.userId);

  // validate rating if provided
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5' });
  }

  // fetch the review
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Review not found' });
  }

  // only the author can edit
  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'You can only edit your own reviews' });
  }

  // build data with only provided fields
  const data = {};
  if (rating  !== undefined) data.rating  = rating;
  if (comment !== undefined) data.comment = comment;

  const updated = await prisma.review.update({
    where:   { id },
    data,
    include: { user: { select: { username: true } } },
  });

  // recalculate the recipe's average rating
  const stats = await recalculateRating(updated.recipeId);

  res.json({
    review: toReview(updated),
    ...stats,
  });
}));

// ── DELETE /api/reviews/:id ───────────────────────────────────────────────────
// Authenticated – delete own review, or any review if admin
router.delete('/reviews/:id', authenticate, asyncHandler(async (req, res) => {
  const id     = parseInt(req.params.id);
  const userId = parseInt(req.user.userId);
  const role   = req.user.role;

  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Review not found' });
  }

  // only the author or an admin can delete
  if (existing.userId !== userId && role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own reviews' });
  }

  const recipeId = existing.recipeId;
  await prisma.review.delete({ where: { id } });

  // recalculate the recipe's average rating
  const stats = await recalculateRating(recipeId);

  res.json({ message: 'Review deleted successfully', ...stats });
}));

module.exports = router;
