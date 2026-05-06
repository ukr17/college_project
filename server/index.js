const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'quickmaid-dev-secret-change-me';
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['http://localhost:5173'];

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set in production');
  process.exit(1);
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error('CORS origin not allowed'));
    }
  })
);
app.use(express.json());

let db;

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, worker_id: user.worker_id || null },
    JWT_SECRET,
    { expiresIn: '8h' }
  );
}

function publicUser(user) {
  const { password_hash, password, ...safeUser } = user;
  return safeUser;
}

async function getUserForToken(id) {
  const user = await db.get('SELECT id, name, email, role, phone FROM users WHERE id = ?', id);
  if (!user) return null;
  if (user.role === 'worker') {
    const worker = await db.get('SELECT id, skills, area, rating FROM workers WHERE user_id = ?', user.id);
    if (worker) {
      user.worker_id = worker.id;
      user.skills = worker.skills;
      user.area = worker.area;
    }
  }
  return user;
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ message: 'Login required.' });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    res.status(401).json({ message: 'Session expired. Please login again.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: 'You are not allowed to access this resource.' });
    }
    next();
  };
}

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        message: result.error.issues[0]?.message || 'Invalid request data.'
      });
    }
    req.body = result.data;
    next();
  };
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  phone: z.string().trim().optional().default('')
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.')
});

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required.'),
  type: z.string().trim().min(2, 'Service type is required.'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.'),
  price_per_hour: z.coerce.number().int().positive('Price must be positive.'),
  duration_suggestion: z.coerce.number().int().min(1).max(8),
  icon: z.string().trim().optional().default('Sparkles'),
  active: z.coerce.boolean().optional()
});

const timeMatcher = /^([01]\d|2[0-3]):([0-5]\d)$/;

const bookingSchema = z.object({
  service_id: z.coerce.number().int().positive('Choose a valid service.'),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date.'),
  booking_time: z.string().regex(timeMatcher, 'Choose a valid time.').refine((value) => {
    const [hour, minute] = value.split(':').map(Number);
    const minutes = hour * 60 + minute;
    return minutes >= 360 && minutes <= 1320;
  }, 'Booking time must be between 06:00 and 22:00.'),
  duration: z.coerce.number().int().min(1).max(6),
  address: z.string().trim().min(10, 'Address must be at least 10 characters.')
});

const assignSchema = z.object({
  worker_id: z.coerce.number().int().positive('Choose a valid worker.')
});

const availabilitySchema = z.object({
  available: z.boolean()
});

const reviewSchema = z.object({
  booking_id: z.coerce.number().int().positive('Choose a valid booking.'),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500, 'Comment must be 500 characters or less.').optional().default('')
});

const statusSchema = z.object({
  status: z.enum(['Pending', 'Assigned', 'Completed', 'Cancelled'])
});

function bookingSelect() {
  return `
    SELECT
      b.*,
      u.name AS customer_name,
      u.email AS customer_email,
      s.name AS service_name,
      s.type AS service_type,
      s.price_per_hour,
      wu.name AS worker_name
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    JOIN services s ON s.id = b.service_id
    LEFT JOIN workers w ON w.id = b.worker_id
    LEFT JOIN users wu ON wu.id = w.user_id
  `;
}

async function suggestWorkers(serviceType, bookingDate, bookingTime) {
  const workers = await db.all(`
    SELECT w.*, u.name, u.email
    FROM workers w
    JOIN users u ON u.id = w.user_id
    WHERE w.available = 1
  `);

  const scored = [];
  for (const worker of workers) {
    const conflict = await db.get(
      `SELECT id FROM bookings
       WHERE worker_id = ?
       AND booking_date = ?
       AND booking_time = ?
       AND status IN ('Assigned', 'Pending')`,
      worker.id,
      bookingDate,
      bookingTime
    );

    if (conflict) continue;

    const skills = worker.skills.toLowerCase();
    let score = Number(worker.rating) * 10;
    if (skills.includes(serviceType.toLowerCase())) score += 30;
    if (skills.includes('cleaning')) score += 5;

    scored.push({
      ...worker,
      score: Math.round(score),
      reason: skills.includes(serviceType.toLowerCase())
        ? 'Strong skill match and available at this time'
        : 'Available nearby with good rating'
    });
  }

  return scored.sort((a, b) => b.score - a.score);
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'QuickMaid API' });
});

