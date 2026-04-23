const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const router       = express.Router();

// All meal-plan routes require authentication
router.use(authenticate);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ── Helper: format a meal plan for the API response ─────────────────────────
function toMealPlan(p) {
  return {
    id:        String(p.id),
    userId:    String(p.userId),
    name:      p.name,
    startDate: p.startDate,
    endDate:   p.endDate,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

// ── Helper: format a meal plan item for the API response ────────────────────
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

  // include recipe details if relation was included
  if (item.recipe) {
    base.recipe = {
      id:          String(item.recipe.id),
      title:       item.recipe.title,
      description: item.recipe.description,
      ingredients: item.recipe.ingredients,
      cookTime:    item.recipe.cookTime,
      prepTime:    item.recipe.prepTime,
      servings:    item.recipe.servings,
      difficulty:  item.recipe.difficulty,
      category:    item.recipe.category,
      image:       item.recipe.image,
      calories:    item.recipe.calories,
      rating:      item.recipe.rating,
      tags:        item.recipe.tags,
    };
  }

  return base;
}

// ── Helper: verify the meal plan belongs to the requesting user ──────────────
async function getUserMealPlan(planId, userId) {
  return prisma.mealPlan.findFirst({
    where: { id: parseInt(planId), userId: parseInt(userId) },
  });
}

// ── GET /api/meal-plans ──────────────────────────────────────────────────────
// Get all meal plans for the authenticated user
router.get('/', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);

  const rows = await prisma.mealPlan.findMany({
    where:   { userId },
    include: { _count: { select: { items: true } } },
    orderBy: { startDate: 'desc' },
  });

  res.json({
    mealPlans: rows.map(r => ({ ...toMealPlan(r), itemCount: r._count.items })),
    total:     rows.length,
  });
}));

// ── GET /api/meal-plans/:id ──────────────────────────────────────────────────
// Get a single meal plan with all its items (recipes included)
router.get('/:id', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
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

// ── POST /api/meal-plans ─────────────────────────────────────────────────────
// Create a new meal plan
router.post('/', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const { name, startDate, endDate } = req.body;

  if (!name || !startDate || !endDate) {
    return res.status(400).json({ error: 'name, startDate, and endDate are required' });
  }

  if (new Date(endDate) < new Date(startDate)) {
    return res.status(400).json({ error: 'endDate must be after startDate' });
  }

  const plan = await prisma.mealPlan.create({
    data: {
      userId,
      name,
      startDate: new Date(startDate),
      endDate:   new Date(endDate),
    },
  });

  res.status(201).json(toMealPlan(plan));
}));

// ── PUT /api/meal-plans/:id ──────────────────────────────────────────────────
// Update a meal plan's name or dates
router.put('/:id', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  const { name, startDate, endDate } = req.body;

  const data = {};
  if (name      !== undefined) data.name      = name;
  if (startDate !== undefined) data.startDate = new Date(startDate);
  if (endDate   !== undefined) data.endDate   = new Date(endDate);

  const updated = await prisma.mealPlan.update({
    where: { id: plan.id },
    data,
  });

  res.json(toMealPlan(updated));
}));

// ── DELETE /api/meal-plans/:id ───────────────────────────────────────────────
// Delete a meal plan (cascade deletes its items)
router.delete('/:id', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  await prisma.mealPlan.delete({ where: { id: plan.id } });
  res.json({ message: 'Meal plan deleted successfully' });
}));

// ── POST /api/meal-plans/:id/items ───────────────────────────────────────────
// Add a recipe to a meal plan
router.post('/:id/items', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  const { recipeId, dayOfWeek, mealType, servings } = req.body;

  if (recipeId === undefined || dayOfWeek === undefined || !mealType) {
    return res.status(400).json({ error: 'recipeId, dayOfWeek, and mealType are required' });
  }

  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return res.status(400).json({ error: 'dayOfWeek must be an integer between 0 (Sunday) and 6 (Saturday)' });
  }

  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(mealType)) {
    return res.status(400).json({ error: 'mealType must be breakfast, lunch, dinner, or snack' });
  }

  // verify recipe exists
  const recipe = await prisma.recipe.findUnique({ where: { id: parseInt(recipeId) }, select: { id: true } });
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }

  const item = await prisma.mealPlanItem.create({
    data: {
      mealPlanId: plan.id,
      recipeId:   parseInt(recipeId),
      dayOfWeek,
      mealType,
      servings: servings || 1,
    },
  });

  res.status(201).json(toMealPlanItem(item));
}));

// ── DELETE /api/meal-plans/:id/items/:itemId ─────────────────────────────────
// Remove a recipe from a meal plan
router.delete('/:id/items/:itemId', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  const deleted = await prisma.mealPlanItem.deleteMany({
    where: { id: parseInt(req.params.itemId), mealPlanId: plan.id },
  });

  if (deleted.count === 0) {
    return res.status(404).json({ error: 'Meal plan item not found' });
  }

  res.json({ message: 'Item removed from meal plan' });
}));

