import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { employerApi } from '../lib/api';

export function HrManagerDashboardView() {
  const [overview, setOverview] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [jobSummary, setJobSummary] = useState<any>(null);
  const [appsCount, setAppsCount] = useState<number | null>(null);
  const [interviewsCount, setInterviewsCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.allSettled([
      employerApi.get('/recruitment/management/overview'),
      employerApi.get('/companies/branches'),
      employerApi.get('/jobs/company/summary'),
      employerApi.get('/applications/company'),
      employerApi.get('/interviews/company'),
    ])
      .then(([ovRes, brRes, jsRes, appRes, intRes]) => {
        if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data?.data ?? null);
        if (brRes.status === 'fulfilled') setBranches(brRes.value.data?.data ?? []);
        if (jsRes.status === 'fulfilled') setJobSummary(jsRes.value.data?.data ?? null);
        if (appRes.status === 'fulfilled') setAppsCount((appRes.value.data?.data ?? []).length);
        if (intRes.status === 'fulfilled') setInterviewsCount((intRes.value.data?.data ?? []).length);
        if (ovRes.status === 'rejected' && brRes.status === 'rejected') {
          setError('Failed to load HR Manager overview.');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-[#5C6460]">Loading HR Manager dashboard...</p>;

  const branchCards = jobSummary
    ? [
        { label: 'Assigned Branches', value: branches.length },
        { label: 'Total Branch Vacancies', value: jobSummary.total ?? 0 },
        { label: 'Pending Vacancy Approvals', value: jobSummary.pendingApproval ?? 0 },
        { label: 'Approved & Published', value: (jobSummary.approved ?? 0) + (jobSummary.published ?? 0) },
        { label: 'Branch Applications', value: appsCount ?? 0 },
        { label: 'Branch Interviews', value: interviewsCount ?? 0 },
      ]
    : [];

  const cards = [
    ...branchCards,
    { label: 'Assigned Clients', value: overview?.assignedClientsCount ?? 0 },
    { label: 'Managed Requests', value: overview?.managedRequestsCount ?? 0 },
    { label: 'Team Members', value: overview?.teamMembersCount ?? 0 },
    { label: 'Pending Employer Feedback', value: overview?.pendingEmployerFeedback ?? 0 },
    { label: 'Overdue Tasks / Follow-ups', value: (overview?.overdueTasksCount ?? 0) + (overview?.overdueFollowUps ?? 0) },
    { label: 'Placements', value: overview?.placementsCount ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#151515]">HR Manager Workspace</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            {branches.length > 0
              ? `Assigned Branches: ${branches.map((b) => `${b.name} (${b.code})`).join(', ')}`
              : `${overview?.department || 'Recruitment'} • Team: ${overview?.team || 'All Teams'}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {branches.length > 0 && (
            <>
              <Link to="/employer/job-approvals" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">
                Review &amp; Approve Vacancies
              </Link>
              <Link to="/employer/applications" className="rounded-xl border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55]">
                Branch Applications
              </Link>
            </>
          )}
          <Link to="/internal/reports" className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-semibold text-[#151515]">
            Team Reports
          </Link>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{c.label}</p>
            <p className="mt-2 font-serif text-2xl font-bold text-[#151515]">{c.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HrManagerRecruitmentView() {
  const [clients, setClients] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [tab, setTab] = useState<'vacancies' | 'pipeline' | 'clients'>('vacancies');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.allSettled([
      employerApi.get('/recruitment/clients'),
      employerApi.get('/recruitment/requests'),
      employerApi.get('/recruitment/requirements'),
      employerApi.get('/recruitment/submissions'),
      employerApi.get('/hrms/employees'),
    ]).then(([c, r, v, s, e]) => {
      if (c.status === 'fulfilled') setClients(c.value.data?.data ?? []);
      if (r.status === 'fulfilled') setRequests(r.value.data?.data ?? []);
      if (v.status === 'fulfilled') setVacancies(v.value.data?.data ?? []);
      if (s.status === 'fulfilled') setSubmissions(s.value.data?.data ?? []);
      if (e.status === 'fulfilled') setEmployees(e.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const convertToVacancy = async (reqId: string) => {
    if (clients.length === 0) {
      setError('Create or assign a Managed Client first.');
      return;
    }
    try {
      await employerApi.post(`/recruitment/requests/${reqId}/convert`, {
        clientId: clients[0]._id,
      });
      setFeedback('Converted request to active vacancy.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to convert request.');
    }
  };

  const reassignVacancy = async (vacancyId: string, recruiterUserId: string) => {
    if (!recruiterUserId) return;
    try {
      await employerApi.patch(`/recruitment/requirements/${vacancyId}/assign`, {
        assignedRecruiterId: recruiterUserId,
        reason: 'Reassigned by HR Manager',
      });
      setFeedback('Vacancy reassigned.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not reassign vacancy.');
    }
  };

  const updateVacancyStatus = async (vacancyId: string, status: 'open' | 'on_hold' | 'filled' | 'cancelled') => {
    try {
      await employerApi.patch(`/recruitment/requirements/${vacancyId}/status`, { status });
      setFeedback(`Vacancy marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update vacancy status.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Client, Vacancy &amp; Pipeline Management</h1>
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'vacancies', label: `Vacancies (${vacancies.length}) & Requests (${requests.length})` },
          { key: 'pipeline', label: `Pipeline (${submissions.length})` },
          { key: 'clients', label: `Assigned Clients (${clients.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.key ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      {tab === 'vacancies' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2">
            <h2 className="font-serif text-lg font-bold">Managed Recruitment Requests</h2>
            {requests.map((r) => (
              <div key={r._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-2 text-xs last:border-0">
                <span>{r.jobTitle} ({r.companyId?.name}) — {r.status}</span>
                <button onClick={() => convertToVacancy(r._id)} className="rounded-lg bg-[#079B55] px-3 py-1 text-white">
                  Create Vacancy
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
            <h2 className="font-serif text-lg font-bold">Active Vacancies &amp; Assignment</h2>
            {vacancies.map((v) => (
              <div key={v._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6E3] pb-2 text-xs last:border-0">
                <div>
                  <p className="font-semibold text-sm">{v.title}</p>
                  <p className="text-[#5C6460]">
                    {v.clientId?.companyName} • {v.location} • Assigned: {v.assignedRecruiterId?.fullName || 'Unassigned'} • Status: <strong>{v.status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    defaultValue=""
                    onChange={(e) => reassignVacancy(v._id, e.target.value)}
                    className="rounded-lg border border-[#E2E6E3] px-2 py-1"
                  >
                    <option value="">Assign Recruiter...</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp.userId?._id}>
                        {emp.userId?.fullName} ({emp.designation})
                      </option>
                    ))}
                  </select>
                  <button onClick={() => updateVacancyStatus(v._id, 'on_hold')} className="rounded-lg border px-2 py-1">Hold</button>
                  <button onClick={() => updateVacancyStatus(v._id, 'filled')} className="rounded-lg border border-[#079B55] px-2 py-1 text-[#079B55]">Mark Filled</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pipeline' && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
          {submissions.map((s) => (
            <div key={s._id} className="flex justify-between border-b border-[#E2E6E3] pb-2 last:border-0">
              <div>
                <p className="font-semibold text-sm">{s.candidateId?.fullName || 'Candidate'}</p>
                <p className="text-[#5C6460]">
                  {s.requirementId?.title} • History entries: {s.stageHistory?.length ?? 0}
                </p>
              </div>
              <span className="rounded-full bg-[#E6F5ED] px-3 py-1 font-semibold capitalize text-[#056B3C]">
                {s.stage}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'clients' && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
          {clients.map((c) => (
            <div key={c._id} className="flex justify-between border-b border-[#E2E6E3] pb-2 last:border-0">
              <span>{c.companyName} — {c.contactName} ({c.contactEmail})</span>
              <span className="capitalize font-semibold">{c.agreementStatus} ({c.feePercentage ?? 8.33}%)</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HrManagerTeamTasksView() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([employerApi.get('/hrms/employees'), employerApi.get('/hrms/tasks')])
      .then(([e, t]) => {
        setEmployees(e.data?.data ?? []);
        setTasks(t.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await employerApi.post('/hrms/tasks', { title, assignedTo, priority: 'medium' });
      setFeedback('Task assigned.');
      setTitle('');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to assign task.');
    }
  };

  const reassignTask = async (taskId: string, newUserId: string) => {
    if (!newUserId) return;
    try {
      await employerApi.patch(`/hrms/tasks/${taskId}/assign`, { assignedTo: newUserId });
      setFeedback('Task reassigned.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to reassign task.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Team &amp; Task Allocation</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <form onSubmit={createTask} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3">
        <input required placeholder="Task Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <select required value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
          <option value="">Select Team Member...</option>
          {employees.map((e) => (
            <option key={e._id} value={e.userId?._id}>
              {e.userId?.fullName} ({e.designation})
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Assign Task</button>
      </form>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
        {tasks.map((t) => (
          <div key={t._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6E3] pb-2 last:border-0">
            <span>
              <strong>{t.title}</strong> — Assigned to: {t.assignedTo?.fullName || '—'} • Status: {t.status}
            </span>
            <select defaultValue="" onChange={(e) => reassignTask(t._id, e.target.value)} className="rounded-lg border border-[#E2E6E3] px-2 py-1">
              <option value="">Reassign...</option>
              {employees.map((e) => (
                <option key={e._id} value={e.userId?._id}>{e.userId?.fullName}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HrManagerReportsView() {
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    employerApi.get('/recruitment/management/team-report').then((res) => setReport(res.data?.data ?? null)).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Team Performance &amp; Conversion Reports</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 text-xs space-y-1">
          <p className="font-semibold text-sm">Vacancy Progress</p>
          <p>Open: {report?.vacancyProgress?.openVacancies ?? 0}</p>
          <p>Filled: {report?.vacancyProgress?.filledVacancies ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 text-xs space-y-1">
          <p className="font-semibold text-sm">Follow-up Completion</p>
          <p>Total Tasks: {report?.followUpCompletion?.totalTasks ?? 0}</p>
          <p>Completed: {report?.followUpCompletion?.completedTasks ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 text-xs space-y-1">
          <p className="font-semibold text-sm">Conversion &amp; Placements</p>
          <p>Submission Rate: {report?.sourcingAndConversion?.submissionRatePercent ?? 0}%</p>
          <p>Interview Conversion: {report?.sourcingAndConversion?.interviewConversionPercent ?? 0}%</p>
          <p>Closed Placements: {report?.sourcingAndConversion?.placementsClosed ?? 0}</p>
        </div>
      </div>
    </div>
  );
}
