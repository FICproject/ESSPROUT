import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { EmployerSubscriptionsView } from './components/EmployerSubscriptionsView';
import { EmployerLeadExtractionView } from './components/EmployerLeadExtractionView';
import { EmployerSupportView } from './components/EmployerSupportView';
import { EmployerFullRegistrationForm } from './components/EmployerFullRegistrationForm';
import {
  PERMISSIONS,
  getDashboardRouteForRole,
  isEmployerRole,
  isInternalHrManager,
  isInternalHrRole,
  type Permission,
} from '@essprout/permissions';
import type { AuthUser, UserRole } from '@essprout/types';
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
  ClipboardList,
  UserCheck,
  ShieldCheck,
  Layers,
  Eye,
  EyeOff,
  Menu,
  X,
} from 'lucide-react';
import {
  API_URL,
  clearSession,
  employerApi,
  getSession,
  setSession,
} from './lib/api';
import {
  CompanyProfileView,
  EmployerDashboardView,
  HrManagementView,
} from './components/EmployerDashboardViews';
import {
  ApplicationsView,
  InterviewsOutcomesView,
  JobPostingsView,
  ManagedRequestsView,
} from './components/EmployerHiringViews';
import {
  HrManagerDashboardView,
  HrManagerRecruitmentView,
  HrManagerReportsView,
  HrManagerTeamTasksView,
} from './components/HrManagerViews';
import {
  AttendanceAndLeavesView,
  CounsellingAndScreeningView,
  HrStaffDashboardView,
  SourcingAndFollowupsView,
} from './components/HrStaffViews';
import { HrmsAdminView } from './components/HrmsAdminViews';
import './index.css';

interface PortalSessionUser extends AuthUser {
  companyApproved?: boolean;
  companyName?: string;
  verificationStatus?: string;
  rejectionReason?: string;
}

function userHasPermission(user: AuthUser, permission: Permission): boolean {
  return user.permissions?.includes(permission) ?? false;
}

function isAllowedInCompanyPortal(role: UserRole): boolean {
  return isEmployerRole(role) || isInternalHrRole(role);
}

function formatRoleLabel(role: UserRole): string {
  const labels: Partial<Record<UserRole, string>> = {
    company_owner: 'Company Owner',
    employer_hr: 'Employer HR',
    hr_head: 'HR Head (Internal)',
    recruitment_manager: 'Recruitment Manager (Internal)',
    hr_operations_manager: 'HR Operations Manager (Internal)',
    team_leader: 'Team Leader (Internal)',
    hr_coordinator: 'HR Coordinator (Internal)',
    recruiter: 'Recruiter (Internal)',
    counsellor: 'Counsellor (Internal)',
    screening_executive: 'Screening Executive (Internal)',
    interview_coordinator: 'Interview Coordinator (Internal)',
    placement_executive: 'Placement Executive (Internal)',
  };
  return labels[role] ?? role.replace(/_/g, ' ');
}

