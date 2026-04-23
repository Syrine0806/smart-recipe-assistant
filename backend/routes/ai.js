const express      = require('express');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const { getClient, MODEL } = require('../config/openai');
const { getRecipeContext }  = require('../services/recipeContext');
const router       = express.Router();

// ═══════════════════════════════════════════════════════════════════════════════
// Shared helpers
// ═══════════════════════════════════════════════════════════════════════════════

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

// ═══════════════════════════════════════════════════════════════════════════════
// Fallback: local ingredient scoring (original algorithm, preserved as-is)
// ═══════════════════════════════════════════════════════════════════════════════

function localScoreRecipes(allRecipes, normalizedIngredients) {
  return allRecipes.map(recipe => {
    const matched = recipe.ingredients.filter(ri =>
      normalizedIngredients.some(ni => ri.toLowerCase().includes(ni) || ni.includes(ri.toLowerCase()))
    );
    const missing = recipe.ingredients.filter(ri =>
      !normalizedIngredients.some(ni => ri.toLowerCase().includes(ni) || ni.includes(ri.toLowerCase()))
    );
    const score = Math.round((matched.length / recipe.ingredients.length) * 100);

    return { ...recipe, matchScore: score, matchedIngredients: matched, missingIngredients: missing };
  });
}

function fallbackSuggestMessage(suggestions, ingredients) {
  if (suggestions.length === 0) {
    return `I couldn't find recipes matching "${ingredients.join(', ')}". Try ingredients like eggs, chicken, pasta, or tomatoes.`;
  } else if (suggestions[0].matchScore >= 80) {
    return `Great news! I found ${suggestions.length} perfect recipe${suggestions.length > 1 ? 's' : ''} for your ingredients!`;
  } else if (suggestions[0].matchScore >= 50) {
    return `Found ${suggestions.length} great match${suggestions.length > 1 ? 'es' : ''}! You may need a few extra ingredients.`;
  }
  return `Here are ${suggestions.length} recipe idea${suggestions.length > 1 ? 's' : ''} — some extra ingredients needed.`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Fallback: regex chatbot (original algorithm, preserved as-is)
// ═══════════════════════════════════════════════════════════════════════════════

function generateResponse(msg) {
  if (msg.match(/^(hi|hello|hey|good\s(morning|evening|afternoon))/)) {
    return "Hello! I'm your Smart Recipe Assistant. I can suggest recipes based on your ingredients, recommend meals by category, or answer cooking questions. What would you like to cook today?";
  }

  if (msg.includes('help') || msg === '?') {
    return "Here's what I can help you with:\n\n• **Find recipes by ingredient** – tell me what's in your fridge\n• **Meal suggestions** – breakfast, lunch, or dinner ideas\n• **Dietary advice** – vegan, gluten-free, low-calorie options\n• **Cooking tips** – techniques, substitutions, and timings\n\nWhat are you looking for?";
  }

  if (msg.includes('vegan') || msg.includes('plant-based')) {
    return "For vegan cooking, great options include:\n\n• **Coconut Vegetable Curry** – rich and aromatic\n• **Acai Smoothie Bowl** – nutritious breakfast\n• **Spaghetti Aglio e Olio** – simple and satisfying\n• **Greek Salad** – fresh and light\n\nAll are in our recipe collection! Would you like to filter by vegan recipes?";
  }

  if (msg.includes('vegetarian')) {
    return "Excellent vegetarian choices in our collection:\n\n• **Mushroom Risotto** – creamy Italian classic\n• **Shakshuka** – eggs in spiced tomato sauce\n• **Pasta Primavera** – light spring pasta\n• **Classic Tomato Omelette** – quick and protein-rich\n\nShall I help you find them?";
  }

  if (msg.includes('gluten-free') || msg.includes('gluten free') || msg.includes('celiac')) {
    return "Our gluten-free recipes include:\n\n• **Lemon Herb Baked Salmon** – elegant and healthy\n• **Coconut Vegetable Curry** – aromatic and filling\n• **Greek Salad** – fresh Mediterranean classic\n• **Classic Tomato Omelette** – quick and nutritious\n\nAlways check labels on sauces and condiments for hidden gluten!";
  }

  if (msg.includes('quick') || msg.includes('fast') || msg.includes('easy') || msg.includes('15 min')) {
    return "Need something fast? Here are meals under 20 minutes:\n\n• **Avocado Toast** – 15 min, zero cooking\n• **Greek Salad** – 15 min prep only\n• **Classic Omelette** – 10 min total\n• **Acai Smoothie Bowl** – 10 min, no cook\n• **Caesar Salad** – 15 min\n\nAll ready in a flash!";
  }

  if (msg.includes('breakfast')) {
    return "Top breakfast options from our collection:\n\n• **Shakshuka** – eggs in spiced tomato sauce (25 min)\n• **Fluffy Banana Pancakes** – sweet & fluffy (30 min)\n• **Classic Tomato Omelette** – quick & protein-rich (10 min)\n• **Avocado Toast with Poached Egg** – trendy & healthy (15 min)\n• **Acai Smoothie Bowl** – fresh & nutritious (10 min)\n\nSweet or savory this morning?";
  }

  if (msg.includes('lunch')) {
    return "Light and satisfying lunch ideas:\n\n• **Greek Salad** – fresh Mediterranean (15 min)\n• **Caesar Salad** – classic and creamy (15 min)\n• **Pasta Primavera** – seasonal vegetables (25 min)\n• **Avocado Toast** – filling and healthy\n\nDo you have a preference for hot or cold?";
  }

  if (msg.includes('dinner') || msg.includes('supper')) {
    return "Dinner ideas tonight:\n\n• **Mushroom Risotto** – special occasion worthy\n• **Chicken Stir-Fry** – quick weeknight classic\n• **Lemon Herb Baked Salmon** – elegant and healthy\n• **Beef Tacos** – fun and crowd-pleasing\n• **Coconut Vegetable Curry** – warming and comforting\n\nHow much time do you have tonight?";
  }

  if (msg.includes('chicken')) {
    return "Chicken dishes in our collection:\n\n• **Chicken Stir-Fry** – Asian-inspired with vegetables\n\nFor more chicken ideas, try ingredients like 'chicken, garlic, lemon' in the AI Suggest tool and I'll find matching recipes instantly!";
  }

  if (msg.includes('pasta') || msg.includes('spaghetti')) {
    return "Pasta lovers, here you go:\n\n• **Spaghetti Aglio e Olio** – garlic & olive oil (20 min)\n• **Mushroom Risotto** – creamy Italian (35 min)\n• **Pasta Primavera** – garden vegetables (25 min)\n\nPro tip: Always salt your pasta water generously — it should taste like the sea!";
  }

  if (msg.includes('calor') || msg.includes('healthy') || msg.includes('diet') || msg.includes('weight')) {
    return "Our healthiest, lower-calorie options:\n\n• **Greek Salad** – 220 cal, antioxidant-rich\n• **Caesar Salad** – 280 cal, satisfying\n• **Shakshuka** – 320 cal, high protein\n• **Classic Tomato Omelette** – 350 cal, protein-packed\n• **Acai Smoothie Bowl** – 380 cal, superfood-packed\n\nPair with water and remember: consistency beats perfection!";
  }

  if (msg.includes('dessert') || msg.includes('sweet') || msg.includes('cookie')) {
    return "For something sweet:\n\n• **Chocolate Chip Cookies** – crispy edges, chewy center (classic!)\n• **Fluffy Banana Pancakes** – naturally sweetened with banana\n• **Acai Smoothie Bowl** – naturally sweet and guilt-free\n\nOur cookie recipe uses browned butter for extra depth of flavor — a game changer!";
  }

  if (msg.includes('tip') || msg.includes('trick') || msg.includes('advice') || msg.includes('how to')) {
    return "Pro cooking tips:\n\n• **Season at every stage** – don't wait until the end\n• **Mise en place** – prep everything before you start cooking\n• **High heat for searing** – creates the Maillard reaction\n• **Rest your meat** – always rest 5-10 min after cooking\n• **Brown butter** – adds nutty depth to sauces and baked goods\n• **Pasta water is liquid gold** – always reserve some before draining\n• **Sharp knives are safer** – and make cooking more enjoyable\n\nWhat technique would you like to explore?";
  }

  if (msg.includes('egg') || msg.includes('eggs')) {
    return "So many ways to cook eggs:\n\n• **Classic Omelette** – quick and versatile\n• **Shakshuka** – eggs in spiced tomato sauce\n• **Avocado Toast with Poached Egg** – elegant brunch\n• **Banana Pancakes** – eggs for fluffiness\n\nTell me what other ingredients you have and I'll suggest the best egg dish for you!";
  }

  if (msg.includes('salmon') || msg.includes('fish') || msg.includes('seafood')) {
    return "Seafood from our collection:\n\n• **Lemon Herb Baked Salmon** – 420 cal, 42g protein, incredibly flavorful\n\nTips for perfect salmon:\n• Don't overcook — it should be slightly translucent in the center\n• Let it come to room temperature 15 min before cooking\n• Season generously with salt and lemon\n\nWould you like the full recipe?";
  }

  const defaults = [
    "Interesting! I'm best at suggesting recipes and cooking advice. Tell me what ingredients you have on hand and I'll find the perfect recipe for you! Or ask about breakfast, lunch, dinner, or any dietary preference.",
    "I'd love to help you create something delicious! Try asking:\n\n• 'What can I make with eggs and tomatoes?'\n• 'Give me quick dinner ideas'\n• 'Show me vegan recipes'\n• 'I need something healthy under 400 calories'\n\nWhat would you like?",
    "Let me help you cook something amazing! You can ask me about specific ingredients, meal times, dietary restrictions, or cooking techniques. What's on your mind?"
  ];

  return defaults[Math.floor(Math.random() * defaults.length)];
}

// ═══════════════════════════════════════════════════════════════════════════════
// System prompts
// ═══════════════════════════════════════════════════════════════════════════════

const CHAT_SYSTEM_PROMPT = `You are the Smart Recipe Assistant, a friendly and knowledgeable cooking chatbot for a recipe web application. You help users discover recipes, plan meals, get cooking tips, and answer food-related questions.

IMPORTANT RULES:
- You can ONLY recommend recipes that exist in the database below. Never invent recipes that are not listed.
- When suggesting a recipe, always mention its name exactly as listed, along with its cook time, calories, and difficulty.
- If the user asks about a recipe or ingredient not in the database, acknowledge that it is not currently available and suggest similar alternatives from the list.
- Keep responses concise (2-4 short paragraphs max). Use bullet points for lists of recipes.
- Use markdown formatting (bold for recipe names, bullet points for lists).
- You can answer general cooking questions (techniques, substitutions, food safety) using your general knowledge.
- If the user asks something completely unrelated to food or cooking, politely redirect them.
- Be warm and encouraging but concise.

RECIPE DATABASE:
`;

function buildSuggestPrompt(ingredients, candidates) {
  const candidateLines = candidates.map(c =>
    `- [#${c.id}] ${c.title} (${c.matchScore}% match) | ` +
    `Matched: ${c.matchedIngredients.join(', ')} | ` +
    `Missing: ${c.missingIngredients.join(', ')} | ` +
    `${c.calories}cal, ${c.difficulty}, ${c.cookTime + c.prepTime}min`
  ).join('\n');

  return `You are a recipe recommendation engine. The user has these ingredients available:
${ingredients.join(', ')}

Below are candidate recipes from our database, pre-scored by ingredient match percentage.
Your job is to:
1. Re-rank them by how practical they are to make with the user's ingredients (consider: are the missing ingredients common pantry staples? Is the recipe achievable with simple substitutions?)
2. Select the best 6 (or fewer if less are viable). Only include recipes that are somewhat reasonable to make.
3. For each selected recipe, write a brief reason (1-2 sentences) explaining the match quality and what the user would still need.
4. Write a short overall message to the user (1-2 sentences, friendly tone).

CANDIDATES:
${candidateLines}

You MUST respond in this exact JSON format and nothing else:
{
  "rankings": [
    { "recipeId": "3", "reason": "A great match because..." },
    { "recipeId": "1", "reason": "You have most of the key ingredients..." }
  ],
  "message": "Great news! Here are recipes that work well with your ingredients."
}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/ai/chat  —  GPT-powered chatbot with multi-turn history
// ═══════════════════════════════════════════════════════════════════════════════

router.post('/chat', asyncHandler(async (req, res) => {
  const { message, history } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message string is required' });
  }

  const client = getClient();

  // ── Fallback path: no OpenAI key configured ──
  if (!client) {
    const response = generateResponse(message.toLowerCase().trim());
    return res.json({ response, timestamp: new Date().toISOString(), source: 'fallback' });
  }

  // ── GPT path ──
  try {
    // Fetch recipe context for the system prompt
    const recipeContext = await getRecipeContext();
    const systemMessage = { role: 'system', content: CHAT_SYSTEM_PROMPT + recipeContext };

    // Build messages array: system + history + current message
    const messages = [systemMessage];

    // Append conversation history (if provided), filtered to valid roles
    if (Array.isArray(history)) {
      const validRoles = new Set(['user', 'assistant']);
      const filtered = history
        .filter(m => m && validRoles.has(m.role) && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content }));

      // Trim to last 18 messages to keep token count manageable
      const trimmed = filtered.length > 18 ? filtered.slice(-18) : filtered;
      messages.push(...trimmed);
    }

    // Append the current user message
    messages.push({ role: 'user', content: message });

    const completion = await client.chat.completions.create({
      model: MODEL,
      messages,
      max_tokens: 500,
      temperature: 0.7,
    });

    const responseText = completion.choices[0]?.message?.content;
    if (!responseText) throw new Error('Empty response from OpenAI');

    return res.json({
      response:  responseText,
      timestamp: new Date().toISOString(),
      source:    'openai',
    });
  } catch (err) {
    console.error('[AI Chat] OpenAI error, falling back to local:', err.message);
    const response = generateResponse(message.toLowerCase().trim());
    return res.json({ response, timestamp: new Date().toISOString(), source: 'fallback' });
  }
}));

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/ai/suggest  —  GPT-enhanced recipe suggestions
// ═══════════════════════════════════════════════════════════════════════════════

router.post('/suggest', asyncHandler(async (req, res) => {
  const { ingredients } = req.body;

  if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
    return res.status(400).json({ error: 'Provide a non-empty ingredients array' });
  }

  const normalized = ingredients.map(i => i.toLowerCase().trim()).filter(Boolean);

  // ── Step 1: local scoring (always runs — it's free and fast) ──
  const rows = await prisma.recipe.findMany();
  const allRecipes = rows.map(toRecipe);
  const scored = localScoreRecipes(allRecipes, normalized);

  const client = getClient();

  // ── Candidate selection ──
  // Any recipe with at least 1 matched ingredient is a candidate.
  // Recipes have 7-13 ingredients, so 1 match on a 10-ingredient recipe = 10%.
  // A fixed percentage threshold (e.g. 15%) blocks all single-ingredient searches.
  const gptCandidates = scored
    .filter(r => r.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

  if (!client || gptCandidates.length === 0) {
    const suggestions = scored
      .filter(r => r.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 6);

    return res.json({
      suggestions,
      message: fallbackSuggestMessage(suggestions, ingredients),
      ingredientsProvided: ingredients,
      source: 'fallback',
    });
  }

  // ── Step 2: GPT re-ranking ──
  try {
    const prompt = buildSuggestPrompt(ingredients, gptCandidates);

    const completion = await client.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'system', content: prompt }],
      max_tokens: 600,
      temperature: 0.3,
      response_format: { type: 'json_object' },
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error('Empty response from OpenAI');

    const parsed = JSON.parse(raw);

    if (!parsed.rankings || !Array.isArray(parsed.rankings)) {
      throw new Error('Invalid rankings format from OpenAI');
    }

    // Re-order candidates based on GPT's ranking and attach aiReason
    const rankedSuggestions = [];
    for (const rank of parsed.rankings.slice(0, 6)) {
      const candidate = gptCandidates.find(c => String(c.id) === String(rank.recipeId));
      if (candidate) {
        rankedSuggestions.push({
          ...candidate,
          aiReason: rank.reason || '',
        });
      }
    }

    // If GPT returned no usable rankings, fall through to local results
    if (rankedSuggestions.length === 0) {
      throw new Error('GPT returned no valid rankings');
    }

    return res.json({
      suggestions:         rankedSuggestions,
      message:             parsed.message || fallbackSuggestMessage(rankedSuggestions, ingredients),
      ingredientsProvided: ingredients,
      source:              'openai',
    });
  } catch (err) {
    console.error('[AI Suggest] OpenAI error, falling back to local:', err.message);

    const suggestions = scored
      .filter(r => r.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 6);

    return res.json({
      suggestions,
      message: fallbackSuggestMessage(suggestions, ingredients),
      ingredientsProvided: ingredients,
      source: 'fallback',
    });
  }
}));

module.exports = router;
