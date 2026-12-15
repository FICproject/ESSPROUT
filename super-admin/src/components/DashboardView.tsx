import React, { useEffect, useState } from 'react';
import { formatINR } from '@essprout/utils';
import { adminApi } from '../lib/api';

interface OverviewData {
  totalCompanies: number;
  activeCompanies: number;
  pendingCompanies: number;
  totalCandidates: number;
  totalHRs: number;
  totalJobs: number;
  publishedJobs: number;
  pendingJobApprovals: number;
  hotJobs: number;
  totalApplications: number;
  activeVacancies: number;
  pendingRecruitmentRequests: number;
  pendingApprovals: number;
  managedSubmissions: number;
  pipelineByStage: Record<string, number>;
  placementsCount: number;
  hrTeamPerformance: {
    counsellingSessions: number;
    screeningReviews: number;
    tasksCompleted: number;
    scopedEmployeesCount: number;
  };
  activeSubscriptions: number;
  monthlyRevenueINR: number;
  yearlyRevenueINR: number;
  totalRevenueINR: number;
  invoicedINR: number;
  collectedINR: number;
  pendingPaymentsINR: number;
  pendingPaymentOrders: number;
}

export function DashboardView() {
  const [stats, setStats] = useState<OverviewData | null>(null);
  const [branches, setBranches] = useState<Array<{ _id: string; name: string }>>([]);
  const [clients, setClients] = useState<Array<{ _id: string; companyName: string }>>([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    branchId: '',
    team: '',
    clientId: '',
    location: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params[k] = v;
    });
    adminApi
      .get('/admin/overview', { params })
      .then((res) => setStats(res.data?.data ?? null))
      .catch((err) => {
        setError(err?.response?.data?.message || 'Failed to load Admin overview.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
    Promise.allSettled([
      adminApi.get('/hrms/branches'),
      adminApi.get('/recruitment/clients'),
    ]).then(([bRes, cRes]) => {
      if (bRes.status === 'fulfilled') setBranches(bRes.value.data?.data ?? []);
      if (cRes.status === 'fulfilled') setClients(cRes.value.data?.data ?? []);
    });
  }, []);

  const kpis = [
    { label: 'Total Candidates', value: stats?.totalCandidates ?? 0 },
    { label: 'Total Employers', value: stats?.totalCompanies ?? 0 },
    { label: 'Active Employers', value: stats?.activeCompanies ?? 0 },
    { label: 'Total Jobs', value: stats?.totalJobs ?? 0 },
    { label: 'Published Jobs', value: stats?.publishedJobs ?? 0 },
    { label: 'Total Applications', value: stats?.totalApplications ?? 0 },
    { label: 'Active Vacancies', value: stats?.activeVacancies ?? 0 },
    { label: 'Pending Approvals', value: stats?.pendingApprovals ?? 0 },
    { label: 'Managed Submissions', value: stats?.managedSubmissions ?? 0 },
    { label: 'Placements', value: stats?.placementsCount ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Admin Overview</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Real-time platform metrics, recruitment pipeline, HR performance, and revenue analytics.
        </p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-7">
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
          title="Start Date"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
          title="End Date"
        />
        <select
          value={filters.branchId}
          onChange={(e) => setFilters({ ...filters, branchId: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
        >
          <option value="">All Branches</option>
          {branches.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Team (e.g. Pod-Alpha)"
          value={filters.team}
          onChange={(e) => setFilters({ ...filters, team: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
        />
        <select
          value={filters.clientId}
          onChange={(e) => setFilters({ ...filters, clientId: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
        >
          <option value="">All Clients</option>
          {clients.map((c) => (
            <option key={c._id} value={c._id}>
              {c.companyName}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Location"
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value })}
          className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
        />
        <button
          onClick={loadOverview}
          className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
        >
          Apply Filters
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-8 text-center text-sm text-[#5C6460]">
          Loading live platform metrics...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {kpis.map((m) => (
              <div key={m.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                <p className="text-xs font-medium text-[#5C6460]">{m.label}</p>
                <p className="mt-2 font-serif text-2xl font-bold text-[#151515]">{m.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recruitment Pipeline */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <h2 className="font-serif text-lg font-bold">Recruitment Pipeline</h2>
              <div className="mt-4 space-y-2 text-xs">
                {Object.keys(stats?.pipelineByStage ?? {}).length === 0 ? (
                  <p className="text-[#5C6460]">No pipeline submissions yet.</p>
                ) : (
                  Object.entries(stats?.pipelineByStage ?? {}).map(([stage, count]) => (
                    <div key={stage} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5 last:border-0">
                      <span className="capitalize text-[#5C6460]">{stage.replace(/_/g, ' ')}</span>
                      <span className="font-semibold text-[#151515]">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* HR Team Performance */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <h2 className="font-serif text-lg font-bold">HR Team Performance</h2>
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Active Scoped Employees</span>
                  <span className="font-semibold">{stats?.hrTeamPerformance.scopedEmployeesCount ?? 0}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Counselling Sessions</span>
                  <span className="font-semibold">{stats?.hrTeamPerformance.counsellingSessions ?? 0}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Screening Reviews</span>
                  <span className="font-semibold">{stats?.hrTeamPerformance.screeningReviews ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C6460]">Tasks Completed</span>
                  <span className="font-semibold">{stats?.hrTeamPerformance.tasksCompleted ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Revenue & Invoices */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <h2 className="font-serif text-lg font-bold">Revenue &amp; Invoices</h2>
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Monthly Revenue</span>
                  <span className="font-semibold text-[#056B3C]">
                    {formatINR(stats?.monthlyRevenueINR ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Total Paid Revenue</span>
                  <span className="font-semibold">{formatINR(stats?.totalRevenueINR ?? 0)}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span className="text-[#5C6460]">Total Invoiced (Employer)</span>
                  <span className="font-semibold">{formatINR(stats?.invoicedINR ?? 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C6460]">Pending Payments ({stats?.pendingPaymentOrders ?? 0} orders)</span>
                  <span className="font-semibold text-amber-700">
                    {formatINR(stats?.pendingPaymentsINR ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
