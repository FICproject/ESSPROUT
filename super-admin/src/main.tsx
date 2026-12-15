import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import './index.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

interface ModuleConfig {
  id: string;
  name: string;
  path: string;
  desc: string;
  columns: string[];
  actions: string[];
}

const SIDEBAR_MODULES: ModuleConfig[] = [
  { id: 'dashboard', name: 'Dashboard', path: '/', desc: 'Real-time platform metrics, company approvals, plans, and revenue analytics.', columns: [], actions: [] },
  { id: 'companies', name: 'Company Onboarding', path: '/company-onboarding', desc: 'Add new companies, review registration requests, documents, verification, and approve/reject.', columns: ['Company', 'Owner', 'Status', 'Subscription', 'Created'], actions: ['Approve', 'Reject', 'Toggle Active'] },
  { id: 'plans', name: 'Plans & Pricing', path: '/plans-pricing', desc: 'Create, edit, delete, and activate/deactivate Monthly, 3-Month, 6-Month, and Yearly plans.', columns: ['Plan Name', 'Duration', 'Price (INR)', 'Free Trial', 'Status'], actions: ['Edit', 'Toggle Active', 'Delete'] },
  { id: 'people', name: 'People Management', path: '/people-management', desc: 'Manage Candidates, Company Owners, and HRs with verification and account enable/disable.', columns: ['Name', 'Email', 'Role', 'Verified', 'Status'], actions: ['Verify', 'Block/Unblock'] },
  { id: 'jobs', name: 'Job Management', path: '/job-management', desc: 'Review all, pending, approved, rejected, active, and expired jobs across categories and locations.', columns: ['Job Title', 'Company', 'Category', 'Location', 'Status'], actions: ['Approve', 'Reject'] },
  { id: 'hot-jobs', name: 'Hot Jobs Management', path: '/hot-jobs', desc: 'Manage hot job approvals, payment verification, priority listing, and expiry.', columns: ['Job Title', 'Company', 'Payment', 'Expiry', 'Status'], actions: ['Approve', 'Reject', 'Verify Payment'] },
  { id: 'payments', name: 'Amount Handling', path: '/amount-handling', desc: 'Track company, candidate, hot job, and subscription payments, invoices, and refunds.', columns: ['Transaction ID', 'User/Company', 'Type', 'Amount (INR)', 'Status'], actions: ['Invoice', 'Refund'] },
  { id: 'subscriptions', name: 'Subscription Management', path: '/subscriptions', desc: 'Manage active, expired, trial, and cancelled subscriptions, renewals, and upgrades.', columns: ['Subscriber', 'Plan', 'Status', 'Renewal Date', 'Payment'], actions: ['Upgrade/Downgrade', 'Cancel'] },
  { id: 'reports', name: 'Reports & Analytics', path: '/reports', desc: 'Generate company, candidate, job, hot job, revenue, and HR activity reports (PDF/Excel).', columns: ['Report Type', 'Period', 'Records', 'Generated At'], actions: ['Export PDF', 'Export Excel'] },
  { id: 'audit', name: 'Audit Logs', path: '/audit-logs', desc: 'Track admin/user logins, approvals, payment/plan changes, IP addresses, and timestamps.', columns: ['Action', 'Performed By', 'Target', 'IP Address', 'Date & Time'], actions: [] },
  { id: 'support', name: 'Support Management', path: '/support', desc: 'Handle user/company queries, candidate complaints, and open/closed support tickets.', columns: ['Ticket ID', 'User', 'Subject', 'Priority', 'Status'], actions: ['Reply', 'Close'] },
  { id: 'notifications', name: 'Notifications', path: '/notifications', desc: 'Send notifications and alerts to candidates, companies, HRs, and view history.', columns: ['Title', 'Audience', 'Channel', 'Sent At', 'Status'], actions: ['Resend'] },
  { id: 'cms', name: 'CMS Management', path: '/cms', desc: 'Manage landing page content, banners, FAQs, About Us, Contact, Terms, and Privacy Policy.', columns: ['Section', 'Title', 'Last Updated', 'Status'], actions: ['Edit', 'Publish'] },
  { id: 'settings', name: 'Settings', path: '/settings', desc: 'Admin profile, password, roles & permissions, email/SMS, payment gateway, categories & locations.', columns: ['Setting Key', 'Category', 'Value', 'Updated'], actions: ['Edit'] },
];

function AdminLogin({ onLogin }: { onLogin: (token: string) => void }) {
  const [email, setEmail] = useState('superadmin@essprout.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      const token = data?.data?.accessToken || data?.accessToken || data?.token;
      if (!res.ok || !token) {
        setError(data?.message || 'Invalid credentials');
        return;
      }
      localStorage.setItem('essprout_admin_token', token);
      onLogin(token);
    } catch {
      setError('Unable to reach backend API at ' + API_URL);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] p-6 text-[#151515]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-[#E2E6E3] bg-white p-8 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#079B55] text-sm font-bold text-white">
            E
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Super Admin
            </p>
            <h1 className="font-serif text-xl font-bold">Admin Sign In</h1>
          </div>
        </div>
        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#079B55] px-4 py-3 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </form>
    </div>
  );
}

