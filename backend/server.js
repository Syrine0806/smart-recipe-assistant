const express = require('express');
const cors = require('cors');

const authRoutes    = require('./routes/auth');
const recipesRoutes = require('./routes/recipes');
const aiRoutes      = require('./routes/ai');
const adminRoutes   = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

app.use('/api/auth',    authRoutes);
app.use('/api/recipes', recipesRoutes);
app.use('/api/ai',      aiRoutes);
app.use('/api/admin',   adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Smart Recipe API is running',
    timestamp: new Date().toISOString()
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Smart Recipe Backend running on http://localhost:${PORT}`);
  console.log(`Endpoints:`);
  console.log(`  POST /api/auth/login`);
  console.log(`  POST /api/auth/register`);
  console.log(`  GET  /api/recipes`);
  console.log(`  GET  /api/recipes/:id`);
  console.log(`  POST /api/ai/suggest`);
  console.log(`  POST /api/ai/chat`);
});
