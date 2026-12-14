import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { INTERNAL_ROLES, PERMISSIONS, hasPermission } from '@essprout/permissions';
import { RECRUITMENT_STAGE_TRANSITIONS } from '@essprout/constants';
import { formatDate, formatDateTimeIST, formatINR } from '@essprout/utils';
import type { RecruitmentPipelineStage } from '@essprout/types';
import './globals.css';
import { clearSession, getStoredUser, internalApi, setSession } from './lib/api';

function InternalLogin() {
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
      const { data } = await internalApi.post('/auth/login', { email, password });
      if (data.success && data.data) {
        const role = data.data.user.role;
        if (!INTERNAL_ROLES.includes(role) && role !== 'super_admin') {
          setError('Internal operations role required.');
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
        <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
          ESSPROUT Internal Operations
        </span>
        <h1 className="mt-1 font-serif text-2xl font-bold">Internal HR &amp; Recruitment Sign In</h1>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="email"
            required
            placeholder="Internal Email"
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

function InternalWorkspace() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [tab, setTab] = useState<'pipeline' | 'counselling' | 'screening' | 'clients' | 'hrms' | 'offers'>('pipeline');
  const [submissions, setSubmissions] = useState<
    Array<{
      _id: string;
      stage: RecruitmentPipelineStage;
      contactAttempts?: number;
      lastOutcome?: string;
      candidateId?: { _id?: string; fullName: string; email: string };
      clientId?: { companyName: string };
      requirementId?: { title: string };
    }>
  >([]);
  const [mgmtOverview, setMgmtOverview] = useState<{
    department: string;
    team: string;
    openVacancies: number;
    overdueFollowUps: number;
    pendingDuplicates: number;
    submittedCount: number;
  } | null>(null);
  const [clients, setClients] = useState<Array<{ _id: string; companyName: string; location: string; agreementStatus: string }>>([]);
  const [counselling, setCounselling] = useState<Array<{ _id: string; notes: string; outcome: string; candidateId?: { fullName: string } }>>([]);
  const [screening, setScreening] = useState<Array<{ _id: string; remarks: string; passed: boolean; skillsScore: number; candidateId?: { fullName: string } }>>([]);
  const [offers, setOffers] = useState<Array<{ _id: string; hiringChannel?: string; offeredCTCINR: number; joiningDate: string; status: string; candidateId?: { fullName: string }; clientId?: { companyName: string }; companyId?: { name: string } }>>([]);
  const [placements, setPlacements] = useState<Array<{ _id: string; hiringChannel: string; status: string; joiningConfirmedByCandidate: boolean; financeBillingTriggered: boolean; candidateId?: { fullName: string } }>>([]);
  const [attendance, setAttendance] = useState<Array<{ _id: string; dateKey: string; checkInAt: string; checkOutAt?: string }>>([]);
  const [leaves, setLeaves] = useState<Array<{ _id: string; leaveType: string; startDate: string; endDate: string; status: string }>>([]);
  const [tasks, setTasks] = useState<Array<{ _id: string; title: string; priority: string; status: string }>>([]);
  const [liveKpis, setLiveKpis] = useState<{ metrics: Record<string, number> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [subRes, cliRes, counRes, scrRes, offRes, plRes, attRes, lvRes, tskRes, kpiRes, mgmtRes] = await Promise.all([
        internalApi.get('/recruitment/submissions').catch(() => null),
        internalApi.get('/recruitment/clients').catch(() => null),
        internalApi.get('/recruitment/counselling').catch(() => null),
        internalApi.get('/recruitment/screening').catch(() => null),
        internalApi.get('/offers/internal').catch(() => null),
        internalApi.get('/placements').catch(() => null),
        internalApi.get('/hrms/attendance/me').catch(() => null),
        internalApi.get('/hrms/leaves').catch(() => null),
        internalApi.get('/hrms/tasks').catch(() => null),
        internalApi.get('/hrms/performance/live').catch(() => null),
        internalApi.get('/recruitment/management/overview').catch(() => null),
      ]);
      setSubmissions(subRes?.data?.data ?? []);
      setClients(cliRes?.data?.data ?? []);
      setCounselling(counRes?.data?.data ?? []);
      setScreening(scrRes?.data?.data ?? []);
      setOffers(offRes?.data?.data ?? []);
      setPlacements(plRes?.data?.data ?? []);
      setAttendance(attRes?.data?.data ?? []);
      setLeaves(lvRes?.data?.data ?? []);
      setTasks(tskRes?.data?.data ?? []);
      setLiveKpis(kpiRes?.data?.data ?? null);
      setMgmtOverview(mgmtRes?.data?.data ?? null);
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

  async function advanceStage(id: string, nextStage: RecruitmentPipelineStage) {
    setFeedback(null);
    try {
      await internalApi.patch(`/recruitment/submissions/${id}/stage`, { stage: nextStage });
      setFeedback(`Submission moved to ${nextStage}.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Invalid stage transition'
      );
    }
  }

  async function handleAttendance(action: 'check-in' | 'check-out') {
    setFeedback(null);
    try {
      const { data } = await internalApi.post(`/hrms/attendance/${action}`);
      setFeedback(data.message);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Attendance action failed'
      );
    }
  }

  const allSections = [
    { key: 'pipeline', name: 'Recruitment Pipeline', perm: PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE },
    { key: 'counselling', name: 'Counselling Queue', perm: PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE },
    { key: 'screening', name: 'Screening & Verification', perm: PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE },
    { key: 'clients', name: 'Client CRM & Managed Recruitment', perm: PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE },
    { key: 'hrms', name: 'HRMS & Attendance', perm: null },
    { key: 'offers', name: 'Placement & Offers', perm: PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE },
  ] as const;
  const sections = allSections.filter((s) => !s.perm || (user && hasPermission(user.role, s.perm)));

  return (
    <div className="min-h-screen bg-[#F7F8F6] p-6 text-[#151515] md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Internal Operations ({user?.role})
            </span>
            <h1 className="mt-1 font-serif text-3xl font-bold">
              Unified Internal HR &amp; Recruitment Portal
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              clearSession();
              navigate('/login');
            }}
            className="rounded-lg border border-[#E2E6E3] bg-white px-4 py-2 text-sm font-medium"
          >
            Logout
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {sections.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setTab(s.key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                tab === s.key ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {feedback}
          </div>
        )}

        {mgmtOverview && (
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 text-xs">
              <p className="text-[#5C6460]">Scope</p>
              <p className="mt-1 font-bold">{mgmtOverview.department} • {mgmtOverview.team}</p>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 text-xs">
              <p className="text-[#5C6460]">Open Vacancies</p>
              <p className="mt-1 text-lg font-bold">{mgmtOverview.openVacancies}</p>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 text-xs">
              <p className="text-[#5C6460]">Overdue Follow-ups</p>
              <p className="mt-1 text-lg font-bold text-amber-700">{mgmtOverview.overdueFollowUps}</p>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 text-xs">
              <p className="text-[#5C6460]">Employer Submissions</p>
              <p className="mt-1 text-lg font-bold text-[#079B55]">{mgmtOverview.submittedCount}</p>
            </div>
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-[#5C6460]">Loading operations data...</p>
        ) : (
          <div className="mt-6 rounded-2xl border border-[#E2E6E3] bg-white p-6">
            {tab === 'pipeline' && (
              <div>
                <h2 className="font-serif text-xl font-bold">Managed Recruitment Pipeline</h2>
                {submissions.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No active candidate submissions.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {submissions.map((s) => {
                      const nextStages = RECRUITMENT_STAGE_TRANSITIONS[s.stage] ?? [];
                      return (
                        <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4">
                          <div>
                            <p className="font-semibold">{s.candidateId?.fullName || 'Candidate'}</p>
                            <p className="text-xs text-[#5C6460]">
                              {s.clientId?.companyName} • {s.requirementId?.title} • Stage:{' '}
                              <strong className="capitalize text-[#079B55]">{s.stage.replace('_', ' ')}</strong>
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {nextStages.map((ns) => (
                              <button
                                key={ns}
                                type="button"
                                onClick={() => advanceStage(s._id, ns)}
                                className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                              >
                                Move → {ns.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'counselling' && (
              <div>
                <h2 className="font-serif text-xl font-bold">Counselling Queue</h2>
                {counselling.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No counselling sessions logged.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {counselling.map((c) => (
                      <div key={c._id} className="rounded-xl border border-[#E2E6E3] p-4">
                        <p className="font-semibold">{c.candidateId?.fullName}</p>
                        <p className="text-xs text-[#5C6460]">{c.notes} • Outcome: {c.outcome}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'screening' && (
              <div>
                <h2 className="font-serif text-xl font-bold">Screening &amp; Verification</h2>
                {screening.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No screening reviews yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {screening.map((r) => (
                      <div key={r._id} className="rounded-xl border border-[#E2E6E3] p-4">
                        <p className="font-semibold">
                          {r.candidateId?.fullName} — Score: {r.skillsScore}/10 ({r.passed ? 'Passed' : 'Hold'})
                        </p>
                        <p className="text-xs text-[#5C6460]">{r.remarks}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'clients' && (
              <div>
                <h2 className="font-serif text-xl font-bold">Managed Recruitment Clients</h2>
                {clients.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No managed clients onboarded yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {clients.map((c) => (
                      <div key={c._id} className="rounded-xl border border-[#E2E6E3] p-4">
                        <p className="font-semibold">{c.companyName}</p>
                        <p className="text-xs text-[#5C6460]">{c.location} • Agreement: {c.agreementStatus}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'hrms' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-xl font-bold">HRMS Attendance &amp; Leaves (IST)</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAttendance('check-in')}
                      className="rounded-lg bg-[#079B55] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Check In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAttendance('check-out')}
                      className="rounded-lg border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55]"
                    >
                      Check Out
                    </button>
                  </div>
                </div>
                {attendance.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No attendance records yet.</p>
                ) : (
                  <div className="space-y-2">
                    {attendance.map((a) => (
                      <div key={a._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                        <span>{a.dateKey}</span>
                        <span>
                          In: {formatDateTimeIST(a.checkInAt)}
                          {a.checkOutAt ? ` • Out: ${formatDateTimeIST(a.checkOutAt)}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <h3 className="font-semibold">Leave Requests</h3>
                {leaves.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No leave requests.</p>
                ) : (
                  <div className="space-y-2">
                    {leaves.map((l) => (
                      <div key={l._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                        <span className="capitalize">{l.leaveType} ({formatDate(l.startDate)} – {formatDate(l.endDate)})</span>
                        <span className="font-semibold capitalize">{l.status}</span>
                      </div>
                    ))}
                  </div>
                )}
                <h3 className="font-semibold">Assigned Tasks</h3>
                {tasks.length === 0 ? (
                  <p className="text-sm text-[#5C6460]">No tasks assigned.</p>
                ) : (
                  <div className="space-y-2">
                    {tasks.map((t) => (
                      <div key={t._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                        <span>{t.title} ({t.priority})</span>
                        <span className="font-semibold capitalize">{t.status.replace('_', ' ')}</span>
                      </div>
                    ))}
                  </div>
                )}
                {liveKpis && (
                  <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs">
                    <p className="font-semibold text-[#056B3C]">Live Role KPIs (from real events)</p>
                    <p className="mt-1 text-[#5C6460]">
                      Submissions: {liveKpis.metrics.submissionsCreated ?? 0} • Progressed: {liveKpis.metrics.submissionsProgressed ?? 0} • Counselling: {liveKpis.metrics.counsellingSessions ?? 0} • Screening: {liveKpis.metrics.screeningReviews ?? 0} • Tasks Done: {liveKpis.metrics.tasksCompleted ?? 0}
                    </p>
                  </div>
                )}
              </div>
            )}

            {tab === 'offers' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-xl font-bold">Offers (Direct &amp; Managed)</h2>
                  {offers.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5C6460]">No offers released yet.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {offers.map((o) => (
                        <div key={o._id} className="flex justify-between rounded-xl border border-[#E2E6E3] p-4">
                          <div>
                            <p className="font-semibold">
                              {o.candidateId?.fullName} → {o.companyId?.name || o.clientId?.companyName} ({o.hiringChannel || 'managed'})
                            </p>
                            <p className="text-xs text-[#5C6460]">
                              Joining: {formatDate(o.joiningDate)} • Status: {o.status}
                            </p>
                          </div>
                          <span className="font-bold text-[#056B3C]">{formatINR(o.offeredCTCINR)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="font-serif text-xl font-bold">Placements &amp; Closure Gate</h2>
                  {placements.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5C6460]">No placements tracked yet.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {placements.map((p) => (
                        <div key={p._id} className="flex justify-between rounded-xl border border-[#E2E6E3] p-4 text-xs">
                          <div>
                            <p className="font-semibold">{p.candidateId?.fullName} ({p.hiringChannel})</p>
                            <p className="text-[#5C6460]">
                              Status: {p.status} • Candidate Confirmed: {p.joiningConfirmedByCandidate ? 'Yes' : 'No'} • Billing Triggered: {p.financeBillingTriggered ? 'Yes' : 'No'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<InternalLogin />} />
        <Route path="*" element={<InternalWorkspace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
