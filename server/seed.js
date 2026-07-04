require('dotenv').config();
const bcrypt = require('bcryptjs');
const { initDb, prepare } = require('./db');

async function seed() {
  await initDb();
  console.log('Seeding database...');

  // Create demo user
  const password_hash = bcrypt.hashSync('admin123', 10);
  const existingUser = prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existingUser) {
    prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('admin', password_hash);
    console.log('  ✅ Demo user: admin / admin123');
  } else {
    console.log('  ⏭️  Demo user already exists');
  }

  // Create sample items
  const items = [
    { code: 'LAP-001', name: 'Dell Latitude Laptop' },
    { code: 'MON-002', name: 'Dell 24" Monitor' },
    { code: 'KEY-003', name: 'Logitech Wireless Keyboard' },
    { code: 'MOU-004', name: 'Logitech Wireless Mouse' },
    { code: 'PEN-005', name: 'Ballpoint Pen (Box of 12)' },
    { code: 'PAP-006', name: 'A4 Paper (Ream)' },
  ];

  for (const item of items) {
    const exists = prepare('SELECT id FROM items WHERE code = ?').get(item.code);
    if (!exists) {
      prepare('INSERT INTO items (code, name) VALUES (?, ?)').run(item.code, item.name);
      console.log(`  ✅ Item: ${item.code} — ${item.name}`);
    } else {
      console.log(`  ⏭️  Item ${item.code} already exists`);
    }
  }

  // Add sample transactions if none exist
  const txnCount = prepare('SELECT COUNT(*) AS cnt FROM transactions').get();
  if (txnCount && txnCount.cnt === 0) {
    const transactions = [
      { type: 'buy', item_code: 'LAP-001', quantity: 10, price: 850.00, date: '2026-06-15', by: 'admin' },
      { type: 'buy', item_code: 'MON-002', quantity: 15, price: 180.00, date: '2026-06-15', by: 'admin' },
      { type: 'buy', item_code: 'KEY-003', quantity: 20, price: 35.00, date: '2026-06-20', by: 'admin' },
      { type: 'buy', item_code: 'MOU-004', quantity: 25, price: 25.00, date: '2026-06-20', by: 'admin' },
      { type: 'buy', item_code: 'PEN-005', quantity: 50, price: 8.00, date: '2026-06-22', by: 'admin' },
      { type: 'buy', item_code: 'PAP-006', quantity: 100, price: 5.50, date: '2026-06-22', by: 'admin' },
      { type: 'sell', item_code: 'LAP-001', quantity: 2, price: 1200.00, date: '2026-06-25', by: 'admin' },
      { type: 'sell', item_code: 'KEY-003', quantity: 3, price: 55.00, date: '2026-06-28', by: 'admin' },
      { type: 'sell', item_code: 'PEN-005', quantity: 5, price: 15.00, date: '2026-07-01', by: 'admin' },
    ];

    for (const t of transactions) {
      prepare(`
        INSERT INTO transactions (type, item_code, quantity, price_per_unit, total_price, transaction_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(t.type, t.item_code, t.quantity, t.price, t.quantity * t.price, t.date, t.by);

      const delta = t.type === 'buy' ? t.quantity : -t.quantity;
      prepare('UPDATE items SET quantity = quantity + ? WHERE code = ?').run(delta, t.item_code);

      console.log(`  ✅ ${t.type.toUpperCase()}: ${t.item_code} x${t.quantity} @ $${t.price} on ${t.date}`);
    }
  } else {
    console.log('  ⏭️  Transactions already exist');
  }

  console.log('\n🎉 Seed complete! You can now log in with admin / admin123');
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
