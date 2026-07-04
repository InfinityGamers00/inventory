const express = require('express');
const { prepare } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All transaction routes require authentication
router.use(authMiddleware);

// POST /api/transactions/buy — record a purchase (adds stock)
router.post('/buy', (req, res) => {
  const { item_code, quantity, price_per_unit, transaction_date } = req.body;

  // Validate required fields
  if (!item_code || quantity == null || price_per_unit == null || !transaction_date) {
    return res.status(400).json({ error: 'item_code, quantity, price_per_unit, and transaction_date are required.' });
  }

  const parsedQty = parseInt(quantity, 10);
  const parsedPrice = parseFloat(price_per_unit);

  if (isNaN(parsedQty) || parsedQty <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive integer.' });
  }
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ error: 'Price per unit must be a non-negative number.' });
  }

  // Check item exists
  const item = prepare('SELECT code, quantity FROM items WHERE code = ?').get(item_code.trim().toUpperCase());
  if (!item) {
    return res.status(404).json({ error: `Item "${item_code}" not found. Create it first in Inventory.` });
  }

  const total_price = parsedQty * parsedPrice;

  // Insert the transaction record
  prepare(`
    INSERT INTO transactions (type, item_code, quantity, price_per_unit, total_price, transaction_date, created_by)
    VALUES ('buy', ?, ?, ?, ?, ?, ?)
  `).run(item.code, parsedQty, parsedPrice, total_price, transaction_date, req.user.username);

  // Update item quantity
  prepare("UPDATE items SET quantity = quantity + ?, updated_at = datetime('now') WHERE code = ?")
    .run(parsedQty, item.code);

  const updatedItem = prepare('SELECT code, name, quantity FROM items WHERE code = ?').get(item.code);

  res.status(201).json({
    message: 'Purchase recorded successfully.',
    transaction: { type: 'buy', item_code: item.code, quantity: parsedQty, price_per_unit: parsedPrice, total_price, transaction_date },
    updated_stock: updatedItem.quantity
  });
});

// POST /api/transactions/sell — record a sale (deducts stock)
router.post('/sell', (req, res) => {
  const { item_code, quantity, price_per_unit, transaction_date } = req.body;

  // Validate required fields
  if (!item_code || quantity == null || price_per_unit == null || !transaction_date) {
    return res.status(400).json({ error: 'item_code, quantity, price_per_unit, and transaction_date are required.' });
  }

  const parsedQty = parseInt(quantity, 10);
  const parsedPrice = parseFloat(price_per_unit);

  if (isNaN(parsedQty) || parsedQty <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive integer.' });
  }
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ error: 'Price per unit must be a non-negative number.' });
  }

  // Check item exists
  const item = prepare('SELECT code, quantity FROM items WHERE code = ?').get(item_code.trim().toUpperCase());
  if (!item) {
    return res.status(404).json({ error: `Item "${item_code}" not found.` });
  }

  // Check sufficient stock (server-side validation — source of truth)
  if (item.quantity < parsedQty) {
    return res.status(400).json({
      error: `Insufficient stock. "${item.code}" has only ${item.quantity} units available, but you tried to sell ${parsedQty}.`
    });
  }

  const total_price = parsedQty * parsedPrice;

  // Insert transaction and update stock
  prepare(`
    INSERT INTO transactions (type, item_code, quantity, price_per_unit, total_price, transaction_date, created_by)
    VALUES ('sell', ?, ?, ?, ?, ?, ?)
  `).run(item.code, parsedQty, parsedPrice, total_price, transaction_date, req.user.username);

  prepare("UPDATE items SET quantity = quantity - ?, updated_at = datetime('now') WHERE code = ?")
    .run(parsedQty, item.code);

  const updatedItem = prepare('SELECT code, name, quantity FROM items WHERE code = ?').get(item.code);

  res.status(201).json({
    message: 'Sale recorded successfully.',
    transaction: { type: 'sell', item_code: item.code, quantity: parsedQty, price_per_unit: parsedPrice, total_price, transaction_date },
    updated_stock: updatedItem.quantity
  });
});

// GET /api/transactions — list transactions with optional filters
router.get('/', (req, res) => {
  const { type, item_code, start_date, end_date, limit, offset } = req.query;

  let query = `
    SELECT t.id, t.type, t.item_code, i.name AS item_name, t.quantity,
           t.price_per_unit, t.total_price, t.transaction_date, t.created_by, t.created_at
    FROM transactions t
    LEFT JOIN items i ON t.item_code = i.code
    WHERE 1=1
  `;
  const params = [];

  if (type) {
    query += ' AND t.type = ?';
    params.push(type);
  }
  if (item_code) {
    query += ' AND t.item_code = ?';
    params.push(item_code.trim().toUpperCase());
  }
  if (start_date) {
    query += ' AND t.transaction_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND t.transaction_date <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY t.transaction_date DESC, t.id DESC';

  const parsedLimit = parseInt(limit, 10) || 100;
  const parsedOffset = parseInt(offset, 10) || 0;
  query += ' LIMIT ? OFFSET ?';
  params.push(parsedLimit, parsedOffset);

  const transactions = prepare(query).all(...params);

  // Get total count for pagination
  let countQuery = 'SELECT COUNT(*) AS total FROM transactions WHERE 1=1';
  const countParams = [];
  if (type) { countQuery += ' AND type = ?'; countParams.push(type); }
  if (item_code) { countQuery += ' AND item_code = ?'; countParams.push(item_code.trim().toUpperCase()); }
  if (start_date) { countQuery += ' AND transaction_date >= ?'; countParams.push(start_date); }
  if (end_date) { countQuery += ' AND transaction_date <= ?'; countParams.push(end_date); }

  const countResult = prepare(countQuery).get(...countParams);
  const total = countResult ? countResult.total : 0;

  res.json({ transactions, total, limit: parsedLimit, offset: parsedOffset });
});

module.exports = router;
