const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const authenticate = require('../middleware/authenticate');
const { getClient, MODEL } = require('../config/openai');
const router       = express.Router();

// All meal-plan routes require authentication
router.use(authenticate);

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const AI_MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];

function parseDateOnly(value) {
  if (!value || typeof value !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return formatDateOnly(date) === value ? date : null;
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function parseJsonResponse(raw) {
  if (!raw || typeof raw !== 'string') throw new Error('Empty response from OpenAI');
  return JSON.parse(raw);
}

function buildAiMealPlanPrompt({
  goal,
  startDate,
  endDate,
  recipes,
  targetDailyCalories,
  calorieTolerance,
  calorieFeedback,
}) {
  const catalog = recipes.map(r =>
    `- [#${r.id}] ${r.title} | ${r.category} | ${r.difficulty} | ` +
    `${r.prepTime + r.cookTime}min | ${r.calories}cal/serving | ` +
    `Ingredients: ${r.ingredients.join(', ')} | Tags: ${(r.tags || []).join(', ')}`
  ).join('\n');

  const calorieTargetText = targetDailyCalories
    ? `Target daily calories: ${targetDailyCalories} calories per day.
Acceptable daily range: ${targetDailyCalories - calorieTolerance} to ${targetDailyCalories + calorieTolerance} calories.
Recipe calories in the catalog are per serving. Daily total = sum(recipe calories per serving * that meal's servings).
You must choose an integer servings value for every meal so each day lands inside the acceptable range.
Every day must land inside the acceptable range.`
    : 'No target daily calorie amount was provided; use the goal text to guide recipe selection.';

  return `You generate saved weekly meal plans for Smart Recipe Assistant.
Create a complete 7-day plan from ${startDate} through ${endDate}.
User goal: ${goal}
${calorieTargetText}
${calorieFeedback || ''}

Rules:
- Use only recipe IDs from the database catalog below. Never invent a recipe ID.
- Fill exactly breakfast, lunch, and dinner for each dayOfWeek 0 through 6.
- dayOfWeek values are 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday.
- Use mealType values exactly: breakfast, lunch, dinner.
- Prefer variety, match the user's stated goal, and satisfy the calorie target when provided.
- Choose servings per meal, not one global serving value. Use 1-6 integer servings per meal.
- For bulking or high-calorie targets, increase servings and choose more calorie-dense recipes.

RECIPE CATALOG:
${catalog}

You MUST respond in this exact JSON format and nothing else:
{
  "name": "Short weekly plan name",
  "message": "One sentence explaining the plan.",
  "items": [
    { "dayOfWeek": 0, "mealType": "breakfast", "recipeId": "1", "servings": 2, "reason": "Why this fits" },
    { "dayOfWeek": 0, "mealType": "lunch", "recipeId": "5", "servings": 2, "reason": "Why this fits" },
    { "dayOfWeek": 0, "mealType": "dinner", "recipeId": "3", "servings": 1, "reason": "Why this fits" }
  ]
}`;
}

function validateAiMealPlanItems(items, recipes) {
  if (!Array.isArray(items)) {
    throw new Error('AI response is missing items');
  }

  if (items.length !== 21) {
    throw new Error('AI response must include exactly 21 meal items');
  }

  const recipeIds = new Set(recipes.map(r => String(r.id)));
  const seenSlots = new Set();
  const normalized = [];

  for (const item of items) {
    const dayOfWeek = Number(item.dayOfWeek);
    const mealType = String(item.mealType || '').toLowerCase();
    const recipeIdString = String(item.recipeId || '').trim();
    const itemServings = item.servings === undefined ? 1 : Number(item.servings);

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      throw new Error(`Invalid dayOfWeek: ${item.dayOfWeek}`);
    }

    if (!AI_MEAL_TYPES.includes(mealType)) {
      throw new Error(`Invalid mealType: ${item.mealType}`);
    }

    if (!recipeIds.has(recipeIdString)) {
      throw new Error(`AI selected recipe ID ${recipeIdString || '(empty)'} which is not in the database`);
    }

    if (!Number.isInteger(itemServings) || itemServings < 1 || itemServings > 6) {
      throw new Error(`Invalid servings for ${DAY_NAMES[dayOfWeek]} ${mealType}: ${item.servings}`);
    }

    const slot = `${dayOfWeek}:${mealType}`;
    if (seenSlots.has(slot)) {
      throw new Error(`Duplicate meal slot: ${slot}`);
    }
    seenSlots.add(slot);

    normalized.push({
      recipeId: parseInt(recipeIdString, 10),
      dayOfWeek,
      mealType,
      servings: itemServings,
    });
  }

  for (let day = 0; day <= 6; day++) {
    for (const mealType of AI_MEAL_TYPES) {
      const slot = `${day}:${mealType}`;
      if (!seenSlots.has(slot)) {
        throw new Error(`Missing meal slot: ${slot}`);
      }
    }
  }

  return normalized.sort((a, b) =>
    a.dayOfWeek - b.dayOfWeek || AI_MEAL_TYPES.indexOf(a.mealType) - AI_MEAL_TYPES.indexOf(b.mealType)
  );
}

function parseTargetDailyCalories(value) {
  if (value === undefined || value === null || value === '') {
    return { value: null, error: null };
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 800 || parsed > 5000) {
    return { value: null, error: 'targetDailyCalories must be an integer between 800 and 5000' };
  }

  return { value: parsed, error: null };
}

function getCalorieTolerance(targetDailyCalories) {
  return Math.max(200, Math.round(targetDailyCalories * 0.2));
}

function calculateDailyCalories(items, recipes) {
  const recipeById = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const totals = DAY_NAMES.map((dayName, dayOfWeek) => ({ dayOfWeek, dayName, calories: 0 }));

  for (const item of items) {
    const recipe = recipeById.get(item.recipeId);
    if (!recipe) continue;
    totals[item.dayOfWeek].calories += Math.round((recipe.calories || 0) * item.servings);
  }

  return totals;
}

function calibrateServingsToTarget(items, recipes, targetDailyCalories) {
  if (!targetDailyCalories) return items;

  const recipeById = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const calibrated = items.map(item => ({ ...item }));

  for (let day = 0; day <= 6; day++) {
    const dayItems = AI_MEAL_TYPES
      .map(mealType => calibrated.find(item => item.dayOfWeek === day && item.mealType === mealType))
      .filter(Boolean);

    if (dayItems.length !== 3) continue;

    let bestCombo = dayItems.map(item => item.servings);
    let bestDiff = Infinity;

    for (let breakfastServings = 1; breakfastServings <= 6; breakfastServings++) {
      for (let lunchServings = 1; lunchServings <= 6; lunchServings++) {
        for (let dinnerServings = 1; dinnerServings <= 6; dinnerServings++) {
          const servingsCombo = [breakfastServings, lunchServings, dinnerServings];
          const calories = dayItems.reduce((total, item, index) => {
            const recipe = recipeById.get(item.recipeId);
            return total + ((recipe?.calories || 0) * servingsCombo[index]);
          }, 0);
          const diff = Math.abs(calories - targetDailyCalories);

          if (diff < bestDiff) {
            bestDiff = diff;
            bestCombo = servingsCombo;
          }
        }
      }
    }

    dayItems.forEach((item, index) => {
      item.servings = bestCombo[index];
    });
  }

  return calibrated;
}

function getOutOfRangeDays(dailyCalories, targetDailyCalories, calorieTolerance) {
  const min = targetDailyCalories - calorieTolerance;
  const max = targetDailyCalories + calorieTolerance;
  return dailyCalories.filter(day => day.calories < min || day.calories > max);
}

function formatDailyCalories(dailyCalories) {
  return dailyCalories
    .map(day => `${day.dayName}: ${day.calories}cal`)
    .join(', ');
}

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

// POST /api/meal-plans/ai-generate -- create a complete AI weekly plan
router.post('/ai-generate', asyncHandler(async (req, res) => {
  const userId = parseInt(req.user.userId);
  const goal = typeof req.body.goal === 'string' ? req.body.goal.trim() : '';
  const start = parseDateOnly(req.body.startDate);
  const targetResult = parseTargetDailyCalories(req.body.targetDailyCalories);

  if (!goal) {
    return res.status(400).json({ error: 'goal is required' });
  }

  if (!start) {
    return res.status(400).json({ error: 'startDate must be a valid YYYY-MM-DD date' });
  }

  if (targetResult.error) {
    return res.status(400).json({ error: targetResult.error });
  }

  const client = getClient();
  if (!client) {
    return res.status(503).json({ error: 'OpenAI is required to generate a weekly meal plan' });
  }

  const recipes = await prisma.recipe.findMany({ orderBy: { id: 'asc' } });
  if (recipes.length === 0) {
    return res.status(409).json({ error: 'No recipes are available for meal planning' });
  }

  const end = addDays(start, 6);
  const startDate = formatDateOnly(start);
  const endDate = formatDateOnly(end);
  let parsed;
  let items;
  let dailyCalories = [];
  let calorieFeedback = '';
  let lastError = null;
  const targetDailyCalories = targetResult.value;
  const calorieTolerance = targetDailyCalories ? getCalorieTolerance(targetDailyCalories) : null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: MODEL,
        messages: [{
          role: 'system',
          content: buildAiMealPlanPrompt({
            goal,
            startDate,
            endDate,
            recipes,
            targetDailyCalories,
            calorieTolerance,
            calorieFeedback,
          }),
        }],
        max_tokens: 1500,
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      parsed = parseJsonResponse(completion.choices[0]?.message?.content);
      items = validateAiMealPlanItems(parsed.items, recipes);
      items = calibrateServingsToTarget(items, recipes, targetDailyCalories);
      dailyCalories = calculateDailyCalories(items, recipes);

      if (targetDailyCalories) {
        const outOfRange = getOutOfRangeDays(dailyCalories, targetDailyCalories, calorieTolerance);
        if (outOfRange.length > 0) {
          lastError = new Error(
            `Daily calories outside target ${targetDailyCalories} +/- ${calorieTolerance}: ${formatDailyCalories(dailyCalories)}`
          );
          calorieFeedback =
            `\nPrevious attempt was rejected because daily calories were not close enough: ${formatDailyCalories(dailyCalories)}. ` +
            `Regenerate the full plan with better recipe choices and per-meal servings so every day is between ` +
            `${targetDailyCalories - calorieTolerance} and ${targetDailyCalories + calorieTolerance} calories.`;
          continue;
        }
      }

      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      calorieFeedback = `\nPrevious attempt failed validation: ${err.message}. Return a corrected complete 21-item plan.`;
    }
  }

  if (lastError) {
    console.error('[AI Meal Plan] OpenAI returned an invalid plan:', lastError.message);
    return res.status(502).json({
      error: 'AI could not generate a meal plan close enough to the calorie target. Try a different calorie target or a clearer goal.',
      details: lastError.message,
    });
  }

  const fallbackName = `AI Meal Plan ${startDate}`;
  const requestedName = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const aiName = String(parsed.name || '').trim();
  const planName = (requestedName || aiName || fallbackName).slice(0, 255);

  const created = await prisma.$transaction(async tx => {
    const plan = await tx.mealPlan.create({
      data: {
        userId,
        name: planName,
        startDate: start,
        endDate: end,
      },
    });

    await tx.mealPlanItem.createMany({
      data: items.map(item => ({
        ...item,
        mealPlanId: plan.id,
      })),
    });

    return tx.mealPlan.findUnique({
      where: { id: plan.id },
      include: {
        items: {
          include: { recipe: true },
          orderBy: [{ dayOfWeek: 'asc' }, { mealType: 'asc' }],
        },
      },
    });
  });

  res.status(201).json({
    ...toMealPlan(created),
    items: created.items.map(toMealPlanItem),
    message: parsed.message || 'Your AI weekly meal plan has been created.',
    targetDailyCalories,
    calorieTolerance,
    dailyCalories,
    source: 'openai',
  });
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