// ── GET /api/meal-plans/:id/shopping-list ────────────────────────────────────
// Auto-generate a consolidated shopping list from all recipes in the plan
router.get('/:id/shopping-list', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const plan = await getUserMealPlan(req.params.id, userId);
  if (!plan) return res.status(404).json({ error: 'Meal plan not found' });

  // fetch all items with recipe ingredients
  const items = await prisma.mealPlanItem.findMany({
    where:   { mealPlanId: plan.id },
    include: {
      recipe: { select: { servings: true, ingredients: true, title: true } },
    },
  });

  if (items.length === 0) {
    return res.json({
      mealPlan:     toMealPlan(plan),
      shoppingList: [],
      totalRecipes: 0,
      message:      'No recipes in this meal plan yet. Add some recipes to generate a shopping list!',
    });
  }

  // Collect all ingredients, adjusting for serving multiplier
  const ingredientMap = new Map();

  for (const item of items) {
    const multiplier = item.servings / item.recipe.servings;

    for (const ingredient of item.recipe.ingredients) {
      const normalized = ingredient.toLowerCase().trim();

      // Try to parse quantity from the ingredient string (e.g., "2 cups flour")
      const parsed = parseIngredient(ingredient);

      if (ingredientMap.has(normalized)) {
        const existing = ingredientMap.get(normalized);
        existing.count += 1;
        if (parsed.quantity && existing.quantity) {
          existing.quantity += parsed.quantity * multiplier;
        }
      } else {
        ingredientMap.set(normalized, {
          name:     ingredient,
          quantity: parsed.quantity ? parsed.quantity * multiplier : null,
          unit:     parsed.unit,
          category: categorizeIngredient(normalized),
          count:    1,
        });
      }
    }
  }

  // Group by category
  const shoppingList = [];
  const grouped = {};

  for (const [, item] of ingredientMap) {
    const cat = item.category;
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({
      name:     item.name,
      quantity: item.quantity,
      unit:     item.unit,
      neededBy: item.count === 1 ? '1 recipe' : `${item.count} recipes`,
    });
  }

  for (const [category, catItems] of Object.entries(grouped).sort()) {
    shoppingList.push({ category, items: catItems });
  }

  res.json({
    mealPlan:     toMealPlan(plan),
    shoppingList,
    totalRecipes: items.length,
    totalItems:   ingredientMap.size,
  });
}));

// ── Ingredient parsing helpers ───────────────────────────────────────────────

function parseIngredient(str) {
  const match = str.match(/^([\d./]+)\s*(\w+)?\s+(.+)/);
  if (match) {
    let qty = match[1];
    // handle fractions like 1/2
    if (qty.includes('/')) {
      const [num, den] = qty.split('/');
      qty = parseFloat(num) / parseFloat(den);
    } else {
      qty = parseFloat(qty);
    }
    return { quantity: isNaN(qty) ? null : qty, unit: match[2] || null, item: match[3] };
  }
  return { quantity: null, unit: null, item: str };
}

function categorizeIngredient(ingredient) {
  const produce = ['lettuce', 'tomato', 'onion', 'garlic', 'pepper', 'carrot', 'celery',
    'potato', 'mushroom', 'spinach', 'broccoli', 'avocado', 'lemon', 'lime', 'banana',
    'apple', 'berry', 'cucumber', 'zucchini', 'corn', 'pea', 'bean sprout', 'ginger',
    'basil', 'cilantro', 'parsley', 'mint', 'rosemary', 'thyme', 'jalap', 'chili',
    'scallion', 'shallot', 'kale', 'cabbage', 'radish', 'beet', 'squash', 'eggplant'];

  const dairy = ['milk', 'cheese', 'butter', 'cream', 'yogurt', 'sour cream', 'egg',
    'mozzarella', 'parmesan', 'cheddar', 'feta', 'ricotta', 'whipped cream'];

  const proteins = ['chicken', 'beef', 'pork', 'salmon', 'shrimp', 'tuna', 'turkey',
    'bacon', 'sausage', 'lamb', 'fish', 'tofu', 'tempeh', 'ham', 'steak', 'ground meat'];

  const grains = ['flour', 'bread', 'rice', 'pasta', 'noodle', 'tortilla', 'oat',
    'cereal', 'crouton', 'panko', 'breadcrumb', 'couscous', 'quinoa', 'spaghetti',
    'penne', 'fettuccine', 'wrap', 'bun', 'roll'];

  const pantry = ['oil', 'vinegar', 'sauce', 'salt', 'pepper', 'sugar', 'honey',
    'mustard', 'ketchup', 'mayo', 'soy sauce', 'broth', 'stock', 'spice', 'cumin',
    'paprika', 'cinnamon', 'vanilla', 'baking', 'cocoa', 'chocolate', 'nut', 'seed',
    'almond', 'walnut', 'peanut', 'sesame', 'coconut', 'maple', 'syrup', 'jam'];

  if (produce.some(p => ingredient.includes(p))) return 'Produce';
  if (dairy.some(d => ingredient.includes(d)))   return 'Dairy & Eggs';
  if (proteins.some(p => ingredient.includes(p))) return 'Meat & Seafood';
  if (grains.some(g => ingredient.includes(g)))  return 'Grains & Bread';
  if (pantry.some(p => ingredient.includes(p)))  return 'Pantry & Spices';
  return 'Other';
}

module.exports = router;
