import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTimeIST } from '@essprout/utils';
import { employerApi } from '../lib/api';

export function HrStaffDashboardView() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    employerApi
      .get('/recruitment/my-dashboard')
      .then((res) => setData(res.data?.data ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-[#5C6460]">Loading HR dashboard...</p>;

  const cards = [
    { label: 'Assigned Vacancies', value: data?.assignedVacancies ?? 0 },
    { label: 'Assigned Candidates', value: data?.assignedSubmissions ?? 0 },
    { label: 'Overdue Follow-ups', value: data?.overdueFollowUps ?? 0 },
    { label: 'Counselling Logged', value: data?.counsellingCount ?? 0 },
    { label: 'Screenings Completed', value: data?.screeningCount ?? 0 },
    { label: 'Upcoming Interviews', value: data?.upcomingInterviews ?? 0 },
    { label: 'Pending Tasks', value: data?.pendingTasks ?? 0 },
    {
      label: 'Monthly Placements Target',
      value: `${data?.achievedPlacements ?? 0} / ${data?.monthlyTargetPlacements ?? 2}`,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold">Internal HR Workspace</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Role-scoped dashboard for sourcing, counselling, consent, screening, and placements.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/internal/sourcing" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">
            Sourcing &amp; Follow-ups
          </Link>
          <Link to="/internal/counselling" className="rounded-xl border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55]">
            Counselling &amp; Screening
          </Link>
        </div>
      </div>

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

export function SourcingAndFollowupsView() {
  const [candidates, setCandidates] = useState<any[]>([]);
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [newCand, setNewCand] = useState({ fullName: '', email: '', phone: '' });
  const [selectedVacancyId, setSelectedVacancyId] = useState('');
  const [activityNote, setActivityNote] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([
      employerApi.get('/recruitment/candidates', { params: { q: q || undefined } }),
      employerApi.get('/recruitment/requirements'),
      employerApi.get('/recruitment/submissions'),
    ])
      .then(([c, v, s]) => {
        setCandidates(c.data?.data ?? []);
        const vList = v.data?.data ?? [];
        setVacancies(vList);
        if (vList.length > 0 && !selectedVacancyId) setSelectedVacancyId(vList[0]._id);
        setSubmissions(s.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await employerApi.post('/recruitment/candidates', newCand);
      setFeedback(`Candidate ${newCand.fullName} sourced.`);
      setNewCand({ fullName: '', email: '', phone: '' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create candidate.');
    }
  };

  const linkToVacancy = async (candidateId: string) => {
    if (!selectedVacancyId) {
      setError('Select an assigned vacancy first.');
      return;
    }
    setError('');
    try {
      await employerApi.post('/recruitment/submissions', {
        requirementId: selectedVacancyId,
        candidateId,
      });
      setFeedback('Candidate linked to vacancy.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not link candidate.');
    }
  };

  const logActivity = async (submissionId: string) => {
    try {
      await employerApi.post(`/recruitment/submissions/${submissionId}/activities`, {
        type: 'call',
        outcome: activityNote || 'Contacted candidate',
        nextFollowUpAt: new Date(Date.now() + 86400000).toISOString(),
      });
      setFeedback('Contact activity & follow-up logged.');
      setActivityNote('');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not log activity.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Candidate Sourcing &amp; Follow-ups</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <form onSubmit={handleCreateCandidate} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-4">
        <input required placeholder="Candidate Full Name" value={newCand.fullName} onChange={(e) => setNewCand({ ...newCand, fullName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="email" placeholder="Email" value={newCand.email} onChange={(e) => setNewCand({ ...newCand, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Phone (+91)" value={newCand.phone} onChange={(e) => setNewCand({ ...newCand, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Source Candidate (Dup Check)</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
          <h2 className="font-serif text-lg font-bold">Candidate Search &amp; Vacancy Linking</h2>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name/email/phone..." className="flex-1 rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-xs" />
            <button onClick={load} className="rounded-xl border px-3 py-1.5 text-xs">Search</button>
          </div>
          <select value={selectedVacancyId} onChange={(e) => setSelectedVacancyId(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs">
            <option value="">Select Assigned Vacancy...</option>
            {vacancies.map((v) => (
              <option key={v._id} value={v._id}>{v.title} ({v.location})</option>
            ))}
          </select>
          <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
            {candidates.map((c) => (
              <div key={c._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{c.fullName} ({c.email})</span>
                <button onClick={() => linkToVacancy(c._id)} className="rounded-lg border border-[#079B55] px-2.5 py-0.5 text-[#079B55]">Link</button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
          <h2 className="font-serif text-lg font-bold">Assigned Submissions &amp; Follow-up Queue ({submissions.length})</h2>
          <input value={activityNote} onChange={(e) => setActivityNote(e.target.value)} placeholder="Contact outcome note..." className="w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-xs" />
          <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
            {submissions.map((s) => (
              <div key={s._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-2">
                <div>
                  <p className="font-semibold">{s.candidateId?.fullName} — {s.requirementId?.title}</p>
                  <p className="text-[#5C6460]">Stage: {s.stage} • Attempts: {s.contactAttempts ?? 0}</p>
                </div>
                <button onClick={() => logActivity(s._id)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Log Call</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CounsellingAndScreeningView() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedSubId, setSelectedSubId] = useState('');
  const [consentCaptured, setConsentCaptured] = useState(true);
  const [consentPurpose, setConsentPurpose] = useState('Share profile with client employer');
  const [counsellingOutcome, setCounsellingOutcome] = useState('Interested');
  const [screeningOutcome, setScreeningOutcome] = useState<'Pass' | 'Fail' | 'Clarification Needed'>('Pass');
  const [screeningNotes, setScreeningNotes] = useState('Skills, experience, and location verified.');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    employerApi.get('/recruitment/submissions').then((res) => {
      const list = res.data?.data ?? [];
      setSubmissions(list);
      if (list.length > 0 && !selectedSubId) setSelectedSubId(list[0]._id);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const selectedSub = submissions.find((s) => s._id === selectedSubId);

  const saveCounsellingAndConsent = async () => {
    if (!selectedSub) return;
    setError('');
    try {
      await employerApi.post('/recruitment/counselling', {
        candidateId: selectedSub.candidateId?._id,
        submissionId: selectedSub._id,
        channel: 'phone',
        outcome: counsellingOutcome,
        candidateConsentCaptured: consentCaptured,
        consentPurpose,
        notes: 'Job terms communicated accurately.',
      });
      setFeedback('Counselling & candidate consent recorded.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to record counselling.');
    }
  };

  const saveScreening = async () => {
    if (!selectedSub) return;
    setError('');
    try {
      await employerApi.post('/recruitment/screening', {
        candidateId: selectedSub.candidateId?._id,
        submissionId: selectedSub._id,
        outcome: screeningOutcome,
        passed: screeningOutcome === 'Pass',
        remarks: screeningNotes,
        educationVerified: screeningOutcome === 'Pass',
        skillsVerified: screeningOutcome === 'Pass',
        locationVerified: screeningOutcome === 'Pass',
      });
      setFeedback('Screening review recorded.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save screening.');
    }
  };

  const submitToEmployer = async () => {
    if (!selectedSub) return;
    setError('');
    try {
      await employerApi.patch(`/recruitment/submissions/${selectedSub._id}/stage`, {
        stage: 'submitted',
        reason: 'Counselling, consent, and screening verified',
      });
      setFeedback('Candidate submitted to authorised employer!');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Submission blocked.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Counselling, Candidate Consent, Screening &amp; Submission</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        <label className="block text-xs font-semibold">Select Candidate Submission</label>
        <select value={selectedSubId} onChange={(e) => setSelectedSubId(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
          {submissions.map((s) => (
            <option key={s._id} value={s._id}>
              {s.candidateId?.fullName} — {s.requirementId?.title} ({s.stage})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">1. Counselling &amp; Explicit Consent</h2>
          <select value={counsellingOutcome} onChange={(e) => setCounsellingOutcome(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2">
            <option value="Interested">Interested</option>
            <option value="Not Interested">Not Interested</option>
            <option value="Unreachable">Unreachable</option>
            <option value="Follow-up">Follow-up</option>
          </select>
          <input value={consentPurpose} onChange={(e) => setConsentPurpose(e.target.value)} placeholder="Consent purpose" className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2" />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={consentCaptured} onChange={(e) => setConsentCaptured(e.target.checked)} />
            Explicit candidate consent captured for this vacancy/employer
          </label>
          <button onClick={saveCounsellingAndConsent} className="rounded-xl bg-[#079B55] px-4 py-2 font-semibold text-white">
            Save Counselling &amp; Consent
          </button>
        </div>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">2. Screening &amp; Employer Submission</h2>
          <select value={screeningOutcome} onChange={(e) => setScreeningOutcome(e.target.value as any)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2">
            <option value="Pass">Pass</option>
            <option value="Fail">Fail</option>
            <option value="Clarification Needed">Clarification Needed</option>
          </select>
          <textarea rows={2} value={screeningNotes} onChange={(e) => setScreeningNotes(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2" />
          <div className="flex gap-2">
            <button onClick={saveScreening} className="rounded-xl border border-[#079B55] px-4 py-2 font-semibold text-[#079B55]">
              Save Screening
            </button>
            <button onClick={submitToEmployer} className="rounded-xl bg-[#079B55] px-4 py-2 font-semibold text-white">
              Submit to Employer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AttendanceAndLeavesView() {
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [leaveReason, setLeaveReason] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([employerApi.get('/hrms/attendance/me'), employerApi.get('/hrms/leaves')])
      .then(([a, l]) => {
        setAttendance(a.data?.data ?? []);
        setLeaves(l.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const checkIn = async () => {
    setError('');
    try {
      await employerApi.post('/hrms/attendance/check-in');
      setFeedback('Checked in for today.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Check-in failed.');
    }
  };

  const checkOut = async () => {
    setError('');
    try {
      await employerApi.post('/hrms/attendance/check-out');
      setFeedback('Checked out for today.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Check-out failed.');
    }
  };

  const applyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const today = new Date().toISOString().slice(0, 10);
    await employerApi.post('/hrms/leaves', {
      leaveType: 'casual',
      startDate: today,
      endDate: today,
      reason: leaveReason,
    });
    setLeaveReason('');
    setFeedback('Leave request submitted.');
    load();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl font-bold">Attendance &amp; Leaves</h1>
        <div className="space-x-2">
          <button onClick={checkIn} className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Check In</button>
          <button onClick={checkOut} className="rounded-xl border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55]">Check Out</button>
        </div>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
          <h2 className="font-serif text-lg font-bold">Attendance History</h2>
          {attendance.slice(0, 7).map((a) => (
            <div key={a._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
              <span>{a.dateKey}</span>
              <span>In: {formatDateTimeIST(a.checkInAt)}</span>
            </div>
          ))}
        </div>

        <form onSubmit={applyLeave} className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">Request Leave ({leaves.length})</h2>
          <input required placeholder="Leave reason..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2" />
          <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 font-semibold text-white">Apply Casual Leave (Today)</button>
        </form>
      </div>
    </div>
  );
}
