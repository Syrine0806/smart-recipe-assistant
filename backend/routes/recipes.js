const express = require('express');
const recipes = require('../data/recipes.json');
const router = express.Router();

// GET /api/recipes - with optional query filters
router.get('/', (req, res) => {
  let result = [...recipes];
  const { search, category, difficulty, maxCookTime, tags } = req.query;

  if (search) {
    const q = search.toLowerCase();
    result = result.filter(r =>
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.ingredients.some(i => i.toLowerCase().includes(q)) ||
      r.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  if (category && category !== 'all') {
    result = result.filter(r => r.category === category);
  }

  if (difficulty && difficulty !== 'all') {
    result = result.filter(r => r.difficulty === difficulty);
  }

  if (maxCookTime) {
    result = result.filter(r => r.cookTime <= parseInt(maxCookTime, 10));
  }

  if (tags) {
    const tagList = tags.split(',').map(t => t.trim());
    result = result.filter(r => tagList.some(tag => r.tags.includes(tag)));
  }

  setTimeout(() => {
    res.json({ recipes: result, total: result.length });
  }, 300);
});

// GET /api/recipes/meta/categories
router.get('/meta/categories', (req, res) => {
  const categories = [...new Set(recipes.map(r => r.category))];
  res.json(categories);
});

// GET /api/recipes/meta/featured
router.get('/meta/featured', (req, res) => {
  const featured = recipes.filter(r => r.rating >= 4.7).slice(0, 6);
  setTimeout(() => res.json(featured), 200);
});

// GET /api/recipes/:id
router.get('/:id', (req, res) => {
  const recipe = recipes.find(r => r.id === req.params.id);

  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }

  setTimeout(() => res.json(recipe), 200);
});

module.exports = router;
