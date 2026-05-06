import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Bath,
  BriefcaseBusiness,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  CookingPot,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  UserRound,
  UsersRound,
  WalletCards,
  X
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { api } from './api/client';
import { useAuth } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { ServiceCard } from './components/ServiceCard';
import { DashboardShell } from './components/DashboardShell';
import { EmptyState } from './components/EmptyState';
import { StatusPill } from './components/StatusPill';
import { ReviewForm } from './components/ReviewForm';
import { WorkerSchedule } from './components/WorkerSchedule';
import heroImage from './assets/quickmaid-hero.png';
import servicesImage from './assets/quickmaid-services.png';

const routeLabels = [
  ['/', 'Home'],
  ['/services', 'Services'],
  ['/book', 'Book Now']
];

function formatMoney(value) {
  return `Rs. ${Number(value || 0).toLocaleString('en-IN')}`;
}

function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [services, setServices] = useState([]);
  const [servicesError, setServicesError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setServicesError('');
    api('/services')
      .then(setServices)
      .catch((error) => setServicesError(error.message));
  }, [refreshKey]);

  return (
    <div className="app">
      <ScrollToTop />
      <Navbar open={menuOpen} setOpen={setMenuOpen} />
      <main>
        {servicesError && <p className="topError">{servicesError}</p>}
        <Routes>
          <Route path="/" element={<Landing services={services} />} />
          <Route path="/services" element={<Services services={services} />} />
          <Route
            path="/book"
            element={
              <ProtectedRoute roles={['user']}>
                <Booking services={services} refresh={() => setRefreshKey((v) => v + 1)} />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={['user']}>
                <UserDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/worker"
            element={
              <ProtectedRoute roles={['worker']}>
                <WorkerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboard services={services} reloadServices={() => setRefreshKey((v) => v + 1)} />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, left: 0 });
    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0 }));
  }, [pathname]);

  return null;
}

