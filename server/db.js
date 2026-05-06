const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'quickmaid.db');

async function getDb() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  await db.exec('PRAGMA foreign_keys = ON');
  return db;
}

async function initDb() {
  const db = await getDb();

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL CHECK(role IN ('user', 'admin', 'worker')),
      phone TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      price_per_hour INTEGER NOT NULL,
      duration_suggestion INTEGER NOT NULL,
      icon TEXT NOT NULL,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      skills TEXT NOT NULL,
      area TEXT NOT NULL,
      rating REAL DEFAULT 4.5,
      available INTEGER DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      worker_id INTEGER,
      booking_date TEXT NOT NULL,
      booking_time TEXT NOT NULL,
      duration INTEGER NOT NULL,
      address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      total_amount INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (service_id) REFERENCES services(id),
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL,
      status TEXT NOT NULL,
      paid_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    );
  `);

  await db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_booking_id ON reviews(booking_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_worker_id ON bookings(worker_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_workers_user_id ON workers(user_id);
  `);

  await migrateUsersTable(db);

  const existing = await db.get('SELECT COUNT(*) AS count FROM users');
  if (existing.count === 0) {
    await seedData(db);
  }

  return db;
}

async function migrateUsersTable(db) {
  const columns = await db.all('PRAGMA table_info(users)');
  const hasPassword = columns.some((column) => column.name === 'password');
  const hasPasswordHash = columns.some((column) => column.name === 'password_hash');

  if (!hasPasswordHash) {
    await db.run('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }

  if (hasPassword) {
    const users = await db.all(
      'SELECT id, password FROM users WHERE password_hash IS NULL OR password_hash = ""'
    );
    for (const user of users) {
      const passwordHash = await bcrypt.hash(user.password, 10);
      await db.run('UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, user.id);
    }
  }
}

async function seedData(db) {
  const [adminHash, userHash, workerHash] = await Promise.all([
    bcrypt.hash('admin123', 10),
    bcrypt.hash('user123', 10),
    bcrypt.hash('worker123', 10)
  ]);

  await db.run(
    `INSERT INTO users (name, email, password_hash, role, phone) VALUES
      ('Admin Manager', 'admin@quickmaid.com', ?, 'admin', '9000000001'),
      ('Priya Sharma', 'user@quickmaid.com', ?, 'user', '9000000002'),
      ('Anita Worker', 'anita@quickmaid.com', ?, 'worker', '9000000003'),
      ('Ravi Worker', 'ravi@quickmaid.com', ?, 'worker', '9000000004'),
      ('Meena Worker', 'meena@quickmaid.com', ?, 'worker', '9000000005')`,
    adminHash,
    userHash,
    workerHash,
    workerHash,
    workerHash
  );

  await db.run(
    `INSERT INTO services (name, type, description, price_per_hour, duration_suggestion, icon) VALUES
      ('Home Cleaning', 'cleaning', 'Complete room dusting, sweeping, mopping and surface cleaning.', 249, 2, 'Sparkles'),
      ('Bathroom Deep Clean', 'deep-cleaning', 'Stain removal, tile scrubbing, fittings polish and sanitization.', 349, 2, 'Bath'),
      ('Kitchen Cleaning', 'kitchen', 'Grease removal, platform cleaning, sink wash and appliance exterior wipe.', 299, 2, 'CookingPot'),
      ('Laundry Help', 'laundry', 'Clothes washing support, drying setup and basic folding.', 199, 1, 'Shirt'),
      ('Move-in Cleaning', 'deep-cleaning', 'Full vacant-home cleaning before shifting or after renovation.', 399, 4, 'Home')`
  );

  await db.run(
    `INSERT INTO workers (user_id, skills, area, rating, available) VALUES
      (3, 'cleaning,deep-cleaning,bathroom', 'North Campus', 4.8, 1),
      (4, 'kitchen,laundry,cleaning', 'City Center', 4.6, 1),
      (5, 'deep-cleaning,move-in,cleaning', 'South Extension', 4.9, 1)`
  );

  await db.run(
    `INSERT INTO bookings
      (user_id, service_id, worker_id, booking_date, booking_time, duration, address, status, total_amount)
     VALUES
      (2, 1, 1, '2026-05-04', '10:00', 2, 'B-21, Green Park, Delhi', 'Assigned', 498),
      (2, 2, 3, '2026-05-05', '13:00', 2, 'Flat 302, Sunrise Apartments', 'Completed', 698),
      (2, 3, NULL, '2026-05-06', '09:30', 2, 'Hostel Block C, Room 18', 'Pending', 598)`
  );

  await db.run(
    `INSERT INTO payments (booking_id, amount, method, status) VALUES
      (1, 498, 'UPI', 'Paid'),
      (2, 698, 'Card', 'Paid'),
      (3, 598, 'Cash', 'Pending')`
  );

  await db.run(
    `INSERT INTO reviews (booking_id, user_id, worker_id, rating, comment) VALUES
      (2, 2, 3, 5, 'Very punctual and clean work.')`
  );
}

module.exports = { initDb };
