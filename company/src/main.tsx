import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { hasPermission, PERMISSIONS } from '@essprout/permissions';
import type { UserRole } from '@essprout/types';
import {
  Building2,
  Users,
  Briefcase,
  CheckCircle2,
  FileText,
  Calendar,
  CreditCard,
  LogOut,
  Plus,
} from 'lucide-react';
import './index.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

type EmployerRole = Extract<UserRole, 'company_owner' | 'employer_hr'>;

interface AuthUser {
  email: string;
  role: EmployerRole;
  token?: string;
  companyApproved?: boolean;
}

function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { fullName, email, phone, password, role: 'company_owner', companyName };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || 'Authentication failed');
        return;
      }
      const token = data?.data?.accessToken || data?.accessToken;
      const role: EmployerRole =
        data?.data?.user?.role === 'employer_hr' ? 'employer_hr' : 'company_owner';
      let companyApproved = false;
      if (token && mode === 'login') {
        try {
          const compRes = await fetch(`${API_URL}/companies/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (compRes.ok) {
            const compData = await compRes.json();
            const status = compData?.data?.verificationStatus || compData?.data?.status;
            companyApproved = status === 'approved' || status === 'verified';
          }
        } catch {
          companyApproved = false;
        }
      }
      onLogin({
        email: data?.data?.user?.email || email,
        role,
        token,
        companyApproved,
      });
    } catch {
      setError('Unable to reach backend API at ' + API_URL);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] p-6 text-[#151515]">
      <div className="w-full max-w-md rounded-3xl border border-[#E2E6E3] bg-white p-8 shadow-[0_20px_60px_rgba(21,21,21,0.08)]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#079B55] text-sm font-bold text-white">
            E
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Company Portal
            </p>
            <h1 className="font-serif text-xl font-bold text-[#151515]">
              {mode === 'login' ? 'Sign in (Owner & HR)' : 'Register Company'}
            </h1>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#F7F8F6] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'login' ? 'bg-white text-[#079B55] shadow-sm' : 'text-[#5C6460]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'register' ? 'bg-white text-[#079B55] shadow-sm' : 'text-[#5C6460]'
            }`}
          >
            Register Company
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Technologies Pvt. Ltd."
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Owner Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vikramaditya Rao"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Phone</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#151515]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@company.com"
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#151515]">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#079B55] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C] disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register Company'}
          </button>
        </form>
      </div>
    </div>
  );
}

