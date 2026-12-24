import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { PERMISSIONS, isAdminRole, type Permission } from '@essprout/permissions';
import type { AuthUser } from '@essprout/types';
import {
  API_URL,
  adminApi,
  clearSession,
  getSession,
  setSession,
} from './lib/api';
import { DashboardView } from './components/DashboardView';
import { UsersView } from './components/UsersView';
import { EmployersView } from './components/EmployersView';
import { JobsView } from './components/JobsView';
import { CandidateLeadsView } from './components/CandidateLeadsView';
import { CandidatesManagementView } from './components/CandidatesManagementView';
import { BannersView } from './components/BannersView';
import { TransactionsView } from './components/TransactionsView';
import { RecruitmentCrmView } from './components/RecruitmentCrmView';
import {
  AuditLogsView,
  FinanceView,
  HrmsView,
  NotificationsView,
  ReportsView,
  SettingsView,
} from './components/AdminModulesViews';
import './index.css';

interface SidebarItem {
  id: string;
  name: string;
  path: string;
  permission?: Permission;
}

const SIDEBAR_MODULES: SidebarItem[] = [
  { id: 'dashboard', name: 'Dashboard', path: '/', permission: PERMISSIONS.MANAGE_PLATFORM },
  { id: 'companies', name: 'Employer Management', path: '/company-onboarding', permission: PERMISSIONS.APPROVE_COMPANIES },
  { id: 'jobs', name: 'Job Management', path: '/job-management', permission: PERMISSIONS.APPROVE_JOBS },
  { id: 'hot-jobs', name: 'Hot Jobs', path: '/hot-jobs', permission: PERMISSIONS.APPROVE_JOBS },
  { id: 'leads', name: 'Candidate Leads', path: '/leads', permission: PERMISSIONS.MANAGE_PLATFORM },
  { id: 'candidates', name: 'Candidates Management', path: '/candidates', permission: PERMISSIONS.MANAGE_PLATFORM },
  { id: 'banners', name: 'Banners', path: '/banners', permission: PERMISSIONS.MANAGE_PLATFORM },
  { id: 'finance', name: 'Finance & Plans', path: '/finance', permission: PERMISSIONS.MANAGE_PAYMENTS },
  { id: 'transactions', name: 'Transactions', path: '/transactions', permission: PERMISSIONS.MANAGE_PAYMENTS },
  { id: 'notifications', name: 'Notifications', path: '/notifications', permission: PERMISSIONS.MANAGE_PLATFORM },
  { id: 'reports', name: 'Reports & Analytics', path: '/reports', permission: PERMISSIONS.VIEW_AUDIT_LOGS },
  { id: 'audit', name: 'Audit Logs', path: '/audit-logs', permission: PERMISSIONS.VIEW_AUDIT_LOGS },
  { id: 'settings', name: 'Settings & Master Data', path: '/settings', permission: PERMISSIONS.MANAGE_PLATFORM },
];

function hasPerm(user: AuthUser, perm?: Permission): boolean {
  if (!perm) return true;
  return user.permissions?.includes(perm) ?? false;
}

