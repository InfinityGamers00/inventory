const express = require('express');
const { prepare } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All item routes require authentication
router.use(authMiddleware);

// GET /api/items — list all items
router.get('/', (req, res) => {
  const items = prepare('SELECT code, name, quantity, created_at, updated_at FROM items ORDER BY code').all();
  res.json(items);
});

// GET /api/items/:code — get single item by code
router.get('/:code', (req, res) => {
  const item = prepare('SELECT code, name, quantity, created_at, updated_at FROM items WHERE code = ?').get(req.params.code);
  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  res.json(item);
});

// POST /api/items — create a new item
router.post('/', (req, res) => {
  const { code, name } = req.body;

  if (!code || !name) {
    return res.status(400).json({ error: 'Item code and name are required.' });
  }

  const trimmedCode = code.trim().toUpperCase();
  if (!trimmedCode) {
    return res.status(400).json({ error: 'Item code cannot be empty.' });
  }

  const existing = prepare('SELECT id FROM items WHERE code = ?').get(trimmedCode);
  if (existing) {
    return res.status(409).json({ error: `Item code "${trimmedCode}" already exists.` });
  }

  const result = prepare('INSERT INTO items (code, name) VALUES (?, ?)').run(trimmedCode, name.trim());
  const item = prepare('SELECT code, name, quantity, created_at, updated_at FROM items WHERE id = ?').get(result.lastInsertRowid);

  res.status(201).json(item);
});

module.exports = router;