app.post('/api/register', validate(registerSchema), asyncRoute(async (req, res) => {
  const { name, email, password, phone } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const columns = await db.all('PRAGMA table_info(users)');
    const hasLegacyPasswordColumn = columns.some((column) => column.name === 'password');
    const result = hasLegacyPasswordColumn
      ? await db.run(
        'INSERT INTO users (name, email, password, password_hash, role, phone) VALUES (?, ?, ?, ?, ?, ?)',
        name,
        email,
        '',
        passwordHash,
        'user',
        phone || ''
      )
      : await db.run(
        'INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
        name,
        email,
        passwordHash,
        'user',
        phone || ''
      );
    const user = await db.get('SELECT id, name, email, role, phone FROM users WHERE id = ?', result.lastID);
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('users.email')) {
      return res.status(409).json({ message: 'Email already exists.' });
    }
    throw error;
  }
}));

app.post('/api/login', validate(loginSchema), asyncRoute(async (req, res) => {
  const { email, password } = req.body;
  const user = await db.get(
    'SELECT id, name, email, role, phone, password_hash FROM users WHERE email = ?',
    email
  );

  if (!user || !(await bcrypt.compare(password, user.password_hash || ''))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  if (user.role === 'worker') {
    const worker = await db.get('SELECT id, skills, area, rating FROM workers WHERE user_id = ?', user.id);
    if (worker) {
      user.worker_id = worker.id;
      user.skills = worker.skills;
      user.area = worker.area;
    }
  }

  const token = signToken(user);
  res.json({ token, user: publicUser(user) });
}));

app.get('/api/me', authenticate, asyncRoute(async (req, res) => {
  const user = await getUserForToken(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user });
}));

app.get('/api/services', asyncRoute(async (req, res) => {
  const services = await db.all('SELECT * FROM services ORDER BY id');
  res.json(services);
}));

app.post('/api/services', authenticate, requireRole('admin'), validate(serviceSchema), asyncRoute(async (req, res) => {
  const { name, type, description, price_per_hour, duration_suggestion, icon } = req.body;
  const result = await db.run(
    `INSERT INTO services (name, type, description, price_per_hour, duration_suggestion, icon)
     VALUES (?, ?, ?, ?, ?, ?)`,
    name,
    type,
    description,
    Number(price_per_hour),
    Number(duration_suggestion),
    icon || 'Sparkles'
  );
  const service = await db.get('SELECT * FROM services WHERE id = ?', result.lastID);
  res.status(201).json(service);
}));

app.put('/api/services/:id', authenticate, requireRole('admin'), validate(serviceSchema), asyncRoute(async (req, res) => {
  const { name, type, description, price_per_hour, duration_suggestion, active } = req.body;
  await db.run(
    `UPDATE services
     SET name = ?, type = ?, description = ?, price_per_hour = ?, duration_suggestion = ?, active = ?
     WHERE id = ?`,
    name,
    type,
    description,
    Number(price_per_hour),
    Number(duration_suggestion),
    active ? 1 : 0,
    req.params.id
  );
  const service = await db.get('SELECT * FROM services WHERE id = ?', req.params.id);
  res.json(service);
}));

app.get('/api/workers', authenticate, requireRole('admin'), asyncRoute(async (req, res) => {
  const workers = await db.all(`
    SELECT w.*, u.name, u.email, u.phone
    FROM workers w
    JOIN users u ON u.id = w.user_id
    ORDER BY w.rating DESC
  `);
  res.json(workers);
}));