function AdminLogin({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'login') {
        const { data } = await adminApi.post('/auth/login', { email, password });
        if (!data?.success || !data?.data?.accessToken || !data?.data?.user) {
          setError(data?.message || 'Invalid credentials');
          return;
        }
        const user: AuthUser = data.data.user;
        if (!isAdminRole(user.role)) {
          setError('Access denied. This portal is restricted to Admin and Super Admin accounts.');
          return;
        }
        setSession(data.data);
        onLogin(user);
      } else if (mode === 'forgot') {
        const { data } = await adminApi.post('/auth/forgot-password', { email });
        setInfo(data?.message || 'Recovery OTP sent.');
        setMode('reset');
      } else {
        const { data } = await adminApi.post('/auth/reset-password', {
          email,
          otp,
          newPassword,
        });
        setInfo(data?.message || 'Password reset. Please sign in.');
        setMode('login');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to reach backend API at ' + API_URL;
      setError(msg);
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A6101E] text-sm font-bold text-white">
            E
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A6101E]">
              ESSPROUT Super Admin
            </p>
            <h1 className="font-serif text-xl font-bold">
              {mode === 'login'
                ? 'Admin Sign In'
                : mode === 'forgot'
                ? 'Recover Admin Password'
                : 'Reset Admin Password'}
            </h1>
          </div>
        </div>
        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] px-3.5 py-2.5 text-xs text-[#7A0C16]">
            {info}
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
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#A6101E] focus:outline-none"
            />
          </div>
          {mode === 'login' && (
            <div>
              <label className="block text-xs font-semibold">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#A6101E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}
          {mode === 'reset' && (
            <>
              <div>
                <label className="block text-xs font-semibold">6-Digit OTP</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#A6101E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">New Password</label>
                <div className="relative mt-1">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#A6101E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#A6101E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#7A0C16] disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'forgot'
              ? 'Send Recovery OTP'
              : 'Reset Password'}
          </button>
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'forgot' : 'login');
                setError('');
              }}
              className="text-xs font-semibold text-[#A6101E] hover:underline"
            >
              {mode === 'login' ? 'Forgot password?' : 'Back to Admin Sign In'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function AdminLayout({
  user,
  onLogout,
  children,
}: {
  user: AuthUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const visibleItems = SIDEBAR_MODULES.filter((item) => hasPerm(user, item.permission));

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto bg-[#A6101E] p-5 text-[#F6E8DA] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex">
        <div>
          <Link to="/" className="flex items-center gap-2.5 px-2 text-lg font-bold text-[#F6E8DA]">
            <img
              src="/essprout-logo.jpg"
              alt="Essprout Admin Logo"
              className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5"
            />
            Essprout Admin
          </Link>
          <nav className="mt-7 space-y-1">
            {visibleItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-[#EED8C3] text-[#7A0C16]'
                      : 'text-[#F6E8DA]/90 hover:bg-[#EED8C3]/15 hover:text-[#F6E8DA]'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-[#EED8C3]/25 pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EED8C3]/25 text-xs font-bold text-[#F6E8DA]">
              {user.role === 'super_admin' ? 'SA' : 'AD'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F6E8DA]">{user.fullName}</p>
              <p className="truncate text-[11px] text-[#F6E8DA]/70">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 w-full rounded-lg border border-[#EED8C3]/30 px-3 py-2 text-left text-xs font-medium text-[#F6E8DA]/90 hover:bg-[#EED8C3]/15 hover:text-[#F6E8DA]"
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6 md:p-8">{children}</main>
    </div>
  );
}

function PermissionGuard({
  user,
  permission,
  children,
}: {
  user: AuthUser;
  permission?: Permission;
  children: React.ReactNode;
}) {
  if (!hasPerm(user, permission)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function SuperAdminApp() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const session = getSession();
    return session?.accessToken && session.user && isAdminRole(session.user.role)
      ? session.user
      : null;
  });

  useEffect(() => {
    const session = getSession();
    if (!session?.accessToken) return;
    adminApi
      .get('/auth/me')
      .then((res) => {
        const me = res.data?.data as AuthUser | undefined;
        if (me && isAdminRole(me.role)) {
          setUser(me);
        } else {
          clearSession();
          setUser(null);
        }
      })
      .catch(() => {
        clearSession();
        setUser(null);
      });
  }, []);

  const handleLogout = async () => {
    try {
      await adminApi.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    setUser(null);
  };

  if (!user) {
    return <AdminLogin onLogin={setUser} />;
  }

  return (
    <BrowserRouter>
      <AdminLayout user={user} onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<DashboardView />} />
          <Route
            path="/users"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <UsersView />
              </PermissionGuard>
            }
          />
          <Route
            path="/company-onboarding"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.APPROVE_COMPANIES}>
                <EmployersView />
              </PermissionGuard>
            }
          />
          <Route
            path="/job-management"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.APPROVE_JOBS}>
                <JobsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/hot-jobs"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.APPROVE_JOBS}>
                <JobsView hotOnly />
              </PermissionGuard>
            }
          />
          <Route
            path="/leads"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <CandidateLeadsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/recruitment"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE}>
                <RecruitmentCrmView />
              </PermissionGuard>
            }
          />
          <Route
            path="/hrms"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_HRMS}>
                <HrmsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/finance"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PAYMENTS}>
                <FinanceView />
              </PermissionGuard>
            }
          />
          <Route
            path="/transactions"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PAYMENTS}>
                <TransactionsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/notifications"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <NotificationsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/reports"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.VIEW_AUDIT_LOGS}>
                <ReportsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.VIEW_AUDIT_LOGS}>
                <AuditLogsView />
              </PermissionGuard>
            }
          />
          <Route
            path="/candidates"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <CandidatesManagementView />
              </PermissionGuard>
            }
          />
          <Route
            path="/banners"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <BannersView />
              </PermissionGuard>
            }
          />
          <Route
            path="/settings"
            element={
              <PermissionGuard user={user} permission={PERMISSIONS.MANAGE_PLATFORM}>
                <SettingsView />
              </PermissionGuard>
            }
          />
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
