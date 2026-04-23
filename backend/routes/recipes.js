const express      = require('express');
const { prisma }   = require('../config/db');
const { Prisma }   = require('@prisma/client');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const adminOnly    = require('../middleware/adminOnly');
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
    rating:        typeof r.rating === 'object' ? parseFloat(r.rating) : r.rating,
    tags:          r.tags,
    nutritionInfo: r.nutritionInfo,
  };
}

// ── GET /api/recipes ──────────────────────────────────────────────────────────
// Uses $queryRaw for the search parameter (ILIKE on array elements via unnest)
// and standard Prisma for all other filters.
router.get('/', asyncHandler(async (req, res) => {
  const { search, category, difficulty, maxCookTime, tags } = req.query;

  // If no search term, we can use pure Prisma
  if (!search) {
    const where = {};
    if (category && category !== 'all')   where.category   = category;
    if (difficulty && difficulty !== 'all') where.difficulty = difficulty;
    if (maxCookTime)                       where.cookTime   = { lte: parseInt(maxCookTime, 10) };
    if (tags) {
      const tagList = tags.split(',').map(t => t.trim()).filter(Boolean);
      where.tags = { hasSome: tagList };
    }

    const rows = await prisma.recipe.findMany({ where, orderBy: { id: 'asc' } });
    return res.json({ recipes: rows.map(toRecipe), total: rows.length });
  }

  // With search: use $queryRaw for ILIKE on title/description/ingredients/tags
  const conditions = [];
  const params     = []; // positional params for Prisma.sql
  let idx = 1;

  // search — ILIKE on title, description, ingredients (unnest), tags (unnest)
  conditions.push(`(
    title ILIKE $${idx} OR description ILIKE $${idx}
    OR EXISTS (SELECT 1 FROM unnest(ingredients) AS ing WHERE ing ILIKE $${idx})
    OR EXISTS (SELECT 1 FROM unnest(tags) AS t WHERE t ILIKE $${idx})
  )`);
  params.push(`%${search}%`);
  idx++;

  if (category && category !== 'all') {
    conditions.push(`category = $${idx}`);
    params.push(category);
    idx++;
  }

  if (difficulty && difficulty !== 'all') {
    conditions.push(`difficulty = $${idx}`);
    params.push(difficulty);
    idx++;
  }

  if (maxCookTime) {
    conditions.push(`cook_time <= $${idx}`);
    params.push(parseInt(maxCookTime, 10));
    idx++;
  }

  if (tags) {
    const tagList = tags.split(',').map(t => t.trim()).filter(Boolean);
    conditions.push(`tags && $${idx}::text[]`);
    params.push(tagList);
    idx++;
  }

  const where = 'WHERE ' + conditions.join(' AND ');
  const sql   = `SELECT * FROM recipes ${where} ORDER BY id`;

  const rows = await prisma.$queryRawUnsafe(sql, ...params);
  const mapped = rows.map(r => toRecipe({
    ...r,
    cookTime:      r.cook_time,
    prepTime:      r.prep_time,
    nutritionInfo: r.nutrition_info,
  }));

  res.json({ recipes: mapped, total: mapped.length });
}));

// ── GET /api/recipes/meta/categories ──────────────────────────────────────────
router.get('/meta/categories', asyncHandler(async (req, res) => {
  const rows = await prisma.recipe.findMany({
    distinct: ['category'],
    select:   { category: true },
    orderBy:  { category: 'asc' },
  });
  res.json(rows.map(r => r.category));
}));

// ── GET /api/recipes/meta/featured ────────────────────────────────────────────
router.get('/meta/featured', asyncHandler(async (req, res) => {
  const rows = await prisma.recipe.findMany({
    where:   { rating: { gte: 4.7 } },
    orderBy: { rating: 'desc' },
    take:    6,
  });
  res.json(rows.map(toRecipe));
}));

// ── GET /api/recipes/:id ──────────────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const recipe = await prisma.recipe.findUnique({ where: { id: parseInt(req.params.id) } });
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  res.json(toRecipe(recipe));
}));

// ── POST /api/recipes ─────────────────────────────────────────────────────────
router.post('/', authenticate, adminOnly, asyncHandler(async (req, res) => {
  const {
    title, description, ingredients, instructions, cookTime, prepTime,
    servings, difficulty, category, image, calories, rating, tags, nutritionInfo,
  } = req.body;

  if (!title || !description || !category) {
    return res.status(400).json({ error: 'Title, description and category are required' });
  }

  const recipe = await prisma.recipe.create({
    data: {
      title,
      description,
      ingredients:   ingredients  || [],
      instructions:  instructions || [],
      cookTime:      cookTime     || 0,
      prepTime:      prepTime     || 0,
      servings:      servings     || 1,
      difficulty:    difficulty   || 'easy',
      category,
      image:         image        || '',
      calories:      calories     || 0,
      rating:        rating       || 0,
      tags:          tags         || [],
      nutritionInfo: nutritionInfo || {},
    },
  });

  res.status(201).json(toRecipe(recipe));
}));

// ── PUT /api/recipes/:id ──────────────────────────────────────────────────────
router.put('/:id', authenticate, adminOnly, asyncHandler(async (req, res) => {
  const {
    title, description, ingredients, instructions, cookTime, prepTime,
    servings, difficulty, category, image, calories, rating, tags, nutritionInfo,
  } = req.body;

  const id = parseInt(req.params.id);

  // Build data object with only provided fields (undefined fields are skipped by Prisma)
  const data = {};
  if (title        !== undefined) data.title        = title;
  if (description  !== undefined) data.description  = description;
  if (ingredients  !== undefined) data.ingredients   = ingredients;
  if (instructions !== undefined) data.instructions  = instructions;
  if (cookTime     !== undefined) data.cookTime      = cookTime;
  if (prepTime     !== undefined) data.prepTime      = prepTime;
  if (servings     !== undefined) data.servings      = servings;
  if (difficulty   !== undefined) data.difficulty     = difficulty;
  if (category     !== undefined) data.category      = category;
  if (image        !== undefined) data.image         = image;
  if (calories     !== undefined) data.calories      = calories;
  if (rating       !== undefined) data.rating        = rating;
  if (tags         !== undefined) data.tags          = tags;
  if (nutritionInfo !== undefined) data.nutritionInfo = nutritionInfo;

  try {
    const recipe = await prisma.recipe.update({ where: { id }, data });
    res.json(toRecipe(recipe));
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Recipe not found' });
    throw err;
  }
}));

// ── DELETE /api/recipes/:id ───────────────────────────────────────────────────
router.delete('/:id', authenticate, adminOnly, asyncHandler(async (req, res) => {
  try {
    await prisma.recipe.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Recipe deleted successfully' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Recipe not found' });
    throw err;
  }
}));

module.exports = router;
