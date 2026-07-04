const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'inventory.db');

let db = null;

// Helper: convert sql.js column/values arrays to array of objects
function rowsToObjects(columns, values) {
  return values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

// Save database to file
function saveToFile() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

// Initialize the database (async)
async function initDb() {
  const SQL = await initSqlJs();

  // Try to load existing database
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON');

  // Create tables
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, quantity INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL CHECK(type IN ('buy', 'sell')), item_code TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), price_per_unit REAL NOT NULL CHECK(price_per_unit >= 0), total_price REAL NOT NULL, transaction_date TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (item_code) REFERENCES items(code), FOREIGN KEY (created_by) REFERENCES users(username))`);

  // Create indexes
  db.run('CREATE INDEX IF NOT EXISTS idx_transactions_item_code ON transactions(item_code)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date)');
  db.run('CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type)');

  saveToFile();
  console.log('✅ Database initialized successfully.');
}

// --- Query helpers (better-sqlite3-like API) ---

function prepare(sql) {
  const stmt = db.prepare(sql);
  return {
    get(...params) {
      stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return undefined;
    },
    all(...params) {
      stmt.bind(params);
      const results = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    },
    run(...params) {
      stmt.bind(params);
      stmt.step();
      // Get last insert rowid
      let lastInsertRowid = 0;
      try {
        const r = db.exec('SELECT last_insert_rowid() AS id');
        if (r.length && r[0].values.length) lastInsertRowid = r[0].values[0][0];
      } catch (e) { /* ignore */ }
      const changes = db.getRowsModified();
      stmt.free();
      saveToFile();
      return { lastInsertRowid, changes };
    },
  };
}

// Execute raw SQL (for statements that don't need prepared params, or for exec-style)
function execRaw(sql) {
  db.run(sql);
  saveToFile();
}

// Get the raw db for exec-style queries that return results
function execQuery(sql) {
  const results = db.exec(sql);
  if (!results.length) return [];
  const { columns, values } = results[0];
  return rowsToObjects(columns, values);
}

function getDb() { return db; }
function save() { saveToFile(); }

module.exports = { initDb, prepare, execRaw, execQuery, getDb, save };