function Navbar({ open, setOpen }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = useMemo(() => {
    const items = [...routeLabels];
    if (user?.role === 'user') items.push(['/dashboard', 'My Dashboard']);
    if (user?.role === 'worker') items.push(['/worker', 'Worker']);
    if (user?.role === 'admin') items.push(['/admin', 'Admin']);
    if (!user) items.push(['/login', 'Login']);
    return items;
  }, [user]);

  function goHome() {
    setOpen(false);
    navigate('/');
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }

  function handleLogout() {
    logout();
    setOpen(false);
    navigate('/');
    window.scrollTo({ top: 0, left: 0 });
  }

  function handleNavClick() {
    setOpen(false);
    window.scrollTo({ top: 0, left: 0 });
  }

  return (
    <header className="navbar">
      <button className="brand" onClick={goHome} aria-label="QuickMaid home">
        <span className="brandMark"><Sparkles size={22} /></span>
        <span>QuickMaid</span>
      </button>

      <nav className={open ? 'navLinks open' : 'navLinks'}>
        {navItems.map(([to, label]) => (
          <NavLink key={to} to={to} onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            {label}
          </NavLink>
        ))}
        {user && (
          <button className="logoutBtn" onClick={handleLogout}>
            <LogOut size={17} /> Logout
          </button>
        )}
      </nav>

      <button className="menuButton" onClick={() => setOpen(!open)} aria-label="Open menu">
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}

function Landing({ services }) {
  const navigate = useNavigate();
  const featured = services.slice(0, 3);

  return (
    <>
      <section className="heroSection">
        <div className="heroContent">
          <div className="eyebrow"><ShieldCheck size={16} /> Trusted home help in minutes</div>
          <h1>Book reliable maids and cleaning experts without the calling chaos.</h1>
          <p>
            QuickMaid helps families, students and working professionals book verified home cleaning
            support by service, date and time.
          </p>
          <div className="heroActions">
            <button className="primaryBtn" onClick={() => navigate('/book')}>
              Book a Service <ChevronRight size={18} />
            </button>
            <button className="secondaryBtn" onClick={() => navigate('/services')}>View Services</button>
          </div>
          <div className="heroStats">
            <span><strong>4.8/5</strong> average rating</span>
            <span><strong>30 min</strong> quick assignment</span>
            <span><strong>6+</strong> service types</span>
          </div>
        </div>
        <div className="heroVisual" aria-label="QuickMaid home service preview">
          <div className="heroImageShell">
            <img src={heroImage} alt="Professional home cleaner in a bright apartment" />
            <div className="bookingFloat">
              <span className="statusPill assigned">Assigned</span>
              <strong>Home Cleaning</strong>
              <small>Worker matched in 12 min</small>
            </div>
            <div className="ratingFloat">
              <Star size={18} fill="currentColor" />
              <span>4.8 trusted rating</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="sectionTitle">
          <span>Popular services</span>
          <h2>Cleaning help for the moments that pile up fastest.</h2>
        </div>
        <div className="serviceGrid">
          {featured.map((service) => <ServiceCard key={service.id} service={service} onBook={() => navigate('/book')} />)}
        </div>
      </section>

      <section className="imageBand">
        <div className="imageBandMedia">
          <img src={servicesImage} alt="QuickMaid cleaning, kitchen and laundry service moments" />
        </div>
        <div className="imageBandCopy">
          <span>Made for busy homes</span>
          <h2>From quick tidy-ups to deep cleaning, everything stays bookable and trackable.</h2>
          <p>
            Customers choose the slot, admins assign the right worker, and every role gets a focused dashboard.
          </p>
          <button className="secondaryBtn" onClick={() => navigate('/services')}>Explore Services</button>
        </div>
      </section>

      <section className="processBand">
        <Step icon={CalendarCheck} title="Choose slot" text="Pick service, date, time and duration." />
        <Step icon={UsersRound} title="Smart assign" text="Admin gets worker suggestions by skill and availability." />
        <Step icon={CheckCircle2} title="Track status" text="User and worker dashboards update the booking flow." />
      </section>
    </>
  );
}

function Services({ services }) {
  const navigate = useNavigate();
  return (
    <section className="pageWrap">
      <div className="pageHeader">
        <span>Services</span>
        <h1>Book exactly the help your home needs.</h1>
        <p>Each service has beginner-friendly pricing and suggested duration for quick booking.</p>
      </div>
      {services.length === 0 ? (
        <EmptyState text="No services are available yet." />
      ) : (
        <div className="serviceGrid">
          {services.map((service) => <ServiceCard key={service.id} service={service} onBook={() => navigate('/book')} />)}
        </div>
      )}
    </section>
  );
}

function Booking() {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({
    service_id: '',
    booking_date: tomorrowDate(),
    booking_time: '10:00',
    duration: 2,
    address: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api('/services')
      .then((data) => {
        setServices(data);
        if (data[0]) setForm((current) => ({ ...current, service_id: current.service_id || data[0].id }));
      })
      .catch((err) => setError(err.message));
  }, []);

  const selectedService = services.find((service) => Number(service.id) === Number(form.service_id));
  const total = selectedService ? Number(selectedService.price_per_hour) * Number(form.duration) : 0;

  async function submitBooking(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const booking = await api('/bookings', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      setMessage(`Booking #${booking.id} created successfully. Status: ${booking.status}`);
      setForm((current) => ({ ...current, address: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="pageWrap splitPage">
      <div className="pageHeader compact">
        <span>Booking</span>
        <h1>Schedule a home service in under a minute.</h1>
        <p>Select the work, slot, duration and address. Admin can assign a worker after booking.</p>
      </div>
      <form className="bookingForm" onSubmit={submitBooking}>
        <label>
          Service
          <select value={form.service_id} onChange={(e) => setForm({ ...form, service_id: e.target.value })} required>
            {services.map((service) => (
              <option key={service.id} value={service.id}>{service.name}</option>
            ))}
          </select>
        </label>
        <div className="formRow">
          <label>
            Date
            <input type="date" min={tomorrowDate()} value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} required />
          </label>
          <label>
            Time
            <input type="time" value={form.booking_time} onChange={(e) => setForm({ ...form, booking_time: e.target.value })} required />
          </label>
        </div>
        <label>
          Duration: {form.duration} hour(s)
          <input type="range" min="1" max="6" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
        </label>
        <label>
          Full address
          <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="House no, street, landmark, city" minLength={10} required />
        </label>
        <div className="bookingSummary">
          <span>Total estimate</span>
          <strong>{formatMoney(total)}</strong>
        </div>
        <button className="primaryBtn full" type="submit" disabled={loading || !services.length}>
          {loading ? 'Creating...' : 'Confirm Booking'}
        </button>
        {message && <p className="formMessage">{message}</p>}
        {error && <p className="errorText">{error}</p>}
      </form>
    </section>
  );
}

function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: 'user@quickmaid.com', password: 'user123', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const path = mode === 'login' ? '/login' : '/register';
      const data = await api(path, { method: 'POST', body: JSON.stringify(form) });
      login(data);
      navigate(data.user.role === 'admin' ? '/admin' : data.user.role === 'worker' ? '/worker' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role) {
    const demos = {
      user: ['user@quickmaid.com', 'user123'],
      admin: ['admin@quickmaid.com', 'admin123'],
      worker: ['anita@quickmaid.com', 'worker123']
    };
    setMode('login');
    setForm({ ...form, email: demos[role][0], password: demos[role][1] });
  }

  function toggleMode() {
    setError('');
    if (mode === 'login') {
      setMode('register');
      setForm({ name: '', email: '', password: '', phone: '' });
    } else {
      setMode('login');
      setForm({ name: '', email: 'user@quickmaid.com', password: 'user123', phone: '' });
    }
  }

  return (
    <section className="authWrap">
      <form className="authCard" onSubmit={submit}>
        <div className="sectionTitle left">
          <span>{mode === 'login' ? 'Welcome back' : 'Create account'}</span>
          <h1>{mode === 'login' ? 'Login to QuickMaid' : 'Register as customer'}</h1>
        </div>
        {mode === 'register' && (
          <>
            <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} minLength={2} required /></label>
            <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          </>
        )}
        <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={mode === 'register' ? 6 : 1} required /></label>
        <button className="primaryBtn full" type="submit" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Register'}</button>
        {error && <p className="errorText">{error}</p>}
        <button type="button" className="linkButton" onClick={toggleMode}>
          {mode === 'login' ? 'New user? Register here' : 'Already registered? Login'}
        </button>
      </form>
      <aside className="demoPanel">
        <h3>Dummy credentials</h3>
        <button onClick={() => fillDemo('user')}><UserRound size={17} /> User: user@quickmaid.com / user123</button>
        <button onClick={() => fillDemo('admin')}><ShieldCheck size={17} /> Admin: admin@quickmaid.com / admin123</button>
        <button onClick={() => fillDemo('worker')}><BriefcaseBusiness size={17} /> Worker: anita@quickmaid.com / worker123</button>
      </aside>
    </section>
  );
}

function UserDashboard() {
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    setLoading(true);
    Promise.all([api('/bookings'), api('/reviews')])
      .then(([bookingData, reviewData]) => {
        setBookings(bookingData);
        setReviews(reviewData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function hasReviewed(bookingId) {
    return reviews.some((review) => review.booking_id === bookingId);
  }

  async function submitReview(payload) {
    setReviewLoading(true);
    setReviewError('');
    try {
      await api('/reviews', { method: 'POST', body: JSON.stringify(payload) });
      const reviewData = await api('/reviews');
      setReviews(reviewData);
      setSelectedBooking(null);
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewLoading(false);
    }
  }

  return (
    <DashboardShell title={`Hi, ${user.name}`} subtitle="Track your service bookings and payment status.">
      {loading && <EmptyState text="Loading bookings..." />}
      {error && <p className="errorText">{error}</p>}
      {!loading && !error && (
        <>
          <KpiGrid bookings={bookings} />
          {bookings.length ? (
            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Date</th>
                    <th>Worker</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>{booking.service_name}</td>
                      <td>{booking.booking_date} at {booking.booking_time}</td>
                      <td>{booking.worker_name || 'Waiting'}</td>
                      <td>{formatMoney(booking.total_amount)}</td>
                      <td><StatusPill status={booking.status} /></td>
                      <td>
                        {booking.status === 'Completed' ? (
                          hasReviewed(booking.id) ? (
                            <span className="smallLabel">Reviewed</span>
                          ) : (
                            <button className="smallBtn" type="button" onClick={() => setSelectedBooking(booking)}>
                              Leave review
                            </button>
                          )
                        ) : (
                          <span className="smallLabel">N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState text="No bookings yet." />
          )}
          {reviews.length > 0 && (
            <section className="panel">
              <h3>Your recent reviews</h3>
              <div className="reviewSummary">
                {reviews.map((review) => (
                  <article key={review.id} className="reviewCard">
                    <div>
                      <strong>{review.service_name}</strong>
                      <p>{new Date(review.created_at).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <span className="statusPill reviewed">{review.rating} stars</span>
                    </div>
                    {review.comment && <p>{review.comment}</p>}
                  </article>
                ))}
              </div>
            </section>
          )}
          {selectedBooking && (
            <ReviewForm
              booking={selectedBooking}
              onClose={() => setSelectedBooking(null)}
              onSubmit={submitReview}
              submitting={reviewLoading}
              error={reviewError}
            />
          )}
        </>
      )}
    </DashboardShell>
  );
}

function WorkerDashboard() {
  const [schedule, setSchedule] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [available, setAvailable] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [toggleLoading, setToggleLoading] = useState(false);

  async function loadWorkerData() {
    setError('');
    try {
      const [scheduleData, reviewData] = await Promise.all([
        api('/workers/schedule'),
        api('/reviews')
      ]);
      setSchedule(scheduleData.bookings);
      setAvailable(scheduleData.available);
      setReviews(reviewData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkerData();
  }, []);

  async function toggleAvailability(nextAvailable) {
    setToggleLoading(true);
    setError('');
    try {
      const data = await api('/workers/availability', {
        method: 'PUT',
        body: JSON.stringify({ available: nextAvailable })
      });
      setAvailable(data.available);
    } catch (err) {
      setError(err.message);
    } finally {
      setToggleLoading(false);
    }
  }

  async function completeJob(id) {
    if (!window.confirm('Mark this job as completed?')) return;
    await api(`/bookings/${id}/status`, { method: 'PUT', body: JSON.stringify({ status: 'Completed' }) });
    loadWorkerData();
  }

  return (
    <DashboardShell title="Worker Dashboard" subtitle="View assigned jobs, schedule, and feedback.">
      {loading && <EmptyState text="Loading schedule..." />}
      {error && <p className="errorText">{error}</p>}
      {!loading && !error && (
        <>
          <KpiGrid bookings={schedule} />
          <WorkerSchedule
            bookings={schedule}
            available={available}
            onToggleAvailability={toggleAvailability}
            toggleLoading={toggleLoading}
          />
          <section className="panel">
            <h3>Assigned jobs</h3>
            {schedule.length ? (
              <div className="tableWrap">
                <table>
                  <thead><tr><th>Job</th><th>Date</th><th>Location</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {schedule.map((job) => (
                      <tr key={job.id}>
                        <td>{job.service_name}</td>
                        <td>{job.booking_date} at {job.booking_time}</td>
                        <td>{job.address}</td>
                        <td><StatusPill status={job.status} /></td>
                        <td>
                          <button className="smallBtn" disabled={job.status === 'Completed'} onClick={() => completeJob(job.id)}>
                            Mark Completed
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState text="No assigned jobs yet." />
            )}
          </section>
          <section className="panel">
            <h3>Recent reviews</h3>
            {reviews.length ? (
              <div className="reviewSummary">
                {reviews.map((review) => (
                  <article key={review.id} className="reviewCard">
                    <div>
                      <strong>{review.service_name}</strong>
                      <p>{review.customer_name}</p>
                      <p>{new Date(review.created_at).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <span className="statusPill reviewed">{review.rating} stars</span>
                    </div>
                    {review.comment && <p>{review.comment}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <p className="formMessage">You have not received reviews yet.</p>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}

function AdminDashboard({ services, reloadServices }) {
  const [bookings, setBookings] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    type: 'cleaning',
    description: '',
    price_per_hour: 250,
    duration_suggestion: 2
  });

  async function loadAdmin() {
    setError('');
    try {
      const [bookingData, workerData, analyticsData] = await Promise.all([
        api('/bookings'),
        api('/workers'),
        api('/admin/analytics')
      ]);
      setBookings(bookingData);
      setWorkers(workerData);
      setAnalytics(analyticsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  async function openSuggestions(booking) {
    setSelectedBooking(booking);
    setSuggestions([]);
    try {
      const data = await api(`/bookings/${booking.id}/suggestions`);
      setSuggestions(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function assignWorker(workerId) {
    await api(`/bookings/${selectedBooking.id}/assign`, {
      method: 'PUT',
      body: JSON.stringify({ worker_id: workerId })
    });
    setSuggestions([]);
    setSelectedBooking(null);
    loadAdmin();
  }

  async function updateStatus(id, status) {
    await api(`/bookings/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    loadAdmin();
  }

  async function addService(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api('/services', { method: 'POST', body: JSON.stringify({ ...serviceForm, icon: 'Sparkles' }) });
      setServiceForm({ name: '', type: 'cleaning', description: '', price_per_hour: 250, duration_suggestion: 2 });
      reloadServices();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell title="Admin Dashboard" subtitle="Manage bookings, services, worker assignment and analytics.">
      {loading && <EmptyState text="Loading admin dashboard..." />}
      {error && <p className="errorText">{error}</p>}
      {!loading && analytics && (
        <>
          <div className="kpiGrid">
            <Kpi icon={CalendarCheck} label="Total bookings" value={analytics.stats.totalBookings} />
            <Kpi icon={WalletCards} label="Revenue" value={formatMoney(analytics.stats.revenue)} />
            <Kpi icon={Clock} label="Pending" value={analytics.stats.pendingBookings} />
            <Kpi icon={CheckCircle2} label="Completed" value={analytics.stats.completedBookings} />
          </div>
          <div className="chartGrid">
            <ChartCard title="Revenue by service">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={analytics.byService}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#1d9a8a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Booking status">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={analytics.byStatus} dataKey="count" nameKey="status" innerRadius={55} outerRadius={85}>
                    {analytics.byStatus.map((entry, index) => (
                      <Cell key={entry.status} fill={['#1d9a8a', '#f2a541', '#5661f2', '#e8505b'][index % 4]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      {!loading && (
        <div className="adminGrid">
          <section className="panel">
            <h3>All bookings</h3>
            {bookings.length ? (
              <div className="tableWrap">
                <table>
                  <thead><tr><th>Customer</th><th>Service</th><th>Worker</th><th>Status</th><th>Assign</th></tr></thead>
                  <tbody>
                    {bookings.map((booking) => (
                      <tr key={booking.id}>
                        <td>{booking.customer_name}</td>
                        <td>{booking.service_name}<br /><small>{booking.booking_date} {booking.booking_time}</small></td>
                        <td>{booking.worker_name || 'Not assigned'}</td>
                        <td>
                          <select value={booking.status} onChange={(e) => updateStatus(booking.id, e.target.value)}>
                            <option>Pending</option><option>Assigned</option><option>Completed</option><option>Cancelled</option>
                          </select>
                        </td>
                        <td><button className="smallBtn" onClick={() => openSuggestions(booking)}>Suggest</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState text="No bookings found." />}
          </section>

          <section className="panel">
            <h3>Manage services</h3>
            <form className="serviceForm" onSubmit={addService}>
              <input placeholder="Service name" value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} minLength={2} required />
              <input placeholder="Type" value={serviceForm.type} onChange={(e) => setServiceForm({ ...serviceForm, type: e.target.value })} required />
              <textarea placeholder="Description" value={serviceForm.description} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })} minLength={10} required />
              <div className="formRow">
                <input type="number" min="1" value={serviceForm.price_per_hour} onChange={(e) => setServiceForm({ ...serviceForm, price_per_hour: e.target.value })} />
                <input type="number" min="1" max="8" value={serviceForm.duration_suggestion} onChange={(e) => setServiceForm({ ...serviceForm, duration_suggestion: e.target.value })} />
              </div>
              <button className="primaryBtn full" disabled={saving}>{saving ? 'Adding...' : 'Add Service'}</button>
            </form>
            <div className="serviceList">
              {services.map((service) => (
                <span key={service.id}>{service.name} - {formatMoney(service.price_per_hour)}/hr</span>
              ))}
            </div>
          </section>
        </div>
      )}

      {selectedBooking && (
        <div className="modalBackdrop">
          <div className="modal">
            <button className="closeBtn" onClick={() => setSelectedBooking(null)}><X /></button>
            <h3>Smart Worker Assignment</h3>
            <p>Best matches for {selectedBooking.service_name} on {selectedBooking.booking_date} at {selectedBooking.booking_time}.</p>
            <div className="suggestionList">
              {suggestions.map((worker) => (
                <button key={worker.id} onClick={() => assignWorker(worker.id)}>
                  <span><strong>{worker.name}</strong><small>{worker.area} - {worker.skills}</small></span>
                  <span>{worker.score} pts<br /><small>{worker.reason}</small></span>
                </button>
              ))}
              {suggestions.length === 0 && <p>No worker is free for this slot.</p>}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

function KpiGrid({ bookings }) {
  const total = bookings.length;
  const pending = bookings.filter((b) => b.status === 'Pending').length;
  const completed = bookings.filter((b) => b.status === 'Completed').length;
  const amount = bookings.reduce((sum, b) => sum + Number(b.total_amount || 0), 0);
  return (
    <div className="kpiGrid">
      <Kpi icon={CalendarCheck} label="Bookings" value={total} />
      <Kpi icon={Clock} label="Pending" value={pending} />
      <Kpi icon={CheckCircle2} label="Completed" value={completed} />
      <Kpi icon={WalletCards} label="Value" value={formatMoney(amount)} />
    </div>
  );
}

function Kpi({ icon: Icon, label, value }) {
  return (
    <article className="kpiCard">
      <Icon size={22} />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function BookingTable({ bookings }) {
  return (
    <div className="tableWrap">
      <table>
        <thead><tr><th>Service</th><th>Date</th><th>Worker</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking.id}>
              <td>{booking.service_name}</td>
              <td>{booking.booking_date} at {booking.booking_time}</td>
              <td>{booking.worker_name || 'Waiting for assignment'}</td>
              <td>{formatMoney(booking.total_amount)}</td>
              <td><StatusPill status={booking.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Step({ icon: Icon, title, text }) {
  return (
    <article>
      <Icon />
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function ChartCard({ title, children }) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Footer() {
  const navigate = useNavigate();

  function go(to) {
    navigate(to);
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }

  return (
    <footer>
      <div>
        <strong>QuickMaid</strong>
        <p>On-demand maid and cleaning booking system for BCA final-year project.</p>
      </div>
      <div className="footerLinks">
        <button onClick={() => go('/services')}>Services</button>
        <button onClick={() => go('/book')}>Book</button>
        <button onClick={() => go('/login')}>Login</button>
      </div>
    </footer>
  );
}