function LoginPage({ onLogin }: { onLogin: (user: PortalSessionUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'forgot' | 'reset'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('plan') ? 'register' : 'login';
  });
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyLogo, setCompanyLogo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const hydrateEmployerApproval = async (baseUser: AuthUser): Promise<PortalSessionUser> => {
    if (!isEmployerRole(baseUser.role)) {
      return baseUser;
    }
    try {
      const { data } = await employerApi.get('/companies/me');
      const status = data?.data?.verificationStatus || data?.data?.status;
      return {
        ...baseUser,
        companyApproved: status === 'approved' || status === 'verified',
        companyName: data?.data?.name,
        verificationStatus: status,
        rejectionReason: data?.data?.rejectionReason,
      };
    } catch {
      return { ...baseUser, companyApproved: false };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'login') {
        const { data } = await employerApi.post('/auth/login', { email, password });
        if (!data?.success || !data?.data?.accessToken || !data?.data?.user) {
          setError(data?.message || 'Authentication failed');
          return;
        }
        const loggedUser: AuthUser = data.data.user;
        if (!isAllowedInCompanyPortal(loggedUser.role)) {
          setError('Invalid email or password.');
          return;
        }
        setSession(data.data);
        const enriched = await hydrateEmployerApproval(loggedUser);
        if (isEmployerRole(enriched.role) && !enriched.companyApproved) {
          clearSession();
          if (enriched.verificationStatus === 'rejected') {
            setError(
              `Your company is not approved (Rejected)${enriched.rejectionReason ? `: ${enriched.rejectionReason}` : '.'}`
            );
          } else {
            setError(
              'Your company is not approved yet (Pending Admin Approval). Please wait for Admin approval to access your dashboard.'
            );
          }
          return;
        }
        onLogin(enriched);
      } else if (mode === 'register') {
        const { data } = await employerApi.post('/auth/register', {
          fullName,
          email,
          phone,
          password,
          role: 'company_owner',
          companyName,
          logoUrl: companyLogo || undefined,
          termsAccepted: true,
          privacyAccepted: true,
        });
        if (!data?.success) {
          setError(data?.message || 'Registration failed');
          return;
        }
        const devOtpHint = data?.data?.devOtp ? ` (Dev OTP: ${data.data.devOtp})` : '';
        setInfo((data?.message || 'Company registered. Please verify the 6-digit OTP.') + devOtpHint);
        setMode('otp');
      } else if (mode === 'otp') {
        const { data } = await employerApi.post('/auth/otp/verify', { email, otp });
        if (!data?.success) {
          setError(data?.message || 'OTP verification failed');
          return;
        }
        setInfo('Account verified! Please sign in.');
        setMode('login');
      } else if (mode === 'forgot') {
        const { data } = await employerApi.post('/auth/forgot-password', { email });
        setInfo(data?.message || 'Recovery OTP sent.');
        setMode('reset');
      } else if (mode === 'reset') {
        const { data } = await employerApi.post('/auth/reset-password', {
          email,
          otp,
          newPassword,
        });
        setInfo(data?.message || 'Password reset. Please sign in.');
        setMode('login');
      }
    } catch (err: unknown) {
      const resp = (err as { response?: { data?: { message?: string; code?: string } } })?.response?.data;
      if (resp?.code === 'ACCOUNT_UNVERIFIED') {
        setError(resp.message || 'Account not verified.');
        try {
          const { data: otpData } = await employerApi.post('/auth/otp/request', { email });
          const devOtpHint = otpData?.data?.devOtp ? ` (Dev OTP: ${otpData.data.devOtp})` : '';
          setInfo((otpData?.message || 'A new verification OTP has been sent to your email/mobile.') + devOtpHint);
        } catch {
          // ignore
        }
        setMode('otp');
        return;
      }
      setError(resp?.message || 'Unable to reach backend API at ' + API_URL);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen w-full overflow-x-hidden bg-white text-[#151515] lg:h-screen lg:grid-cols-12 lg:overflow-hidden">
      <div className="relative hidden bg-[#06152B] lg:col-span-7 lg:block lg:h-screen lg:overflow-hidden">
        <img
          src="/employer-hero-banner.jpg"
          alt="ESSPROUT - Connect, Hire, Grow"
          className="h-full w-full object-cover object-left"
        />
      </div>
      <div className={`flex min-h-screen flex-col items-center bg-white px-6 py-8 sm:px-10 lg:col-span-5 lg:h-screen lg:overflow-y-auto ${mode === 'register' ? 'justify-start' : 'justify-center'}`}>
        <div className={`w-full ${mode === 'register' ? 'max-w-xl' : 'max-w-sm'}`}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2C4364] text-sm font-bold text-white">
            E
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2C4364]">
              ESSPROUT Employer &amp; HR Portal
            </p>
            <h1 className="whitespace-nowrap font-serif text-lg font-bold text-[#151515]">
              {mode === 'login'
                ? 'Sign In (Employer & Internal HR)'
                : mode === 'register'
                  ? 'Register Company'
                  : mode === 'otp'
                    ? 'Verify OTP'
                    : mode === 'forgot'
                      ? 'Forgot Password'
                      : 'Reset Password'}
            </h1>
          </div>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#F7F8F6] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfo('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'login' ? 'bg-white text-[#2C4364] shadow-sm' : 'text-[#5C6460]'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfo('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'register' ? 'bg-white text-[#2C4364] shadow-sm' : 'text-[#5C6460]'
                }`}
            >
              Register Company
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] px-3.5 py-2.5 text-xs text-[#1F3048]">
            {info}
          </div>
        )}

        {mode === 'register' ? (
          <EmployerFullRegistrationForm
            onRegistered={(regEmail, message) => {
              setEmail(regEmail);
              setInfo(message);
              setMode('otp');
            }}
          />
        ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {false && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Technologies Pvt. Ltd."
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">
                  Company Logo (Optional)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] text-xs font-bold text-[#2C4364]">
                    {companyLogo ? (
                      <img
                        src={companyLogo}
                        alt="Company logo preview"
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      (companyName || 'C').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 2 * 1024 * 1024) {
                          setError('Logo image must be 2 MB or smaller.');
                          return;
                        }
                        setError('');
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setCompanyLogo(reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="block w-full text-xs text-[#5C6460] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAEFF5] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#1F3048] hover:file:bg-[#d1eedf]"
                    />
                    {companyLogo && (
                      <button
                        type="button"
                        onClick={() => setCompanyLogo('')}
                        className="text-[11px] font-medium text-red-600 hover:underline"
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Owner Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vikramaditya Rao"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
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
                  className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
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
              placeholder="name@company.com or hr@essprout.com"
              className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
            />
          </div>

          {mode === 'login' && (
            <div>
              <label className="block text-xs font-semibold text-[#151515]">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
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

          {(mode === 'otp' || mode === 'reset') && (
            <div>
              <label className="block text-xs font-semibold text-[#151515]">6-Digit OTP</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm tracking-widest text-[#151515] focus:border-[#2C4364] focus:outline-none"
              />
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-[#151515]">New Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm text-[#151515] focus:border-[#2C4364] focus:outline-none"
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

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#2C4364] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1F3048] disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'otp'
                  ? 'Verify OTP'
                  : mode === 'forgot'
                    ? 'Send Recovery OTP'
                    : 'Reset Password'}
          </button>
        </form>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-[#5C6460]">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'forgot' : 'login');
              setError('');
              setInfo('');
            }}
            className="font-semibold text-[#2C4364] hover:underline"
          >
            {mode === 'login' ? 'Forgot password?' : 'Back to Sign In'}
          </button>
          <span>External Employer &amp; Internal HR</span>
        </div>
        </div>
      </div>
    </div>
  );
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  allowed: boolean;
}

function getNavItems(user: PortalSessionUser): NavItem[] {
  if (isEmployerRole(user.role)) {
    return [
      { name: 'Overview', href: '/employer/dashboard', icon: Building2, allowed: true },
      {
        name: 'HR Management',
        href: '/employer/hr-management',
        icon: Users,
        allowed: userHasPermission(user, PERMISSIONS.MANAGE_HR_ACCOUNTS),
      },
      {
        name: 'Job Postings',
        href: '/employer/job-postings',
        icon: Briefcase,
        allowed: userHasPermission(user, PERMISSIONS.CREATE_JOBS),
      },
      {
        name: 'Job Approvals',
        href: '/employer/job-approvals',
        icon: CheckCircle2,
        allowed: false,
      },
      {
        name: 'Applications',
        href: '/employer/applications',
        icon: FileText,
        allowed: true,
      },
      {
        name: 'Interviews & Outcomes',
        href: '/employer/interviews',
        icon: Calendar,
        allowed: true,
      },
      {
        name: 'Find Leads',
        href: '/employer/lead-extraction',
        icon: UserCheck,
        allowed: true,
      },
      {
        name: 'Subscriptions',
        href: '/employer/subscriptions',
        icon: CreditCard,
        allowed: user.role === 'company_owner' || isInternalHrManager(user.role),
      },
      {
        name: 'Company Profile',
        href: '/employer/company-profile',
        icon: Building2,
        allowed: user.role === 'company_owner',
      },
      {
        name: 'Support',
        href: '/employer/support',
        icon: ClipboardList,
        allowed: true,
      },
    ].filter((item) => item.allowed);
  }

  const isManager = isInternalHrManager(user.role);
  const homePath = isManager ? '/hr-manager/dashboard' : '/hr/dashboard';
  const hasCompanyBranches = Boolean(user.companyId);

  return [
    { name: 'Overview', href: homePath, icon: Layers, allowed: true },
    {
      name: 'HR Employee Management',
      href: '/employer/hr-management',
      icon: Users,
      allowed: isManager && hasCompanyBranches,
    },
    {
      name: 'Branch Vacancies',
      href: '/employer/job-postings',
      icon: Briefcase,
      allowed: isManager && hasCompanyBranches && userHasPermission(user, PERMISSIONS.CREATE_JOBS),
    },
    {
      name: 'Vacancy Approvals',
      href: '/employer/job-approvals',
      icon: CheckCircle2,
      allowed: isManager && hasCompanyBranches && userHasPermission(user, PERMISSIONS.APPROVE_JOBS),
    },
    {
      name: 'Branch Applications',
      href: '/employer/applications',
      icon: FileText,
      allowed: isManager && hasCompanyBranches,
    },
    {
      name: 'Branch Interviews',
      href: '/employer/interviews',
      icon: Calendar,
      allowed: isManager && hasCompanyBranches,
    },
    {
      name: 'Employees & Org',
      href: '/internal/employees',
      icon: Users,
      allowed: false,
    },
    {
      name: 'Assigned Tasks',
      href: '/internal/tasks',
      icon: ClipboardList,
      allowed: false,
    },
    {
      name: 'Sourcing & Follow-ups',
      href: '/internal/sourcing',
      icon: Users,
      allowed:
        !isManager &&
        ['recruiter', 'team_leader', 'hr_coordinator'].includes(user.role) &&
        userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE),
    },
    {
      name: 'Counselling & Screening',
      href: '/internal/counselling',
      icon: CheckCircle2,
      allowed:
        !isManager &&
        ['recruiter', 'counsellor', 'screening_executive', 'team_leader', 'hr_coordinator'].includes(user.role) &&
        userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE),
    },
    {
      name: 'Managed Recruitment',
      href: '/internal/recruitment',
      icon: Briefcase,
      allowed: false,
    },
    {
      name: 'Interviews & Outcomes',
      href: '/internal/interviews',
      icon: Calendar,
      allowed: userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE),
    },
    {
      name: 'Team Reports',
      href: '/internal/reports',
      icon: FileText,
      allowed: isManager,
    },
  ].filter((item) => item.allowed);
}

function DashboardLayout({
  user,
  onLogout,
  children,
}: {
  user: PortalSessionUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems = getNavItems(user);
  const isEmployer = isEmployerRole(user.role);

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto bg-[#2C4364] p-5 text-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex">
        <div>
          <div className="flex items-center gap-2.5 px-2">
            <img
              src="/essprout-logo.jpg"
              alt="Essprout Logo"
              className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5"
            />
            <span className="font-serif text-lg font-bold text-[#CBB89D]">Essprout</span>
          </div>

          <nav className="mt-6 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
                    ? 'bg-[#CBB89D] text-[#2C4364]'
                    : 'text-white/80 hover:bg-[#CBB89D]/15 hover:text-[#CBB89D]'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-[#CBB89D]/25 pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#CBB89D]/25 text-xs font-bold text-[#CBB89D]">
              {user.role === 'company_owner' ? 'CO' : isEmployer ? 'HR' : 'ES'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {formatRoleLabel(user.role)}
              </p>
              <p className="truncate text-[11px] text-white/60">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 flex w-full items-center gap-2.5 rounded-lg border border-[#CBB89D]/30 px-3 py-2 text-xs font-medium text-white/85 hover:bg-[#CBB89D]/15 hover:text-[#CBB89D]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
          <aside
            className="relative z-10 flex h-full w-64 flex-col justify-between overflow-y-auto bg-[#2C4364] p-5 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/essprout-logo.jpg"
                    alt="Essprout Logo"
                    className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5"
                  />
                  <span className="font-serif text-lg font-bold text-[#CBB89D]">Essprout</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/10"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.href;
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
                        ? 'bg-[#CBB89D] text-[#2C4364]'
                        : 'text-white/80 hover:bg-[#CBB89D]/15 hover:text-[#CBB89D]'
                        }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.name}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="mt-6 border-t border-[#CBB89D]/25 pt-4">
              <div className="flex items-center gap-2.5 px-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#CBB89D]/25 text-xs font-bold text-[#CBB89D]">
                  {user.role === 'company_owner' ? 'CO' : isEmployer ? 'HR' : 'ES'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">
                    {formatRoleLabel(user.role)}
                  </p>
                  <p className="truncate text-[11px] text-white/60">{user.email}</p>
                </div>
              </div>
              <button
                onClick={onLogout}
                className="mt-3 flex w-full items-center gap-2.5 rounded-lg border border-[#CBB89D]/30 px-3 py-2 text-xs font-medium text-white/85 hover:bg-[#CBB89D]/15 hover:text-[#CBB89D]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-[#E2E6E3] bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E6E3] text-[#151515] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#EAEFF5] px-2.5 py-1 text-[11px] font-semibold text-[#2C4364]">
                {formatRoleLabel(user.role)}
              </span>
              <span className="hidden truncate text-xs text-[#5C6460] sm:inline">{user.email}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onLogout}
              className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs font-medium text-[#151515] md:hidden"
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

function EmployerHome({ user }: { user: PortalSessionUser }) {
  const stats = [
    { label: 'Active Jobs', value: '—' },
    { label: 'Pending Approvals', value: '—' },
    { label: 'Applications', value: '—' },
    { label: 'Interviews', value: '—' },
  ];

  const modules = getNavItems(user).filter((item) => item.href !== '/employer/dashboard');

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-2xl font-bold text-[#151515]">
        Company Owner &amp; HR Workspace
      </h1>
      <p className="mt-1 text-sm text-[#5C6460]">
        Manage your company hiring, approvals, and candidate pipeline.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{s.label}</p>
            <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <Link
            key={m.name}
            to={m.href}
            className="rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#2C4364]"
          >
            <h2 className="text-base font-semibold text-[#151515]">{m.name}</h2>
            <p className="mt-1 text-xs text-[#5C6460]">Manage {m.name.toLowerCase()} workflows.</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function InternalHrHome({ user }: { user: PortalSessionUser }) {
  const isManager = isInternalHrManager(user.role);
  const [counts, setCounts] = useState({ employees: 0, tasks: 0, leaves: 0, requirements: 0 });

  useEffect(() => {
    Promise.allSettled([
      employerApi.get('/hrms/employees'),
      employerApi.get('/hrms/tasks'),
      employerApi.get('/hrms/leaves'),
      employerApi.get('/recruitment/requirements'),
    ]).then(([empRes, taskRes, leaveRes, reqRes]) => {
      setCounts({
        employees: empRes.status === 'fulfilled' ? empRes.value.data?.data?.length ?? 0 : 0,
        tasks: taskRes.status === 'fulfilled' ? taskRes.value.data?.data?.length ?? 0 : 0,
        leaves: leaveRes.status === 'fulfilled' ? leaveRes.value.data?.data?.length ?? 0 : 0,
        requirements: reqRes.status === 'fulfilled' ? reqRes.value.data?.data?.length ?? 0 : 0,
      });
    });
  }, []);

  const modules = getNavItems(user).filter(
    (item) => item.href !== '/hr-manager/dashboard' && item.href !== '/hr/dashboard'
  );

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-2xl font-bold text-[#151515]">
        {isManager ? 'Internal HR Manager Workspace' : 'Internal HR Workspace'}
      </h1>
      <p className="mt-1 text-sm text-[#5C6460]">
        Essprout internal organisation portal — scoped to your role, branch, department, team, and assigned work.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <p className="text-xs font-medium text-[#5C6460]">Scoped Employees</p>
          <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{counts.employees}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <p className="text-xs font-medium text-[#5C6460]">Scoped Tasks</p>
          <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{counts.tasks}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <p className="text-xs font-medium text-[#5C6460]">Leave Requests</p>
          <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{counts.leaves}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <p className="text-xs font-medium text-[#5C6460]">Managed Vacancies</p>
          <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{counts.requirements}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <Link
            key={m.name}
            to={m.href}
            className="rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#2C4364]"
          >
            <h2 className="text-base font-semibold text-[#151515]">{m.name}</h2>
            <p className="mt-1 text-xs text-[#5C6460]">Open {m.name.toLowerCase()} workflows.</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ModulePage({ title, user }: { title: string; user: PortalSessionUser }) {
  const home = getDashboardRouteForRole(user.role);
  return (
    <div className="mx-auto max-w-4xl rounded-2xl border border-[#E2E6E3] bg-white p-8">
      <Link to={home} className="text-xs font-semibold text-[#2C4364] hover:underline">
        ← Back to Overview
      </Link>
      <h1 className="mt-3 font-serif text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-[#5C6460]">
        Signed in as <span className="font-semibold text-[#151515]">{user.email}</span> (
        {formatRoleLabel(user.role)}).
      </p>
    </div>
  );
}

function PendingApprovalScreen({
  user,
  onRefresh,
  onLogout,
}: {
  user: PortalSessionUser;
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
          Your company account (<span className="font-semibold text-[#151515]">{user.email}</span>)
          has been registered. Once the Super Admin approves your company, you can access the full
          portal.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={onRefresh}
            className="rounded-xl bg-[#2C4364] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1F3048]"
          >
            Refresh Status
          </button>
          <button
            onClick={onLogout}
            className="rounded-xl border border-[#E2E6E3] px-5 py-2.5 text-sm font-medium text-[#5C6460] hover:border-[#2C4364] hover:text-[#151515]"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}

function RoleGuard({
  allowed,
  fallback,
  children,
}: {
  allowed: boolean;
  fallback: string;
  children: React.ReactNode;
}) {
  if (!allowed) {
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

function App() {
  const [user, setUser] = useState<PortalSessionUser | null>(() => {
    const session = getSession();
    return session?.accessToken && session.user && isAllowedInCompanyPortal(session.user.role)
      ? session.user
      : null;
  });
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(getSession()?.accessToken));

  useEffect(() => {
    const session = getSession();
    if (!session?.accessToken) {
      setAuthChecking(false);
      return;
    }
    employerApi
      .get('/auth/me')
      .then(async (res) => {
        const me = res.data?.data as AuthUser | undefined;
        if (!me || !isAllowedInCompanyPortal(me.role)) {
          clearSession();
          setUser(null);
          return;
        }
        if (isEmployerRole(me.role)) {
          try {
            const compRes = await employerApi.get('/companies/me');
            const status = compRes.data?.data?.verificationStatus || compRes.data?.data?.status;
            const approved = status === 'approved' || status === 'verified';
            const updatedUser = {
              ...me,
              companyApproved: approved,
              verificationStatus: status,
              companyName: compRes.data?.data?.name,
            };
            setUser(updatedUser);
            setSession({ ...session, user: updatedUser });
            return;
          } catch {
            setUser({ ...me, companyApproved: false });
            return;
          }
        }
        setUser(me);
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const checkApproval = async () => {
    if (!user) return;
    try {
      const res = await employerApi.get('/companies/me');
      const status = res.data?.data?.verificationStatus || res.data?.data?.status;
      if (status === 'approved' || status === 'verified') {
        const updatedUser = {
          ...user,
          companyApproved: true,
          verificationStatus: status,
          companyName: res.data?.data?.name,
        };
        setUser(updatedUser);
        const session = getSession();
        if (session) setSession({ ...session, user: updatedUser });
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    try {
      await employerApi.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    setUser(null);
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] text-sm text-[#5C6460]">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  if (isEmployerRole(user.role) && !user.companyApproved) {
    const isRejected = user.verificationStatus === 'rejected';
    const isDocsRequested = user.verificationStatus === 'docs_requested';
    return (
      <div className="min-h-screen bg-[#F7F8F6] p-6 text-[#151515]">
        <div className="mx-auto max-w-4xl space-y-6">
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${isRejected
              ? 'border-red-200 bg-red-50'
              : 'border-amber-200 bg-amber-50'
              }`}
          >
            <div>
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${isRejected
                  ? 'bg-red-100 text-red-800'
                  : 'bg-amber-100 text-amber-800'
                  }`}
              >
                {isRejected
                  ? 'Company Verification Rejected'
                  : isDocsRequested
                    ? 'Additional Information Required'
                    : 'Pending Admin Approval'}
              </span>
              <h1 className="mt-2 font-serif text-xl font-bold">
                {isRejected
                  ? `Verification Rejected (${user.email})`
                  : `Complete Company Verification (${user.email})`}
              </h1>
              <p className="mt-1 text-xs text-[#5C6460]">
                {isRejected && user.rejectionReason
                  ? `Reason: ${user.rejectionReason}. Please update your company details/documents below and click Resubmit for Admin Verification.`
                  : 'Hiring operations are restricted until Super Admin / Admin approves your company.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={checkApproval}
                className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
              >
                Refresh Status
              </button>
              <button
                onClick={handleLogout}
                className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-medium text-[#5C6460]"
              >
                Logout
              </button>
            </div>
          </div>
          <CompanyProfileView
            isOwner={user.role === 'company_owner'}
            onStatusUpdated={checkApproval}
          />
        </div>
      </div>
    );
  }

  const defaultRoute = getDashboardRouteForRole(user.role);
  const isEmployer = isEmployerRole(user.role);
  const isManager = isInternalHrManager(user.role);
  const isInternal = isInternalHrRole(user.role);

  return (
    <BrowserRouter>
      <DashboardLayout user={user} onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<Navigate to={defaultRoute} replace />} />

          {/* External Employer Routes */}
          <Route
            path="/employer/dashboard"
            element={
              <RoleGuard allowed={isEmployer} fallback={defaultRoute}>
                <EmployerDashboardView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/support"
            element={
              <RoleGuard allowed={isEmployer || isInternalHrRole(user.role)} fallback={defaultRoute}>
                <EmployerSupportView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/company-profile"
            element={
              <RoleGuard allowed={isEmployer} fallback={defaultRoute}>
                <CompanyProfileView
                  isOwner={user.role === 'company_owner'}
                  onStatusUpdated={checkApproval}
                />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/hr-management"
            element={
              <RoleGuard
                allowed={
                  (isEmployer && userHasPermission(user, PERMISSIONS.MANAGE_HR_ACCOUNTS)) ||
                  (isManager && Boolean(user.companyId))
                }
                fallback={defaultRoute}
              >
                <HrManagementView isCompanyOwner={user.role === 'company_owner'} />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/job-postings"
            element={
              <RoleGuard
                allowed={
                  (isEmployer || (isManager && Boolean(user.companyId))) &&
                  userHasPermission(user, PERMISSIONS.CREATE_JOBS)
                }
                fallback={defaultRoute}
              >
                <JobPostingsView
                  canApprove={
                    user.role === 'recruitment_manager' || user.role === 'company_owner'
                  }
                  isCompanyOwner={user.role === 'company_owner'}
                />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/job-approvals"
            element={
              <RoleGuard
                allowed={
                  (isEmployer || (isManager && Boolean(user.companyId))) &&
                  userHasPermission(user, PERMISSIONS.APPROVE_JOBS)
                }
                fallback={defaultRoute}
              >
                <JobPostingsView
                  canApprove
                  approvalsOnly
                  isCompanyOwner={user.role === 'company_owner'}
                />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/applications"
            element={
              <RoleGuard
                allowed={isEmployer || (isManager && Boolean(user.companyId))}
                fallback={defaultRoute}
              >
                <ApplicationsView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/interviews"
            element={
              <RoleGuard
                allowed={isEmployer || (isManager && Boolean(user.companyId))}
                fallback={defaultRoute}
              >
                <InterviewsOutcomesView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/managed-requests"
            element={
              <RoleGuard allowed={isEmployer} fallback={defaultRoute}>
                <ManagedRequestsView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/lead-extraction"
            element={
              <RoleGuard allowed={isEmployer} fallback={defaultRoute}>
                <EmployerLeadExtractionView />
              </RoleGuard>
            }
          />
          <Route
            path="/employer/subscriptions"
            element={
              <RoleGuard allowed={user.role === 'company_owner' || isInternalHrManager(user.role)} fallback={defaultRoute}>
                <EmployerSubscriptionsView user={user} />
              </RoleGuard>
            }
          />

          {/* Internal HR Manager & HR Staff Routes */}
          <Route
            path="/hr-manager/dashboard"
            element={
              <RoleGuard allowed={isInternal && isManager} fallback={defaultRoute}>
                <HrManagerDashboardView />
              </RoleGuard>
            }
          />
          <Route
            path="/hr/dashboard"
            element={
              <RoleGuard allowed={isInternal && !isManager} fallback={defaultRoute}>
                <HrStaffDashboardView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/employees"
            element={
              <RoleGuard
                allowed={
                  isInternal &&
                  (isManager ||
                    user.role === 'team_leader' ||
                    userHasPermission(user, PERMISSIONS.MANAGE_HRMS))
                }
                fallback={defaultRoute}
              >
                <HrManagerTeamTasksView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/attendance-leaves"
            element={
              <RoleGuard allowed={isInternal} fallback={defaultRoute}>
                <AttendanceAndLeavesView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/sourcing"
            element={
              <RoleGuard
                allowed={
                  isInternal && userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE)
                }
                fallback={defaultRoute}
              >
                <SourcingAndFollowupsView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/counselling"
            element={
              <RoleGuard
                allowed={
                  isInternal && userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE)
                }
                fallback={defaultRoute}
              >
                <CounsellingAndScreeningView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/tasks"
            element={
              <RoleGuard allowed={isInternal} fallback={defaultRoute}>
                <HrManagerTeamTasksView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/recruitment"
            element={
              <RoleGuard
                allowed={
                  isInternal && userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE)
                }
                fallback={defaultRoute}
              >
                <HrManagerRecruitmentView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/reports"
            element={
              <RoleGuard allowed={isInternal && isManager} fallback={defaultRoute}>
                <HrManagerReportsView />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/interviews"
            element={
              <RoleGuard
                allowed={
                  isInternal && userHasPermission(user, PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE)
                }
                fallback={defaultRoute}
              >
                <ModulePage title="Interviews & Outcomes" user={user} />
              </RoleGuard>
            }
          />
          <Route
            path="/internal/hrms-admin"
            element={
              <RoleGuard
                allowed={isInternal && (isManager || userHasPermission(user, PERMISSIONS.MANAGE_HRMS))}
                fallback={defaultRoute}
              >
                <HrmsAdminView />
              </RoleGuard>
            }
          />

          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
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
