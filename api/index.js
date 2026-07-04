require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { initDb, getOne, getAll, insert, query } = require('../lib/db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// JWT secret & Google client
const JWT_SECRET = process.env.JWT_SECRET || 'inventory-mgmt-secret-change-in-production';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '61011988353-lek94b927i0u0hvcfbecvlafg02vjdj5.apps.googleusercontent.com';
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

// Auth middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Akses ditolak. Token tidak ditemukan.' });
  }
  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    req.user = decoded; // { id, email, is_admin }
    next();
  } catch {
    return res.status(401).json({ error: 'Token tidak valid atau kadaluarsa.' });
  }
}

// Admin middleware
async function adminMiddleware(req, res, next) {
  if (!req.user || !req.user.is_admin) {
    return res.status(403).json({ error: 'Akses ditolak. Hanya admin yang diizinkan.' });
  }
  next();
}

// --- Auth Routes ---

// POST /api/auth/google — Sign in with Google
app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ error: 'Token Google tidak ditemukan.' });

    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || email.split('@')[0];
    const picture = payload.picture || '';

    let authEntry = await getOne('SELECT * FROM authorized_emails WHERE email = $1', [email]);

    // First user ever → auto-admin
    if (!authEntry) {
      const count = await getOne('SELECT COUNT(*)::int AS cnt FROM authorized_emails');
      if (!count || count.cnt === 0) {
        authEntry = await insert(
          'INSERT INTO authorized_emails (email, is_admin, added_by) VALUES ($1, true, $1) RETURNING *', [email]
        );
      } else {
        return res.status(403).json({ error: `Email "${email}" belum diizinkan. Hubungi admin untuk mendapatkan akses.`, not_authorized: true });
      }
    }

    // Upsert user
    await query(
      'INSERT INTO users (username, name, picture) VALUES ($1, $2, $3) ON CONFLICT (username) DO UPDATE SET name = $2, picture = $3',
      [email, name, picture]
    );

    const user = await getOne('SELECT id, username, name, picture FROM users WHERE username = $1', [email]);
    const token = jwt.sign(
      { id: user.id, email: user.username, name: user.name, is_admin: authEntry.is_admin },
      JWT_SECRET, { expiresIn: '8h' }
    );

    res.json({ token, email: user.username, name: user.name, picture: user.picture, is_admin: authEntry.is_admin });
  } catch (err) {
    console.error('Google auth error:', err);
    if (err.message?.includes('Token used too late')) return res.status(401).json({ error: 'Token Google tidak valid atau kadaluarsa.' });
    res.status(500).json({ error: 'Gagal masuk dengan Google.' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const user = await getOne('SELECT username AS email, name, picture FROM users WHERE username = $1', [req.user.email]);
    const ae = await getOne('SELECT is_admin FROM authorized_emails WHERE email = $1', [req.user.email]);
    res.json({ email: req.user.email, name: req.user.name, picture: user?.picture, is_admin: ae?.is_admin || req.user.is_admin });
  } catch {
    res.json({ email: req.user.email, name: req.user.name, is_admin: req.user.is_admin });
  }
});

// --- Items Routes ---

app.get('/api/items', authMiddleware, async (req, res) => {
  try {
    const items = await getAll('SELECT code, name, quantity, created_at, updated_at FROM items ORDER BY code');
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuat inventaris.' });
  }
});

app.get('/api/items/:code', authMiddleware, async (req, res) => {
  try {
    const item = await getOne('SELECT code, name, quantity, created_at, updated_at FROM items WHERE code = $1', [req.params.code]);
    if (!item) return res.status(404).json({ error: 'Barang tidak ditemukan.' });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuat barang.' });
  }
});

app.post('/api/items', authMiddleware, async (req, res) => {
  try {
    const { code, name } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Kode dan nama barang wajib diisi.' });

    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) return res.status(400).json({ error: 'Kode barang tidak boleh kosong.' });

    const existing = await getOne('SELECT id FROM items WHERE code = $1', [trimmedCode]);
    if (existing) return res.status(409).json({ error: `Kode barang "${trimmedCode}" sudah ada.` });

    const item = await insert(
      'INSERT INTO items (code, name) VALUES ($1, $2) RETURNING code, name, quantity, created_at, updated_at',
      [trimmedCode, name.trim()]
    );
    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menambah barang.' });
  }
});

// --- Admin Routes ---

// GET /api/admin/emails — list authorized emails (admin only)
app.get('/api/admin/emails', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const emails = await getAll('SELECT id, email, is_admin, added_by, created_at FROM authorized_emails ORDER BY created_at DESC');
    res.json(emails);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuat daftar email.' });
  }
});

