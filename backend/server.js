require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const { prisma } = require('./config/db');

const authRoutes      = require('./routes/auth');
const recipesRoutes   = require('./routes/recipes');
const aiRoutes        = require('./routes/ai');
const adminRoutes     = require('./routes/admin');
const reviewsRoutes   = require('./routes/reviews');
const mealPlanRoutes  = require('./routes/mealPlans');
const favoritesRoutes = require('./routes/favorites');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

app.use('/api/auth',    authRoutes);
app.use('/api/recipes', recipesRoutes);
app.use('/api/ai',      aiRoutes);
app.use('/api/admin',   adminRoutes);
app.use('/api',         reviewsRoutes);      // /api/recipes/:id/reviews + /api/reviews/:id
app.use('/api/meal-plans', mealPlanRoutes);  // /api/meal-plans/*
app.use('/api/favorites',  favoritesRoutes); // /api/favorites/* + /api/favorites/recommendations

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'OK', database: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'ERROR', database: 'disconnected', timestamp: new Date().toISOString() });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
});

const server = app.listen(PORT, () => {
  console.log(`Smart Recipe Backend running on http://localhost:${PORT}`);
  console.log(`Endpoints:`);
  console.log(`  POST   /api/auth/login`);
  console.log(`  POST   /api/auth/register`);
  console.log(`  GET    /api/auth/verify`);
  console.log(`  GET    /api/recipes`);
  console.log(`  GET    /api/recipes/:id`);
  console.log(`  POST   /api/recipes`);
  console.log(`  PUT    /api/recipes/:id`);
  console.log(`  DELETE /api/recipes/:id`);
  console.log(`  POST   /api/ai/suggest`);
  console.log(`  POST   /api/ai/generate-recipe`);
  console.log(`  POST   /api/ai/chat`);
  console.log(`  GET    /api/admin/stats`);
  console.log(`  GET    /api/admin/users`);
  console.log(`  DELETE /api/admin/users/:id`);
  console.log(`  PUT    /api/admin/users/:id`);
  console.log(`  GET    /api/admin/recipes`);
  console.log(`  DELETE /api/admin/recipes/:id`);
  console.log(`  --- Admin: Reviews ---`);
  console.log(`  GET    /api/admin/reviews`);
  console.log(`  PUT    /api/admin/reviews/:id`);
  console.log(`  DELETE /api/admin/reviews/:id`);
  console.log(`  --- Admin: Meal Plans ---`);
  console.log(`  GET    /api/admin/meal-plans`);
  console.log(`  GET    /api/admin/meal-plans/:id`);
  console.log(`  DELETE /api/admin/meal-plans/:id`);
  console.log(`  --- Admin: Favorites ---`);
  console.log(`  GET    /api/admin/favorites`);
  console.log(`  DELETE /api/admin/favorites/:id`);
  console.log(`  --- Reviews & Ratings ---`);
  console.log(`  GET    /api/recipes/:id/reviews`);
  console.log(`  POST   /api/recipes/:id/reviews`);
  console.log(`  PUT    /api/reviews/:id`);
  console.log(`  DELETE /api/reviews/:id`);
  console.log(`  --- Meal Planning ---`);
  console.log(`  GET    /api/meal-plans`);
  console.log(`  GET    /api/meal-plans/:id`);
  console.log(`  POST   /api/meal-plans`);
  console.log(`  POST   /api/meal-plans/ai-generate`);
  console.log(`  PUT    /api/meal-plans/:id`);
  console.log(`  DELETE /api/meal-plans/:id`);
  console.log(`  POST   /api/meal-plans/:id/items`);
  console.log(`  DELETE /api/meal-plans/:id/items/:itemId`);
  console.log(`  GET    /api/meal-plans/:id/shopping-list`);
  console.log(`  --- Favorites & Recommendations ---`);
  console.log(`  GET    /api/favorites`);
  console.log(`  POST   /api/favorites/:recipeId`);
  console.log(`  DELETE /api/favorites/:recipeId`);
  console.log(`  GET    /api/favorites/check/:recipeId`);
  console.log(`  GET    /api/favorites/recommendations`);
});

function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
