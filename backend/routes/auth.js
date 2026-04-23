const express      = require('express');
const jwt          = require('jsonwebtoken');
const bcrypt       = require('bcryptjs');
const { prisma }   = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const router       = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'smart-recipe-jwt-secret-2024';

function sanitize(user) {
  return { id: String(user.id), username: user.username, email: user.email, role: user.role };
}

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { userId: String(user.id), email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({ user: sanitize(user), token, expiresIn: 86400 });
}));

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return res.status(409).json({ error: 'User with this email already exists' });
  }

  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
  const hash   = await bcrypt.hash(password, rounds);

  const newUser = await prisma.user.create({
    data: { username, email, password: hash, role: 'user' },
  });

  const token = jwt.sign(
    { userId: String(newUser.id), email: newUser.email, role: newUser.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.status(201).json({ user: sanitize(newUser), token, expiresIn: 86400 });
}));

// ── GET /api/auth/verify ──────────────────────────────────────────────────────
router.get('/verify', asyncHandler(async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ valid: false, error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: parseInt(decoded.userId) } });
    if (!user) return res.status(401).json({ valid: false, error: 'User not found' });
    res.json({ valid: true, user: sanitize(user) });
  } catch {
    res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
}));

module.exports = router;
