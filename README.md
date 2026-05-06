# QuickMaid

QuickMaid is a responsive full-stack college project for on-demand maid and home cleaning service booking. It uses React + Vite for the frontend, Node.js + Express for the backend, SQLite for database-style storage, JWT authentication, bcrypt password hashing, and Recharts for admin analytics.

## Features

- Landing page, services page, booking page, login/register page
- User dashboard to track booking status and submit reviews for completed bookings
- Worker dashboard to view assigned jobs, manage availability, and see schedule details
- Admin dashboard with KPIs, charts, booking management and service management
- SQLite tables: `users`, `services`, `workers`, `bookings`, `payments`, `reviews`
- Automatic sample data on first run
- Smart Worker Assignment suggestions based on service type, worker skills, rating and slot availability
- Protected role-based routes for users, workers and admins
- Server-side validation for auth, booking, service and status update requests

## Dummy Login Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@quickmaid.com` | `admin123` |
| User | `user@quickmaid.com` | `user123` |
| Worker | `anita@quickmaid.com` | `worker123` |

## Folder Structure

```text
QuickMaid/
  server/
    db.js          SQLite tables, migrations and hashed sample data
    index.js       Express API routes, auth middleware and validation
  src/
    api/client.js  API helper with bearer token support
    context/       Auth context
    routes/        Protected route wrapper
    App.jsx        React routes, pages and components
    main.jsx       React bootstrap entry
    styles.css     Responsive UI styling
  index.html
  package.json
  vite.config.js
  README.md
```

## Setup in Replit

1. Create a new Replit project and choose Node.js.
2. Upload or paste this project into the Replit workspace.
3. Open the Shell and install dependencies:

```bash
npm install
```

4. Optional: create `.env` from `.env.example` and set a strong `JWT_SECRET`.
   - If needed, update `CORS_ORIGIN` for your frontend origin.

5. Start frontend and backend together:

```bash
npm run dev
```

6. Open the web preview. Vite runs on port `5173` and the Express API runs on port `5000`.

## Useful API Routes

- `POST /api/register`
- `POST /api/login`
- `GET /api/me`
- `GET /api/services`
- `POST /api/bookings` - user only
- `GET /api/bookings` - role-scoped
- `POST /api/services` - admin only
- `GET /api/workers` - admin only
- `GET /api/bookings/:id/suggestions` - admin only
- `PUT /api/bookings/:id/assign` - admin only
- `PUT /api/bookings/:id/status` - role-scoped
- `GET /api/reviews` - authenticated user, worker, or admin
- `POST /api/reviews` - user only, for completed bookings
- `GET /api/workers/schedule` - worker only
- `PUT /api/workers/availability` - worker only
- `GET /api/admin/analytics` - admin only

## Deploy Online

The app can run as one Node web service because Express serves the built React files in production.

Recommended Render settings:

- Service type: Web Service
- Runtime: Node
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`
- Environment variables:
  - `NODE_ENV=production`
  - `JWT_SECRET=<long-random-secret>`
  - `DB_PATH=/opt/render/project/src/data/quickmaid.db`

If you need database data to survive redeploys, attach a persistent disk and mount it at `/opt/render/project/src/data`. Without a persistent disk, SQLite data can reset when the service restarts or redeploys.

## Notes for Project Viva

- Passwords are hashed with bcrypt before storage. Existing local databases are migrated by filling `password_hash` from older demo password values when needed.
- Login returns a JWT token. Protected API routes require `Authorization: Bearer <token>`.
- The SQLite database file is created automatically at `server/quickmaid.db`.
- Smart assignment is implemented in `server/index.js` by scoring available workers using skill match, rating and booking time conflicts.
