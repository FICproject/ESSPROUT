import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import type { CompanySummary, JobSummary, LocationNode } from '@essprout/types';
import './globals.css';
import { adminApi, clearSession, getStoredUser, setSession } from './lib/api';

function SuperAdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await adminApi.post('/auth/login', { email, password });
      if (data.success && data.data) {
        if (!['super_admin', 'admin'].includes(data.data.user.role)) {
          setError('Super Admin or Admin role required.');
          return;
        }
        setSession(data.data);
        navigate('/');
      }
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Login failed'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8">
        <div className="text-lg font-bold text-[#079B55]">ESSPROUT Admin</div>
        <h1 className="mt-1 font-serif text-2xl font-bold">Super Admin Sign In</h1>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="email"
            required
            placeholder="Super Admin Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface OverviewMetrics {
  totalCompanies: number;
  pendingCompanies: number;
  totalCandidates: number;
  totalHRs: number;
  totalJobs: number;
  hotJobs: number;
  totalApplications: number;
  managedSubmissions: number;
  activeSubscriptions: number;
  monthlyRevenueINR: number;
  yearlyRevenueINR: number;
}

const SIDEBAR_MODULES = [
  'Dashboard',
  'User & Role Management',
  'Employer Verification',
  'Candidate Management',
  'Job Moderation',
  'Finance & Invoicing',
  'Reports & Analytics',
  'Settings & Master Data',
  'Audit Logs',
] as const;

const REPORT_MODULES = [
  { key: 'marketplace', label: '1. Marketplace' },
  { key: 'employer', label: '2. Employer' },
  { key: 'recruitment_funnel', label: '3. Recruitment Funnel' },
  { key: 'hr_performance', label: '4. HR Performance' },
  { key: 'client_service', label: '5. Client Service' },
  { key: 'hrms', label: '6. HRMS' },
  { key: 'finance', label: '7. Finance' },
  { key: 'career_services', label: '8. Career Services' },
] as const;

type TabName = (typeof SIDEBAR_MODULES)[number];

