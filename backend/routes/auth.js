const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();

const JWT_SECRET = 'smart-recipe-jwt-secret-2024';

const USERS = [
  { id: '1', username: 'Chef Mario', email: 'mario@chef.com', password: 'password123' },
  { id: '2', username: 'Julia Child', email: 'julia@chef.com', password: 'password123' },
  { id: '3', username: 'Demo User', email: 'demo@example.com', password: 'demo123' }
];

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = USERS.find(u => u.email === email && u.password === password);

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { userId: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  const { password: _, ...userWithoutPassword } = user;

  setTimeout(() => {
    res.json({ user: userWithoutPassword, token, expiresIn: 86400 });
  }, 400);
});

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  if (USERS.find(u => u.email === email)) {
    return res.status(409).json({ error: 'User with this email already exists' });
  }

  const newUser = { id: String(USERS.length + 1), username, email, password };
  USERS.push(newUser);

  const token = jwt.sign(
    { userId: newUser.id, email: newUser.email },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  const { password: _, ...userWithoutPassword } = newUser;

  setTimeout(() => {
    res.status(201).json({ user: userWithoutPassword, token, expiresIn: 86400 });
  }, 400);
});

// GET /api/auth/verify
router.get('/verify', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ valid: false, error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = USERS.find(u => u.id === decoded.userId);

    if (!user) {
      return res.status(401).json({ valid: false, error: 'User not found' });
    }

    const { password: _, ...userWithoutPassword } = user;
    res.json({ valid: true, user: userWithoutPassword });
  } catch (err) {
    res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
});

module.exports = router;
