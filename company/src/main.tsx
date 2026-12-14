import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { hasPermission, PERMISSIONS } from '@essprout/permissions';
import type { UserRole } from '@essprout/types';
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
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8 shadow-sm"
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
          ESSPROUT Employer Portal
        </span>
        <h1 className="mt-1 font-serif text-2xl font-bold">Sign in (Owner & HR)</h1>
        <p className="mt-1 text-xs text-[#5C6460]">
          Single login with role-based access control.
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#151515]">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as EmployerRole)}
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] bg-white px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            >
              <option value="company_owner">Company Owner</option>
              <option value="employer_hr">Employer HR</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#151515]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`${role}@company.com`}
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#151515]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-[#079B55] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
          >
            Sign In
          </button>
        </div>
      </form>
    </div>
  );
}

function EmployerHome({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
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
    <div className="min-h-screen bg-[#F7F8F6] p-8 text-[#151515]">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Employer Portal • {user.role === 'company_owner' ? 'Company Owner' : 'Employer HR'}
            </span>
            <h1 className="mt-1 font-serif text-3xl font-bold">Company Owner & HR Workspace</h1>
          </div>
          <div className="flex items-center gap-3">
            {hasPermission(user.role, PERMISSIONS.CREATE_JOBS) && (
              <Link
                to="/dashboard/job-postings"
                className="rounded-lg bg-[#079B55] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
              >
                Post New Job
              </Link>
            )}
            <button
              onClick={onLogout}
              className="rounded-lg border border-[#E2E6E3] bg-white px-4 py-2.5 text-sm font-medium text-[#151515] hover:border-[#079B55]"
            >
              Logout
            </button>
          </div>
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
    </div>
  );
}

function ModulePage({ title, user }: { title: string; user: AuthUser }) {
  return (
    <div className="min-h-screen bg-[#F7F8F6] p-8 text-[#151515]">
      <div className="mx-auto max-w-4xl rounded-2xl border border-[#E2E6E3] bg-white p-8">
        <Link to="/" className="text-xs font-semibold text-[#079B55] hover:underline">
          ← Back to Workspace
        </Link>
        <h1 className="mt-3 font-serif text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-[#5C6460]">
          Signed in as <span className="font-semibold text-[#151515]">{user.email}</span> ({user.role}).
        </p>
      </div>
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
      <Routes>
        <Route path="/" element={<EmployerHome user={user} onLogout={() => setUser(null)} />} />
        <Route path="/dashboard/company-profile" element={<ModulePage title="Company Profile" user={user} />} />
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
        <Route path="/dashboard/job-postings" element={<ModulePage title="Job Postings" user={user} />} />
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
        <Route path="/dashboard/applications" element={<ModulePage title="Candidate Applications" user={user} />} />
        <Route path="/dashboard/interviews" element={<ModulePage title="Interview Scheduling" user={user} />} />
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
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
