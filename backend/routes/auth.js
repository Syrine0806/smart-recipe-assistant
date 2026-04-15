const express    = require('express');
const jwt        = require('jsonwebtoken');
const router     = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'smart-recipe-jwt-secret-2024';

/** Strip the password field before sending a user object to the client. */
const sanitize = ({ password, ...rest }) => rest; // eslint-disable-line no-unused-vars

// In-memory user store (replace with a DB in production)
const USERS = [
  { id: '1', username: 'Admin',       email: 'admin@smartrecipe.com', password: 'admin123',    role: 'admin' },
  { id: '2', username: 'Chef Mario',  email: 'mario@chef.com',        password: 'password123', role: 'user'  },
  { id: '3', username: 'Julia Child', email: 'julia@chef.com',        password: 'password123', role: 'user'  },
  { id: '4', username: 'Demo User',   email: 'demo@example.com',      password: 'demo123',     role: 'user'  }
];

// ── POST /api/auth/login ──────────────────────────────────────────────────────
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
    { userId: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  setTimeout(() => res.json({ user: sanitize(user), token, expiresIn: 86400 }), 400);
});

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  if (USERS.some(u => u.email === email)) {
    return res.status(409).json({ error: 'User with this email already exists' });
  }

  const newUser = {
    id: String(USERS.length + 1),
    username, email, password,
    role: 'user'
  };
  USERS.push(newUser);

  const token = jwt.sign(
    { userId: newUser.id, email: newUser.email, role: newUser.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  setTimeout(() => res.status(201).json({ user: sanitize(newUser), token, expiresIn: 86400 }), 400);
});

// ── GET /api/auth/verify ──────────────────────────────────────────────────────
router.get('/verify', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ valid: false, error: 'No token provided' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user    = USERS.find(u => u.id === decoded.userId);
    if (!user) return res.status(401).json({ valid: false, error: 'User not found' });
    res.json({ valid: true, user: sanitize(user) });
  } catch {
    res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
});

// Export router as default; attach USERS + JWT_SECRET for admin routes
module.exports            = router;
module.exports.USERS      = USERS;
module.exports.JWT_SECRET = JWT_SECRET;