// POST /api/admin/emails — add authorized email (admin only)
app.post('/api/admin/emails', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { email, is_admin } = req.body;
    if (!email) return res.status(400).json({ error: 'Email wajib diisi.' });

    const trimmed = email.trim().toLowerCase();
    const existing = await getOne('SELECT id FROM authorized_emails WHERE email = $1', [trimmed]);
    if (existing) return res.status(409).json({ error: 'Email sudah terdaftar.' });

    const entry = await insert(
      'INSERT INTO authorized_emails (email, is_admin, added_by) VALUES ($1, $2, $3) RETURNING *',
      [trimmed, is_admin || false, req.user.email]
    );
    res.status(201).json(entry);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menambah email.' });
  }
});

// DELETE /api/admin/emails/:email — remove authorized email (admin only)
app.delete('/api/admin/emails/:email', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).trim().toLowerCase();
    const entry = await getOne('SELECT * FROM authorized_emails WHERE email = $1', [email]);
    if (!entry) return res.status(404).json({ error: 'Email tidak ditemukan.' });

    // Prevent removing yourself
    if (email === req.user.email) return res.status(400).json({ error: 'Tidak bisa menghapus email Anda sendiri.' });

    // Prevent removing the last admin
    if (entry.is_admin) {
      const adminCount = await getOne('SELECT COUNT(*)::int AS cnt FROM authorized_emails WHERE is_admin = true');
      if (adminCount && adminCount.cnt <= 1) {
        return res.status(400).json({ error: 'Tidak bisa menghapus admin terakhir.' });
      }
    }

    await query('DELETE FROM authorized_emails WHERE email = $1', [email]);
    // Also remove the user
    await query('DELETE FROM users WHERE username = $1', [email]);
    res.json({ message: `Email "${email}" berhasil dihapus.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menghapus email.' });
  }
});

// GET /api/admin/check — check if current user is admin
app.get('/api/admin/check', authMiddleware, async (req, res) => {
  res.json({ is_admin: req.user.is_admin || false });
});

// --- Transactions Routes ---

app.post('/api/transactions/buy', authMiddleware, async (req, res) => {
  const client = await require('../lib/db').pool.connect();
  try {
    const { item_code, item_name, quantity, price_per_unit, transaction_date } = req.body;

    if (!item_code || quantity == null || price_per_unit == null || !transaction_date) {
      return res.status(400).json({ error: 'Semua kolom wajib diisi.' });
    }

    const parsedQty = parseInt(quantity, 10);
    const parsedPrice = parseFloat(price_per_unit);
    if (isNaN(parsedQty) || parsedQty <= 0) return res.status(400).json({ error: 'Jumlah harus angka positif.' });
    if (isNaN(parsedPrice) || parsedPrice < 0) return res.status(400).json({ error: 'Harga harus angka valid.' });

    const code = item_code.trim().toUpperCase();

    await client.query('BEGIN');

    // Check if item exists; if not, auto-create it
    let item = await getOne('SELECT code, quantity, name FROM items WHERE code = $1', [code]);
    if (!item) {
      const itemName = (item_name || code).trim();
      item = await (async () => {
        const r = await client.query(
          'INSERT INTO items (code, name, quantity) VALUES ($1, $2, 0) RETURNING code, name, quantity',
          [code, itemName]
        );
        return r.rows[0];
      })();
    }

    const total_price = parsedQty * parsedPrice;

    await client.query(
      `INSERT INTO transactions (type, item_code, quantity, price_per_unit, total_price, transaction_date, created_by)
       VALUES ('buy', $1, $2, $3, $4, $5, $6)`,
      [code, parsedQty, parsedPrice, total_price, transaction_date, req.user.email]
    );

    await client.query('UPDATE items SET quantity = quantity + $1, updated_at = NOW() WHERE code = $2', [parsedQty, code]);

    await client.query('COMMIT');

    const updated = await getOne('SELECT code, name, quantity FROM items WHERE code = $1', [code]);

    res.status(201).json({
      message: 'Pembelian berhasil dicatat.',
      transaction: { type: 'buy', item_code: code, quantity: parsedQty, price_per_unit: parsedPrice, total_price, transaction_date },
      updated_stock: updated.quantity,
      is_new_item: !item || !item.quantity ? true : false
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Gagal mencatat pembelian.' });
  } finally {
    client.release();
  }
});

app.post('/api/transactions/sell', authMiddleware, async (req, res) => {
  const client = await require('../lib/db').pool.connect();
  try {
    const { item_code, quantity, price_per_unit, transaction_date } = req.body;

    if (!item_code || quantity == null || price_per_unit == null || !transaction_date) {
      return res.status(400).json({ error: 'Semua kolom wajib diisi.' });
    }

    const parsedQty = parseInt(quantity, 10);
    const parsedPrice = parseFloat(price_per_unit);
    if (isNaN(parsedQty) || parsedQty <= 0) return res.status(400).json({ error: 'Jumlah harus angka positif.' });
    if (isNaN(parsedPrice) || parsedPrice < 0) return res.status(400).json({ error: 'Harga harus angka valid.' });

    const code = item_code.trim().toUpperCase();

    // Check item exists
    const item = await getOne('SELECT code, quantity FROM items WHERE code = $1', [code]);
    if (!item) return res.status(404).json({ error: `Barang "${code}" tidak ditemukan.` });

    if (item.quantity < parsedQty) {
      return res.status(400).json({
        error: `Stok tidak cukup. "${code}" hanya tersedia ${item.quantity} unit, tetapi Anda mencoba menjual ${parsedQty}.`
      });
    }

    const total_price = parsedQty * parsedPrice;

    await client.query('BEGIN');

    await client.query(
      `INSERT INTO transactions (type, item_code, quantity, price_per_unit, total_price, transaction_date, created_by)
       VALUES ('sell', $1, $2, $3, $4, $5, $6)`,
      [code, parsedQty, parsedPrice, total_price, transaction_date, req.user.email]
    );

    await client.query('UPDATE items SET quantity = quantity - $1, updated_at = NOW() WHERE code = $2', [parsedQty, code]);

    await client.query('COMMIT');

    const updated = await getOne('SELECT code, name, quantity FROM items WHERE code = $1', [code]);

    res.status(201).json({
      message: 'Penjualan berhasil dicatat.',
      transaction: { type: 'sell', item_code: code, quantity: parsedQty, price_per_unit: parsedPrice, total_price, transaction_date },
      updated_stock: updated.quantity
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Gagal mencatat penjualan.' });
  } finally {
    client.release();
  }
});

app.get('/api/transactions', authMiddleware, async (req, res) => {
  try {
    const { type, item_code, start_date, end_date, limit, offset } = req.query;

    let whereClauses = [];
    let params = [];
    let paramIdx = 1;

    if (type) { whereClauses.push(`t.type = $${paramIdx++}`); params.push(type); }
    if (item_code) { whereClauses.push(`t.item_code = $${paramIdx++}`); params.push(item_code.trim().toUpperCase()); }
    if (start_date) { whereClauses.push(`t.transaction_date >= $${paramIdx++}`); params.push(start_date); }
    if (end_date) { whereClauses.push(`t.transaction_date <= $${paramIdx++}`); params.push(end_date); }

    const whereSQL = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';
    const parsedLimit = parseInt(limit, 10) || 200;
    const parsedOffset = parseInt(offset, 10) || 0;

    const transactions = await getAll(
      `SELECT t.id, t.type, t.item_code, i.name AS item_name, t.quantity,
              t.price_per_unit, t.total_price, t.transaction_date, t.created_by, t.created_at
       FROM transactions t
       LEFT JOIN items i ON t.item_code = i.code
       ${whereSQL}
       ORDER BY t.transaction_date DESC, t.id DESC
       LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, parsedLimit, parsedOffset]
    );

    const countResult = await getOne(
      `SELECT COUNT(*) AS total FROM transactions t ${whereSQL}`,
      params
    );

    res.json({ transactions, total: parseInt(countResult?.total || 0), limit: parsedLimit, offset: parsedOffset });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuat riwayat transaksi.' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Initialize DB then export
let dbReady = false;
const readyPromise = initDb().then(() => { dbReady = true; }).catch(err => {
  console.error('DB init failed:', err);
});

// For Vercel serverless: ensure DB is initialized before handling requests
app.use(async (req, res, next) => {
  if (!dbReady) {
    try { await readyPromise; } catch { return res.status(500).json({ error: 'Database tidak tersedia.' }); }
  }
  next();
});

module.exports = app;

// Standalone server mode (for local dev: node api/index.js)
if (require.main === module) {
  const PORT = process.env.PORT || 3001;
  readyPromise.then(() => {
    app.listen(PORT, () => {
      console.log(`✅ API server running on http://localhost:${PORT}`);
    });
  }).catch(err => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
}
