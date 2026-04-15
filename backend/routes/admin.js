const express    = require('express');
const jwt        = require('jsonwebtoken');
const router     = express.Router();
const authModule = require('./auth');
const USERS      = authModule.USERS;
const JWT_SECRET = authModule.JWT_SECRET;

// ── Admin middleware: verify JWT and require role === 'admin' ─────────────────
function adminOnly(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.adminUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get('/stats', adminOnly, (req, res) => {
  const recipes = require('../data/recipes.json');
  const categories = [...new Set(recipes.map(r => r.category))];
  const byDifficulty = recipes.reduce((acc, r) => {
    acc[r.difficulty] = (acc[r.difficulty] || 0) + 1;
    return acc;
  }, {});
  const byCategory = recipes.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {});

  res.json({
    totalUsers:      USERS.length,
    totalRecipes:    recipes.length,
    totalCategories: categories.length,
    adminUsers:      USERS.filter(u => u.role === 'admin').length,
    regularUsers:    USERS.filter(u => u.role === 'user').length,
    byDifficulty,
    byCategory,
  });
});

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get('/users', adminOnly, (req, res) => {
  const safe = USERS.map(({ password, ...rest }) => rest); // eslint-disable-line no-unused-vars
  res.json(safe);
});

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────
router.delete('/users/:id', adminOnly, (req, res) => {
  const idx = USERS.findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found' });
  if (USERS[idx].role === 'admin') {
    return res.status(400).json({ error: 'Cannot delete an admin user' });
  }
  USERS.splice(idx, 1);
  res.json({ message: 'User deleted successfully' });
});

// ── GET /api/admin/recipes ────────────────────────────────────────────────────
router.get('/recipes', adminOnly, (req, res) => {
  const recipes = require('../data/recipes.json');
  res.json(recipes);
});

// ── DELETE /api/admin/recipes/:id ─────────────────────────────────────────────
router.delete('/recipes/:id', adminOnly, (req, res) => {
  // In a real app this would update the DB; here we just confirm
  res.json({ message: `Recipe ${req.params.id} would be deleted in a DB-backed app` });
});

module.exports = router;
