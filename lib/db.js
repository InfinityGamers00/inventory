const { Pool } = require('pg');

// Parse connection string from env or use default
const connectionString = process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_Dkmh4ifb5srN@ep-misty-bar-aog8f7m4-pooler.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on('error', (err) => {
  console.error('⚠️ Unexpected pool error:', err.message);
});

// Initialize tables
async function initDb() {
  const client = await pool.connect();
  try {
    console.log('📡 Connecting to PostgreSQL...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        name TEXT,
        picture TEXT
      )
    `);
    // Add columns if they don't exist (for existing tables)
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS picture TEXT`);
    await client.query(`ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS authorized_emails (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        is_admin BOOLEAN NOT NULL DEFAULT false,
        added_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS items (
        id SERIAL PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL CHECK(type IN ('buy', 'sell')),
        item_code TEXT NOT NULL REFERENCES items(code),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        price_per_unit REAL NOT NULL CHECK(price_per_unit >= 0),
        total_price REAL NOT NULL,
        transaction_date DATE NOT NULL,
        created_by TEXT NOT NULL REFERENCES users(username),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_txns_item_code ON transactions(item_code)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_txns_date ON transactions(transaction_date)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_txns_type ON transactions(type)');
    console.log('✅ Database tables ready');
  } catch (err) {
    console.error('❌ Database init failed:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

// Query helpers
async function query(text, params) {
  const result = await pool.query(text, params);
  return result;
}

async function getOne(text, params) {
  const result = await pool.query(text, params);
  return result.rows[0] || null;
}

async function getAll(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

async function insert(text, params) {
  const result = await pool.query(text, params);
  return result.rows[0] || null;
}

// Close pool (for graceful shutdown)
async function close() {
  await pool.end();
}

module.exports = { initDb, query, getOne, getAll, insert, close, pool };