function DashboardLayout({
  user,
  onLogout,
  children,
}: {
  user: AuthUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const location = useLocation();

  const navItems = [
    { name: 'Overview', href: '/', icon: Building2, allowed: true },
    { name: 'Company Profile', href: '/dashboard/company-profile', icon: Building2, allowed: true },
    {
      name: 'HR Management',
      href: '/dashboard/hr-management',
      icon: Users,
      allowed: hasPermission(user.role, PERMISSIONS.MANAGE_HR_ACCOUNTS),
    },
    {
      name: 'Job Postings',
      href: '/dashboard/job-postings',
      icon: Briefcase,
      allowed: hasPermission(user.role, PERMISSIONS.CREATE_JOBS),
    },
    {
      name: 'Job Approvals',
      href: '/dashboard/job-approvals',
      icon: CheckCircle2,
      allowed: hasPermission(user.role, PERMISSIONS.APPROVE_JOBS),
    },
    { name: 'Applications', href: '/dashboard/applications', icon: FileText, allowed: true },
    { name: 'Interviews', href: '/dashboard/interviews', icon: Calendar, allowed: true },
    {
      name: 'Subscriptions',
      href: '/dashboard/subscriptions',
      icon: CreditCard,
      allowed: user.role === 'company_owner',
    },
  ].filter((item) => item.allowed);

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#0F262A] p-5 text-white md:flex">
        <div>
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-sm font-bold text-white">
              E
            </span>
            <span className="font-serif text-lg font-bold text-white">Essprout</span>
          </div>

          <div className="mt-5 rounded-xl bg-white/95 p-3 text-[#151515]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C6460]">
              Company Scope
            </p>
            <p className="mt-0.5 truncate text-xs font-bold text-[#151515]">
              {user.email.split('@')[1] || 'Company Workspace'}
            </p>
          </div>

          <nav className="mt-6 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#079B55] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#079B55]/25 text-xs font-bold text-[#4ADE80]">
              {user.role === 'company_owner' ? 'CO' : 'HR'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {user.role === 'company_owner' ? 'Company Owner' : 'Employer HR'}
              </p>
              <p className="truncate text-[11px] text-white/60">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 flex w-full items-center gap-2.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[#E2E6E3] bg-white px-6 py-4">
          <div>
            <span className="rounded-full bg-[#E6F5ED] px-2.5 py-1 text-[11px] font-semibold text-[#079B55]">
              {user.role === 'company_owner' ? 'Company Owner' : 'Employer HR'}
            </span>
            <span className="ml-3 text-xs text-[#5C6460]">{user.email}</span>
          </div>
          <div className="flex items-center gap-3">
            {hasPermission(user.role, PERMISSIONS.CREATE_JOBS) && (
              <Link
                to="/dashboard/job-postings"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#079B55] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Post New Job
              </Link>
            )}
            <button
              onClick={onLogout}
              className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs font-medium text-[#151515] md:hidden"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function EmployerHome({ user }: { user: AuthUser }) {
  const stats = [
    { label: 'Active Jobs', value: '—' },
    { label: 'Pending Approvals', value: '—' },
    { label: 'Applications', value: '—' },
    { label: 'Interviews', value: '—' },
  ];

  const modules = [
    { name: 'Company Profile', href: '/dashboard/company-profile', allowed: true },
    {
      name: 'HR Management',
      href: '/dashboard/hr-management',
      allowed: hasPermission(user.role, PERMISSIONS.MANAGE_HR_ACCOUNTS),
    },
    {
      name: 'Job Postings',
      href: '/dashboard/job-postings',
      allowed: hasPermission(user.role, PERMISSIONS.CREATE_JOBS),
    },
    {
      name: 'Job Approvals (Owner)',
      href: '/dashboard/job-approvals',
      allowed: hasPermission(user.role, PERMISSIONS.APPROVE_JOBS),
    },
    { name: 'Candidate Applications', href: '/dashboard/applications', allowed: true },
    { name: 'Interview Scheduling', href: '/dashboard/interviews', allowed: true },
    {
      name: 'Subscriptions & Invoices',
      href: '/dashboard/subscriptions',
      allowed: user.role === 'company_owner',
    },
  ].filter((m) => m.allowed);

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-2xl font-bold text-[#151515]">
        Company Owner & HR Workspace
      </h1>
      <p className="mt-1 text-sm text-[#5C6460]">
        Manage your company hiring, approvals, and candidate pipeline.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{s.label}</p>
            <p className="mt-2 font-serif text-2xl font-bold text-[#151515]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <Link
            key={m.name}
            to={m.href}
            className="rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#079B55]"
          >
            <h2 className="text-base font-semibold text-[#151515]">{m.name}</h2>
            <p className="mt-1 text-xs text-[#5C6460]">Manage {m.name.toLowerCase()} workflows.</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ModulePage({ title, user }: { title: string; user: AuthUser }) {
  return (
    <div className="mx-auto max-w-4xl rounded-2xl border border-[#E2E6E3] bg-white p-8">
      <Link to="/" className="text-xs font-semibold text-[#079B55] hover:underline">
        ← Back to Overview
      </Link>
      <h1 className="mt-3 font-serif text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-[#5C6460]">
        Signed in as <span className="font-semibold text-[#151515]">{user.email}</span> ({user.role}).
      </p>
    </div>
  );
}

function PendingApprovalScreen({
  user,
  onRefresh,
  onLogout,
}: {
  user: AuthUser;
  onRefresh: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] p-6 text-[#151515]">
      <div className="w-full max-w-lg rounded-3xl border border-[#E2E6E3] bg-white p-8 text-center shadow-sm">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          Pending Admin Approval
        </span>
        <h1 className="mt-4 font-serif text-2xl font-bold">
          Waiting for Super Admin Verification
        </h1>
        <p className="mt-2 text-sm text-[#5C6460]">
          Your company account (<span className="font-semibold text-[#151515]">{user.email}</span>) has been registered. Once the Super Admin approves your company, you can access the full portal.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={onRefresh}
            className="rounded-xl bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
          >
            Refresh Status
          </button>
          <button
            onClick={onLogout}
            className="rounded-xl border border-[#E2E6E3] px-5 py-2.5 text-sm font-medium text-[#5C6460] hover:border-[#079B55] hover:text-[#151515]"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);

  const checkApproval = async () => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_URL}/companies/me`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const status = data?.data?.verificationStatus || data?.data?.status;
        if (status === 'approved' || status === 'verified') {
          setUser({ ...user, companyApproved: true });
        }
      }
    } catch {
      // ignore
    }
  };

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  if (!user.companyApproved) {
    return (
      <PendingApprovalScreen
        user={user}
        onRefresh={checkApproval}
        onLogout={() => setUser(null)}
      />
    );
  }

  return (
    <BrowserRouter>
      <DashboardLayout user={user} onLogout={() => setUser(null)}>
        <Routes>
          <Route path="/" element={<EmployerHome user={user} />} />
          <Route
            path="/dashboard/company-profile"
            element={<ModulePage title="Company Profile" user={user} />}
          />
          <Route
            path="/dashboard/hr-management"
            element={
              hasPermission(user.role, PERMISSIONS.MANAGE_HR_ACCOUNTS) ? (
                <ModulePage title="HR Management" user={user} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="/dashboard/job-postings"
            element={<ModulePage title="Job Postings" user={user} />}
          />
          <Route
            path="/dashboard/job-approvals"
            element={
              hasPermission(user.role, PERMISSIONS.APPROVE_JOBS) ? (
                <ModulePage title="Job Approvals (Owner)" user={user} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="/dashboard/applications"
            element={<ModulePage title="Candidate Applications" user={user} />}
          />
          <Route
            path="/dashboard/interviews"
            element={<ModulePage title="Interview Scheduling" user={user} />}
          />
          <Route
            path="/dashboard/subscriptions"
            element={
              user.role === 'company_owner' ? (
                <ModulePage title="Subscriptions & Invoices" user={user} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