app.get('/api/bookings', authenticate, asyncRoute(async (req, res) => {
  const { userId, workerId } = req.query;
  let sql = `${bookingSelect()} WHERE 1 = 1`;
  const params = [];

  if (req.user.role === 'user') {
    sql += ' AND b.user_id = ?';
    params.push(req.user.id);
  } else if (req.user.role === 'worker') {
    sql += ' AND b.worker_id = ?';
    params.push(req.user.worker_id);
  } else if (userId) {
    sql += ' AND b.user_id = ?';
    params.push(userId);
  }

  if (req.user.role === 'admin' && workerId) {
    sql += ' AND b.worker_id = ?';
    params.push(workerId);
  }

  sql += ' ORDER BY b.created_at DESC';
  const bookings = await db.all(sql, params);
  res.json(bookings);
}));

app.post('/api/bookings', authenticate, requireRole('user'), validate(bookingSchema), asyncRoute(async (req, res) => {
  const { service_id, booking_date, booking_time, duration, address } = req.body;
  const today = new Date().toISOString().slice(0, 10);
  if (booking_date < today) {
    return res.status(400).json({ message: 'Booking date cannot be in the past.' });
  }

  const service = await db.get('SELECT * FROM services WHERE id = ? AND active = 1', service_id);
  if (!service) return res.status(404).json({ message: 'Service not found.' });

  const total = Number(duration) * Number(service.price_per_hour);
  const result = await db.run(
    `INSERT INTO bookings
      (user_id, service_id, booking_date, booking_time, duration, address, status, total_amount)
     VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?)`,
    req.user.id,
    service_id,
    booking_date,
    booking_time,
    Number(duration),
    address,
    total
  );

  await db.run(
    'INSERT INTO payments (booking_id, amount, method, status) VALUES (?, ?, ?, ?)',
    result.lastID,
    total,
    'Cash',
    'Pending'
  );

  const booking = await db.get(`${bookingSelect()} WHERE b.id = ?`, result.lastID);
  res.status(201).json(booking);
}));

app.get('/api/bookings/:id/suggestions', authenticate, requireRole('admin'), asyncRoute(async (req, res) => {
  const booking = await db.get(`${bookingSelect()} WHERE b.id = ?`, req.params.id);
  if (!booking) return res.status(404).json({ message: 'Booking not found.' });

  const suggestions = await suggestWorkers(
    booking.service_type,
    booking.booking_date,
    booking.booking_time
  );
  res.json(suggestions);
}));

app.put('/api/bookings/:id/assign', authenticate, requireRole('admin'), validate(assignSchema), asyncRoute(async (req, res) => {
  const { worker_id } = req.body;
  const worker = await db.get('SELECT id FROM workers WHERE id = ? AND available = 1', worker_id);
  if (!worker) return res.status(404).json({ message: 'Worker not found or unavailable.' });

  await db.run(
    'UPDATE bookings SET worker_id = ?, status = ? WHERE id = ?',
    worker_id,
    'Assigned',
    req.params.id
  );
  const updatedBooking = await db.get(`${bookingSelect()} WHERE b.id = ?`, req.params.id);
  res.json(updatedBooking);
}));

app.get('/api/workers/schedule', authenticate, requireRole('worker'), asyncRoute(async (req, res) => {
  const workerBookings = await db.all(
    `${bookingSelect()} WHERE b.worker_id = ? ORDER BY b.booking_date, b.booking_time`,
    req.user.worker_id
  );
  const worker = await db.get('SELECT available FROM workers WHERE id = ?', req.user.worker_id);
  res.json({ bookings: workerBookings, available: Boolean(worker?.available) });
}));

app.put('/api/workers/availability', authenticate, requireRole('worker'), validate(availabilitySchema), asyncRoute(async (req, res) => {
  const { available } = req.body;
  await db.run('UPDATE workers SET available = ? WHERE id = ?', available ? 1 : 0, req.user.worker_id);
  res.json({ available });
}));