function SuperAdminHome() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [activeTab, setActiveTab] = useState<TabName>('Dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Dashboard filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);

  // Data collections
  const [users, setUsers] = useState<Array<{ _id: string; fullName: string; email: string; role: string; assignedRoles: string[]; isActive: boolean }>>([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleToAssign, setRoleToAssign] = useState('hr_coordinator');
  const [rolesList, setRolesList] = useState<Array<{ code: string; name: string; permissions: string[] }>>([]);
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [reviewerNote, setReviewerNote] = useState('');
  const [candidates, setCandidates] = useState<Array<{ _id: string; fullName: string; email: string; phone?: string; profile?: { supportFlag?: { isFlagged: boolean; reason?: string } } | null }>>([]);
  const [duplicates, setDuplicates] = useState<Array<{ _id: string; matchReason: string; confidence: string; status: string; primaryCandidateId?: { fullName: string; email: string }; matchedCandidateId?: { fullName: string; email: string } }>>([]);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [configs, setConfigs] = useState<Array<{ _id: string; category: string; key: string; label: string; value?: string }>>([]);
  const [newLoc, setNewLoc] = useState({ state: '', district: '', cityTown: '', pincode: '' });
  const [newCfg, setNewCfg] = useState({ category: 'fee', key: '', label: '', value: '' });
  const [logs, setLogs] = useState<Array<{ _id: string; action: string; targetType: string; targetId: string; requestId?: string; reason?: string; createdAt: string; actorId?: { fullName: string; role: string } }>>([]);
  const [logQuery, setLogQuery] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);
  const [reconciliation, setReconciliation] = useState<{
    candidateServicesRevenueINR: number;
    refundedINR: number;
    employerInvoicedINR: number;
    employerCollectedINR: number;
    employerOutstandingINR: number;
    unreconciledInvoicesCount: number;
  } | null>(null);
  const [refunds, setRefunds] = useState<Array<{ _id: string; amountINR: number; reason: string; status: string; requestedBy?: { fullName: string } }>>([]);
  const [selectedReport, setSelectedReport] = useState<string>('marketplace');
  const [reportData, setReportData] = useState<{ definition: string; metrics: Record<string, number> } | null>(null);

  async function loadOverview() {
    const res = await adminApi.get('/admin/overview', {
      params: {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        location: locationFilter || undefined,
      },
    });
    setOverview(res.data?.data ?? null);
  }

  async function loadAuditLogs(pageNum = logPage) {
    const res = await adminApi.get('/admin/audit-logs', {
      params: { q: logQuery || undefined, page: pageNum, limit: 20 },
    });
    setLogs(res.data?.data ?? []);
    setLogTotalPages(res.data?.meta?.totalPages ?? 1);
  }

  async function loadReport(modName = selectedReport) {
    setSelectedReport(modName);
    try {
      const res = await adminApi.get(`/reports/${modName}`);
      setReportData(res.data?.data ?? null);
    } catch {
      setFeedback('Could not load report.');
    }
  }

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, usrRes, rolesRes, compRes, candRes, dupRes, jobRes, locRes, cfgRes, logRes, recRes, refRes] =
        await Promise.all([
          adminApi.get('/admin/overview', {
            params: {
              startDate: startDate || undefined,
              endDate: endDate || undefined,
              location: locationFilter || undefined,
            },
          }),
          adminApi.get('/admin/users', { params: { q: userSearch || undefined } }),
          adminApi.get('/master-data/roles'),
          adminApi.get('/admin/companies'),
          adminApi.get('/admin/candidates'),
          adminApi.get('/admin/candidates/duplicates'),
          adminApi.get('/admin/jobs'),
          adminApi.get('/locations'),
          adminApi.get('/master-data/configs'),
          adminApi.get('/admin/audit-logs', { params: { page: logPage, limit: 20 } }),
          adminApi.get('/payments/finance/reconciliation').catch(() => null),
          adminApi.get('/payments/refunds').catch(() => null),
        ]);
      setOverview(ovRes.data?.data ?? null);
      setUsers(usrRes.data?.data ?? []);
      setRolesList(rolesRes.data?.data?.roles ?? []);
      setCompanies(compRes.data?.data ?? []);
      setCandidates(candRes.data?.data ?? []);
      setDuplicates(dupRes.data?.data ?? []);
      setJobs(jobRes.data?.data ?? []);
      setLocations(locRes.data?.data ?? []);
      setConfigs(cfgRes.data?.data ?? []);
      setLogs(logRes.data?.data ?? []);
      setLogTotalPages(logRes.data?.meta?.totalPages ?? 1);
      setReconciliation(recRes?.data?.data ?? null);
      setRefunds(refRes?.data?.data ?? []);
      loadReport('marketplace');
    } catch {
      setError('Failed to load Super Admin platform data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadAll();
  }, []);

  async function handleToggleUser(userId: string, isActive: boolean) {
    setFeedback(null);
    try {
      await adminApi.patch(`/admin/users/${userId}/status`, {
        isActive,
        reason: isActive ? 'Activated by Admin' : 'Suspended by Admin',
      });
      setFeedback(`User ${isActive ? 'activated' : 'suspended'}.`);
      loadAll();
    } catch {
      setFeedback('Could not update user status.');
    }
  }

  async function handleAssignRole(userId: string) {
    setFeedback(null);
    try {
      await adminApi.post(`/admin/users/${userId}/roles`, { roleCode: roleToAssign });
      setFeedback(`Assigned role ${roleToAssign}.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Role assignment failed'
      );
    }
  }

  async function handleVerifyCompany(companyId: string, status: 'approved' | 'rejected' | 'suspended') {
    setFeedback(null);
    const reason = reviewerNote.trim() || `Verified as ${status} by Super Admin`;
    try {
      await adminApi.patch(`/companies/${companyId}/verify`, { status, reason });
      setReviewerNote('');
      setFeedback(`Company status updated to ${status}.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Verification failed'
      );
    }
  }

  async function handleResolveDuplicate(flagId: string, status: 'confirmed_separate' | 'dismissed') {
    setFeedback(null);
    try {
      await adminApi.patch(`/admin/candidates/duplicates/${flagId}`, {
        status,
        reviewerNotes: `Marked ${status} after manual review`,
      });
      setFeedback('Duplicate flag resolved.');
      loadAll();
    } catch {
      setFeedback('Could not update duplicate flag.');
    }
  }

  async function handleFlagCandidate(candidateId: string, isFlagged: boolean) {
    setFeedback(null);
    try {
      await adminApi.patch(`/admin/candidates/${candidateId}/flag`, {
        isFlagged,
        reason: isFlagged ? 'Flagged for support review' : 'Cleared by Super Admin',
      });
      setFeedback('Candidate support flag updated.');
      loadAll();
    } catch {
      setFeedback('Failed to update candidate flag.');
    }
  }

  async function handleModerateJob(jobId: string, action: 'approve' | 'reject' | 'pause' | 'expire') {
    setFeedback(null);
    try {
      await adminApi.patch(`/jobs/${jobId}/decision`, {
        action,
        reason: action === 'reject' ? 'Rejected by job moderation policy' : `Moderated: ${action}`,
      });
      setFeedback(`Job action '${action}' applied.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Invalid job moderation transition'
      );
    }
  }

  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await adminApi.post('/locations', { country: 'India', ...newLoc });
      setNewLoc({ state: '', district: '', cityTown: '', pincode: '' });
      setFeedback('Location added to India Location Master.');
      loadAll();
    } catch {
      setFeedback('Could not add location.');
    }
  }

  async function handleAddConfig(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await adminApi.post('/master-data/configs', newCfg);
      setNewCfg({ category: 'fee', key: '', label: '', value: '' });
      setFeedback('Master config added.');
      loadAll();
    } catch {
      setFeedback('Could not add master config.');
    }
  }

  const metrics = overview
    ? [
        { label: 'Total Companies', value: String(overview.totalCompanies) },
        { label: 'Pending Approvals', value: String(overview.pendingCompanies) },
        { label: 'Total Candidates', value: String(overview.totalCandidates) },
        { label: 'Total HRs', value: String(overview.totalHRs) },
        { label: 'Total Jobs', value: String(overview.totalJobs) },
        { label: 'Hot Jobs', value: String(overview.hotJobs) },
        { label: 'Direct Applications', value: String(overview.totalApplications) },
        { label: 'Managed Submissions', value: String(overview.managedSubmissions) },
        { label: 'Monthly Revenue', value: formatINR(overview.monthlyRevenueINR) },
        { label: 'Yearly Revenue', value: formatINR(overview.yearlyRevenueINR) },
      ]
    : [];

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="hidden w-64 border-r border-[#E2E6E3] bg-white p-6 md:block">
        <div className="text-lg font-bold text-[#079B55]">ESSPROUT Admin</div>
        <nav className="mt-6 space-y-1.5">
          {SIDEBAR_MODULES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setActiveTab(item)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${
                activeTab === item
                  ? 'bg-[#E6F5ED] text-[#056B3C]'
                  : 'text-[#5C6460] hover:bg-[#F7F8F6] hover:text-[#151515]'
              }`}
            >
              {item}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => {
            clearSession();
            navigate('/login');
          }}
          className="mt-8 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs font-medium"
        >
          Logout
        </button>
      </aside>

      <main className="flex-1 p-6 md:p-8">
        <h1 className="font-serif text-3xl font-bold">{activeTab}</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Real-time platform governance, verification queues, moderation, and immutable audit logs.
        </p>

        {feedback && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {feedback}
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-[#5C6460]">Loading platform data...</p>
        ) : error ? (
          <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <div className="mt-6">
            {activeTab === 'Dashboard' && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-4">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Filter by City/State"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={loadOverview}
                    className="rounded-lg bg-[#079B55] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Apply Filters
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {metrics.map((m) => (
                    <div key={m.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                      <p className="text-xs font-medium text-[#5C6460]">{m.label}</p>
                      <p className="mt-2 text-2xl font-bold text-[#151515]">{m.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'User & Role Management' && (
              <div className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <input
                      placeholder="Search name, email, phone..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={loadAll}
                      className="rounded-lg bg-[#079B55] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Search
                    </button>
                  </div>
                  <select
                    value={roleToAssign}
                    onChange={(e) => setRoleToAssign(e.target.value)}
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                  >
                    {rolesList.map((r) => (
                      <option key={r.code} value={r.code}>
                        Assign: {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                {users.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No matching users found.</p>
                ) : (
                  <div className="space-y-2">
                    {users.map((u) => (
                      <div key={u._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E6E3] p-4">
                        <div>
                          <p className="font-semibold">{u.fullName}</p>
                          <p className="text-xs text-[#5C6460]">
                            {u.email} • Roles: {u.assignedRoles?.join(', ') || u.role} •{' '}
                            {u.isActive ? 'Active' : 'Suspended'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleAssignRole(u._id)}
                            className="rounded-lg border border-[#079B55] px-3 py-1 text-xs font-semibold text-[#079B55]"
                          >
                            + Role
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleUser(u._id, !u.isActive)}
                            className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-xs font-semibold"
                          >
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'Employer Verification' && (
              <div className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <input
                  placeholder="Mandatory reviewer notes for verification action..."
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                />
                {companies.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No companies in queue.</p>
                ) : (
                  <div className="space-y-3">
                    {companies.map((c) => (
                      <div key={c._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4">
                        <div>
                          <p className="font-semibold">{c.name}</p>
                          <p className="text-xs text-[#5C6460]">
                            {c.industry} • {c.location} • Status:{' '}
                            <strong className="capitalize">{c.verificationStatus}</strong>
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {c.verificationStatus === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleVerifyCompany(c._id, 'approved')}
                                className="rounded-lg bg-[#079B55] px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyCompany(c._id, 'rejected')}
                                className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {c.verificationStatus === 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyCompany(c._id, 'suspended')}
                              className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'Candidate Management' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">
                    Duplicate Candidate Detection Queue (Manual Review Only)
                  </h2>
                  {duplicates.length === 0 ? (
                    <p className="mt-2 text-sm text-[#5C6460]">No potential duplicates detected.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {duplicates.map((d) => (
                        <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E6E3] p-3 text-xs">
                          <div>
                            <p className="font-semibold">
                              {d.primaryCandidateId?.fullName} ↔ {d.matchedCandidateId?.fullName}
                            </p>
                            <p className="text-[#5C6460]">
                              {d.matchReason} • Confidence: {d.confidence} • Status: {d.status}
                            </p>
                          </div>
                          {d.status === 'pending_review' && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleResolveDuplicate(d._id, 'confirmed_separate')}
                                className="rounded-lg bg-[#079B55] px-2.5 py-1 font-semibold text-white"
                              >
                                Confirm Separate
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResolveDuplicate(d._id, 'dismissed')}
                                className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 font-semibold"
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Candidate Directory &amp; Support Flags</h2>
                  {candidates.length === 0 ? (
                    <p className="mt-2 text-sm text-[#5C6460]">No candidates registered.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {candidates.map((c) => {
                        const flagged = Boolean(c.profile?.supportFlag?.isFlagged);
                        return (
                          <div key={c._id} className="flex items-center justify-between rounded-xl border border-[#E2E6E3] p-3 text-xs">
                            <div>
                              <p className="font-semibold">{c.fullName}</p>
                              <p className="text-[#5C6460]">{c.email} • {c.phone}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleFlagCandidate(c._id, !flagged)}
                              className={`rounded-lg px-3 py-1 font-semibold ${
                                flagged ? 'bg-red-100 text-red-700' : 'border border-[#E2E6E3]'
                              }`}
                            >
                              {flagged ? 'Clear Flag' : 'Flag Support'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'Job Moderation' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                {jobs.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No jobs in moderation queue.</p>
                ) : (
                  <div className="space-y-3">
                    {jobs.map((j) => (
                      <div key={j._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4">
                        <div>
                          <p className="font-semibold">{j.title}</p>
                          <p className="text-xs text-[#5C6460]">
                            {j.location} • Status: <strong className="capitalize">{j.status.replace('_', ' ')}</strong>
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {['pending_approval', 'paused', 'expired'].includes(j.status) && (
                            <button
                              type="button"
                              onClick={() => handleModerateJob(j._id, 'approve')}
                              className="rounded-lg bg-[#079B55] px-3 py-1 text-xs font-semibold text-white"
                            >
                              Publish
                            </button>
                          )}
                          {j.status === 'published' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleModerateJob(j._id, 'pause')}
                                className="rounded-lg border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-800"
                              >
                                Pause
                              </button>
                              <button
                                type="button"
                                onClick={() => handleModerateJob(j._id, 'expire')}
                                className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold text-red-700"
                              >
                                Expire
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'Finance & Invoicing' && (
              <div className="space-y-6">
                {reconciliation && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                      <p className="text-xs text-[#5C6460]">Candidate Services Revenue</p>
                      <p className="mt-1 text-2xl font-bold text-[#079B55]">{formatINR(reconciliation.candidateServicesRevenueINR)}</p>
                    </div>
                    <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                      <p className="text-xs text-[#5C6460]">Employer Invoiced / Collected</p>
                      <p className="mt-1 text-xl font-bold">{formatINR(reconciliation.employerInvoicedINR)} / {formatINR(reconciliation.employerCollectedINR)}</p>
                    </div>
                    <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                      <p className="text-xs text-[#5C6460]">Refunded / Unreconciled</p>
                      <p className="mt-1 text-xl font-bold">{formatINR(reconciliation.refundedINR)} ({reconciliation.unreconciledInvoicesCount} open)</p>
                    </div>
                  </div>
                )}
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Refund Requests</h2>
                  {refunds.length === 0 ? <p className="mt-2 text-sm text-[#5C6460]">No refund requests.</p> : (
                    <div className="mt-3 space-y-2 text-xs">
                      {refunds.map((r) => (
                        <div key={r._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3">
                          <span>{r.requestedBy?.fullName}: {r.reason}</span>
                          <span className="font-semibold">{formatINR(r.amountINR)} • {r.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'Reports & Analytics' && (
              <div className="space-y-6 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {REPORT_MODULES.map((rm) => (
                      <button
                        key={rm.key}
                        type="button"
                        onClick={() => loadReport(rm.key)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          selectedReport === rm.key
                            ? 'bg-[#079B55] text-white'
                            : 'border border-[#E2E6E3]'
                        }`}
                      >
                        {rm.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await adminApi.get(`/reports/${selectedReport}/export`, {
                        responseType: 'blob',
                      });
                      const url = URL.createObjectURL(res.data);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `essprout-${selectedReport}.csv`;
                      a.click();
                    }}
                    className="rounded-lg border border-[#079B55] px-3 py-1.5 text-xs font-semibold text-[#079B55]"
                  >
                    Export CSV
                  </button>
                </div>

                {reportData && (
                  <div>
                    <p className="text-xs text-[#5C6460]">{reportData.definition}</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {Object.entries(reportData.metrics).map(([k, v]) => (
                        <div key={k} className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                          <p className="text-xs text-[#5C6460]">{k}</p>
                          <p className="mt-1 text-2xl font-bold">{v}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'Settings & Master Data' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">India Location Master</h2>
                  <form onSubmit={handleAddLocation} className="mt-3 grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="State"
                      value={newLoc.state}
                      onChange={(e) => setNewLoc({ ...newLoc, state: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <input
                      required
                      placeholder="District"
                      value={newLoc.district}
                      onChange={(e) => setNewLoc({ ...newLoc, district: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <input
                      required
                      placeholder="City / Town"
                      value={newLoc.cityTown}
                      onChange={(e) => setNewLoc({ ...newLoc, cityTown: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <input
                      required
                      placeholder="6-digit Pincode"
                      value={newLoc.pincode}
                      onChange={(e) => setNewLoc({ ...newLoc, pincode: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="col-span-2 rounded-lg bg-[#079B55] py-2 text-xs font-semibold text-white"
                    >
                      Add Location
                    </button>
                  </form>
                  <div className="mt-4 max-h-48 space-y-1.5 overflow-auto text-xs">
                    {locations.map((l) => (
                      <div key={l._id} className="rounded-lg border border-[#E2E6E3] px-3 py-2">
                        {l.displayLabel}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Master Configs (Fees, KPIs, Categories)</h2>
                  <form onSubmit={handleAddConfig} className="mt-3 grid grid-cols-2 gap-2">
                    <select
                      value={newCfg.category}
                      onChange={(e) => setNewCfg({ ...newCfg, category: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    >
                      <option value="fee">Fee</option>
                      <option value="kpi_target">KPI Target</option>
                      <option value="job_category">Job Category</option>
                      <option value="industry">Industry</option>
                      <option value="skill">Skill</option>
                    </select>
                    <input
                      required
                      placeholder="Key"
                      value={newCfg.key}
                      onChange={(e) => setNewCfg({ ...newCfg, key: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <input
                      required
                      placeholder="Label"
                      value={newCfg.label}
                      onChange={(e) => setNewCfg({ ...newCfg, label: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Value"
                      value={newCfg.value}
                      onChange={(e) => setNewCfg({ ...newCfg, value: e.target.value })}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="col-span-2 rounded-lg bg-[#079B55] py-2 text-xs font-semibold text-white"
                    >
                      Save Config
                    </button>
                  </form>
                  <div className="mt-4 max-h-48 space-y-1.5 overflow-auto text-xs">
                    {configs.map((c) => (
                      <div key={c._id} className="flex justify-between rounded-lg border border-[#E2E6E3] px-3 py-2">
                        <span>[{c.category}] {c.label}</span>
                        <span className="text-[#5C6460]">{c.value || c.key}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'Audit Logs' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <input
                      placeholder="Search action, target, reason..."
                      value={logQuery}
                      onChange={(e) => setLogQuery(e.target.value)}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setLogPage(1);
                        loadAuditLogs(1);
                      }}
                      className="rounded-lg bg-[#079B55] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Search
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      disabled={logPage <= 1}
                      onClick={() => {
                        const p = logPage - 1;
                        setLogPage(p);
                        loadAuditLogs(p);
                      }}
                      className="rounded border border-[#E2E6E3] px-2.5 py-1 disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span>Page {logPage} of {logTotalPages}</span>
                    <button
                      type="button"
                      disabled={logPage >= logTotalPages}
                      onClick={() => {
                        const p = logPage + 1;
                        setLogPage(p);
                        loadAuditLogs(p);
                      }}
                      className="rounded border border-[#E2E6E3] px-2.5 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>

                {logs.length === 0 ? (
                  <p className="mt-4 text-sm text-[#5C6460]">No matching audit logs found.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {logs.map((l) => (
                      <div key={l._id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-[#E2E6E3] p-3 text-xs">
                        <div>
                          <span className="font-semibold text-[#056B3C]">{l.action}</span> on{' '}
                          <span>{l.targetType}</span> ({l.targetId})
                          {l.reason ? ` — ${l.reason}` : ''}
                          {l.requestId ? ` [req:${l.requestId.slice(0, 8)}]` : ''}
                        </div>
                        <span className="text-[#5C6460]">
                          {l.actorId?.fullName || 'System'} • {formatDateTimeIST(l.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<SuperAdminLogin />} />
        <Route path="*" element={<SuperAdminHome />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