function AdminLayout({ onLogout, children }: { onLogout: () => void; children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#0F262A] p-5 text-white md:flex">
        <div>
          <Link to="/" className="flex items-center gap-2.5 px-2 text-lg font-bold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-xs font-bold text-white">
              E
            </span>
            Essprout Admin
          </Link>
          <nav className="mt-7 space-y-1">
            {SIDEBAR_MODULES.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-[#079B55] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#079B55]/25 text-xs font-bold text-[#4ADE80]">
              SA
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">Super Admin</p>
              <p className="truncate text-[11px] text-white/60">Platform Control</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 w-full rounded-lg border border-white/15 px-3 py-2 text-left text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-8">{children}</main>
    </div>
  );
}

function DashboardOverview() {
  const [stats, setStats] = useState<Record<string, string | number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('essprout_admin_token') || '';
    fetch(`${API_URL}/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.data) setStats(data.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const metrics = [
    { key: 'totalCompanies', label: 'Total Companies' },
    { key: 'activeCompanies', label: 'Active Companies' },
    { key: 'totalCandidates', label: 'Total Candidates' },
    { key: 'totalHRs', label: 'Total HRs' },
    { key: 'totalJobs', label: 'Total Jobs' },
    { key: 'activeJobs', label: 'Active Jobs' },
    { key: 'totalHotJobs', label: 'Total Hot Jobs' },
    { key: 'totalRevenue', label: 'Total Revenue' },
    { key: 'monthlyRevenue', label: 'Monthly Revenue' },
    { key: 'pendingApprovals', label: 'Pending Approvals' },
  ];

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold">Super Admin Overview</h1>
      <p className="mt-1 text-sm text-[#5C6460]">
        Real-time platform metrics, company approvals, plans, and revenue analytics.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <div key={m.key} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{m.label}</p>
            <p className="mt-2 text-2xl font-bold text-[#151515]">
              {loading ? '...' : stats[m.key] ?? '—'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CrudModuleView({ module }: { module: ModuleConfig }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [page, setPage] = useState(1);

  const loadData = () => {
    setLoading(true);
    setError('');
    const token = localStorage.getItem('essprout_admin_token') || '';
    fetch(`${API_URL}/admin/${module.id}?q=${encodeURIComponent(search)}&status=${statusFilter}&page=${page}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('API not connected'))))
      .then((res) => setRows(Array.isArray(res?.data) ? res.data : []))
      .catch(() => {
        setRows([]);
        setError(`Connect ${API_URL}/admin/${module.id} to load live ${module.name} records.`);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [module.id, statusFilter, page]);

  const handleAction = (action: string, rowId: string) => {
    if (!window.confirm(`Confirm "${action}" for record ${rowId}?`)) return;
    setFeedback(`Action "${action}" triggered for ${rowId}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#151515]">{module.name}</h1>
          <p className="mt-1 text-sm text-[#5C6460]">{module.desc}</p>
        </div>
        <button
          onClick={() => setFeedback(`Create new ${module.name} modal ready.`)}
          className="rounded-xl bg-[#079B55] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
        >
          + Add New
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
          {feedback}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${module.name.toLowerCase()}...`}
            className="flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm focus:border-[#079B55] focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm focus:border-[#079B55] focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active / Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected / Inactive</option>
          </select>
          <button
            onClick={loadData}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#079B55]"
          >
            Search
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs font-semibold uppercase text-[#5C6460]">
                {module.columns.map((col) => (
                  <th key={col} className="px-3 py-3">{col}</th>
                ))}
                {module.actions.length > 0 && <th className="px-3 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={module.columns.length + 1} className="px-3 py-8 text-center text-[#5C6460]">
                    Loading {module.name}...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={module.columns.length + 1} className="px-3 py-8 text-center text-[#5C6460]">
                    No records found.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row._id || idx} className="border-b border-[#E2E6E3] last:border-0">
                    {module.columns.map((col) => (
                      <td key={col} className="px-3 py-3">
                        {row[col.toLowerCase().replace(/[^a-z]/g, '')] ?? '—'}
                      </td>
                    ))}
                    {module.actions.length > 0 && (
                      <td className="px-3 py-3 space-x-2">
                        {module.actions.map((act) => (
                          <button
                            key={act}
                            onClick={() => handleAction(act, row._id || String(idx))}
                            className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 text-xs font-medium hover:border-[#079B55] hover:text-[#079B55]"
                          >
                            {act}
                          </button>
                        ))}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[#5C6460]">
          <span>Page {page}</span>
          <div className="space-x-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E2E6E3] px-3 py-1 disabled:opacity-50"
            >
              Prev
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E2E6E3] px-3 py-1"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SuperAdminApp() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('essprout_admin_token'));

  const handleLogout = () => {
    localStorage.removeItem('essprout_admin_token');
    setToken(null);
  };

  if (!token) {
    return <AdminLogin onLogin={setToken} />;
  }

  return (
    <BrowserRouter>
      <AdminLayout onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<DashboardOverview />} />
          {SIDEBAR_MODULES.filter((m) => m.path !== '/').map((m) => (
            <Route key={m.id} path={m.path} element={<CrudModuleView module={m} />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AdminLayout>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SuperAdminApp />
  </React.StrictMode>
);