app.get('/api/reviews', authenticate, asyncRoute(async (req, res) => {
  const baseQuery = `
    SELECT r.*, b.booking_date, b.booking_time, s.name AS service_name, u.name AS customer_name
    FROM reviews r
    JOIN bookings b ON b.id = r.booking_id
    JOIN services s ON s.id = b.service_id
    JOIN users u ON u.id = r.user_id
  `;
  let query = baseQuery;
  const params = [];
  if (req.user.role === 'user') {
    query += ' WHERE r.user_id = ?';
    params.push(req.user.id);
  } else if (req.user.role === 'worker') {
    query += ' WHERE r.worker_id = ?';
    params.push(req.user.worker_id);
  }
  query += ' ORDER BY r.created_at DESC';
  const reviews = await db.all(query, params);
  res.json(reviews);
}));

app.post('/api/reviews', authenticate, requireRole('user'), validate(reviewSchema), asyncRoute(async (req, res) => {
  const { booking_id, rating, comment } = req.body;
  const booking = await db.get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', booking_id, req.user.id);
  if (!booking) return res.status(404).json({ message: 'Booking not found.' });
  if (booking.status !== 'Completed') return res.status(400).json({ message: 'You can only review completed bookings.' });
  const existing = await db.get('SELECT id FROM reviews WHERE booking_id = ?', booking_id);
  if (existing) return res.status(409).json({ message: 'A review for this booking already exists.' });

  const result = await db.run(
    'INSERT INTO reviews (booking_id, user_id, worker_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
    booking_id,
    req.user.id,
    booking.worker_id,
    rating,
    comment || ''
  );
  const review = await db.get('SELECT * FROM reviews WHERE id = ?', result.lastID);
  res.status(201).json(review);
}));

app.put('/api/bookings/:id/status', authenticate, validate(statusSchema), asyncRoute(async (req, res) => {
  const { status } = req.body;
  const booking = await db.get('SELECT * FROM bookings WHERE id = ?', req.params.id);
  if (!booking) return res.status(404).json({ message: 'Booking not found.' });

  if (req.user.role === 'worker') {
    if (booking.worker_id !== req.user.worker_id || status !== 'Completed') {
      return res.status(403).json({ message: 'Workers can only complete their own assigned jobs.' });
    }
  } else if (req.user.role === 'user') {
    if (booking.user_id !== req.user.id || status !== 'Cancelled' || booking.status === 'Completed') {
      return res.status(403).json({ message: 'Users can only cancel their own active bookings.' });
    }
  } else if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You are not allowed to update this booking.' });
  }

  await db.run('UPDATE bookings SET status = ? WHERE id = ?', status, req.params.id);
  if (status === 'Completed') {
    await db.run('UPDATE payments SET status = ? WHERE booking_id = ?', 'Paid', req.params.id);
  }
  const updatedBooking = await db.get(`${bookingSelect()} WHERE b.id = ?`, req.params.id);
  res.json(updatedBooking);
}));

app.get('/api/admin/analytics', authenticate, requireRole('admin'), asyncRoute(async (req, res) => {
  const stats = await db.get(`
    SELECT
      COUNT(*) AS totalBookings,
      SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pendingBookings,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completedBookings,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
    FROM bookings
  `);

  const byService = await db.all(`
    SELECT s.name, COUNT(b.id) AS bookings, COALESCE(SUM(b.total_amount), 0) AS revenue
    FROM services s
    LEFT JOIN bookings b ON b.service_id = s.id
    GROUP BY s.id
    ORDER BY bookings DESC
  `);

  const byStatus = await db.all(`
    SELECT status, COUNT(*) AS count
    FROM bookings
    GROUP BY status
  `);

  res.json({ stats, byService, byStatus });
}));

if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Server error. Please try again.' });
});

initDb().then((database) => {
  db = database;
  app.listen(PORT, () => {
    console.log(`QuickMaid API running on http://localhost:${PORT}`);
  });
});
