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

type EmployerRole = Extract<UserRole, 'company_owner' | 'employer_hr'>;

interface AuthUser {
  email: string;
  role: EmployerRole;
}

function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<EmployerRole>('company_owner');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin({
      email: email.trim() || `${role}@company.com`,
      role,
    });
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
            <h1 className="font-serif text-xl font-bold text-[#151515]">Sign in (Owner & HR)</h1>
          </div>
        </div>

        <p className="mt-2 text-xs text-[#5C6460]">
          Single login with role-based access control.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#151515]">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as EmployerRole)}
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
            >
              <option value="company_owner">Company Owner</option>
              <option value="employer_hr">Employer HR</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#151515]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`${role}@company.com`}
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#151515]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#079B55] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
          >
            Sign In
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
      <aside className="hidden w-64 flex-col border-r border-[#E2E6E3] bg-white p-5 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-sm font-bold text-white">
            E
          </span>
          <span className="font-serif text-lg font-bold">ESSPROUT</span>
        </div>

        <nav className="mt-8 flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[#E6F5ED] text-[#079B55]'
                    : 'text-[#5C6460] hover:bg-[#F7F8F6] hover:text-[#151515]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <button
          onClick={onLogout}
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#E2E6E3] px-3 py-2.5 text-sm font-medium text-[#5C6460] hover:border-[#079B55] hover:text-[#151515]"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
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

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);

  if (!user) {
    return <LoginPage onLogin={setUser} />;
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
