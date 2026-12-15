import React, { useEffect, useState } from 'react';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { employerApi } from '../lib/api';

export function JobPostingsView({ canApprove }: { canApprove: boolean }) {
  const [jobs, setJobs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: '',
    category: 'Engineering',
    description: '',
    skillsText: '',
    qualification: 'B.Tech',
    experienceMin: 1,
    experienceMax: 5,
    salaryMin: 600000,
    salaryMax: 1200000,
    location: 'Bengaluru',
    jobType: 'Full-Time',
    workMode: 'On-site',
    branchId: '',
    status: 'pending_approval',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([
      employerApi.get('/jobs/company'),
      employerApi.get('/companies/branches'),
    ])
      .then(([jRes, bRes]) => {
        setJobs(jRes.data?.data ?? []);
        const branchList = bRes.data?.data ?? [];
        setBranches(branchList);
        if (branchList.length === 1) {
          setForm((prev) => (prev.branchId ? prev : { ...prev, branchId: branchList[0]._id }));
        }
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load company jobs.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await employerApi.post('/jobs', {
        ...form,
        branchId: form.branchId || undefined,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceMin: Number(form.experienceMin),
        experienceMax: Number(form.experienceMax),
        salaryMin: Number(form.salaryMin),
        salaryMax: Number(form.salaryMax),
      });
      setFeedback('Vacancy saved.');
      setForm((prev) => ({ ...prev, title: '', description: '', skillsText: '' }));
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save vacancy.');
    }
  };

  const handleSubmitForApproval = async (jobId: string) => {
    setError('');
    setFeedback('');
    try {
      await employerApi.patch(`/jobs/${jobId}/submit`);
      setFeedback('Vacancy submitted to HR Manager for approval.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit vacancy.');
    }
  };

  const handleDecision = async (
    jobId: string,
    action: 'submit' | 'approve' | 'publish' | 'reject' | 'pause' | 'close',
    approveOnly = false
  ) => {
    const reason =
      action === 'reject'
        ? window.prompt('Rejection remarks (required):') || 'Changes requested'
        : ['approve', 'publish'].includes(action)
          ? window.prompt('Approval remarks (optional):') || undefined
          : undefined;
    try {
      await employerApi.patch(`/jobs/${jobId}/decision`, { action, reason, approveOnly });
      setFeedback(`Vacancy updated (${action}${approveOnly ? ' only' : ''}).`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || `Failed to ${action} vacancy.`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold">Branch Vacancies &amp; Approval Workflow</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Create branch-linked vacancies, submit for HR Manager approval, and publish approved openings.
        </p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3">
        <input required placeholder="Job Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Skills (comma separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
          <option value="On-site">On-site</option>
          <option value="Hybrid">Hybrid</option>
          <option value="Remote">Remote</option>
        </select>
        {branches.length > 0 && (
          <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
            <option value="">Select Branch...</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        )}
        <textarea required rows={2} placeholder="Job description (min 20 chars)..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm ${branches.length > 0 ? 'sm:col-span-1' : 'sm:col-span-2'}`} />
        <div className="flex flex-col justify-between gap-2">
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
            <option value="draft">Save as Draft</option>
            <option value="pending_approval">Submit for Approval</option>
            {canApprove && <option value="approved">Create as Approved</option>}
            {canApprove && <option value="published">Create &amp; Publish</option>}
          </select>
          <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Save Vacancy</button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        {jobs.length === 0 ? (
          <p className="text-xs text-[#5C6460]">No vacancies found for your branch scope.</p>
        ) : (
          jobs.map((j) => (
            <div key={j._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6E3] pb-3 last:border-0">
              <div>
                <p className="font-semibold">
                  {j.title}{' '}
                  {j.branchId?.name && (
                    <span className="ml-1 rounded-full bg-[#E6F5ED] px-2 py-0.5 text-[11px] font-medium text-[#056B3C]">
                      {j.branchId.name}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#5C6460]">
                  {j.category} • {j.location} • {j.workMode} • Status:{' '}
                  <strong className="capitalize">{j.status.replace('_', ' ')}</strong>
                  {j.createdBy?.fullName ? ` • By ${j.createdBy.fullName}` : ''}
                  {j.approvalRemarks ? ` • Remarks: "${j.approvalRemarks}"` : ''}
                  {!j.approvalRemarks && j.rejectionReason ? ` • Reason: "${j.rejectionReason}"` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {['draft', 'rejected'].includes(j.status) && (
                  <button onClick={() => handleSubmitForApproval(j._id)} className="rounded-lg border border-[#079B55] px-3 py-1 text-[#079B55]">
                    Submit for Approval
                  </button>
                )}
                {canApprove && j.status === 'pending_approval' && (
                  <>
                    <button onClick={() => handleDecision(j._id, 'approve', true)} className="rounded-lg border border-[#079B55] px-3 py-1 text-[#079B55]">
                      Approve
                    </button>
                    <button onClick={() => handleDecision(j._id, 'approve', false)} className="rounded-lg bg-[#079B55] px-3 py-1 text-white">
                      Approve &amp; Publish
                    </button>
                    <button onClick={() => handleDecision(j._id, 'reject')} className="rounded-lg border border-red-300 px-3 py-1 text-red-700">
                      Reject
                    </button>
                  </>
                )}
                {canApprove && ['approved', 'paused'].includes(j.status) && (
                  <button onClick={() => handleDecision(j._id, 'publish')} className="rounded-lg bg-[#079B55] px-3 py-1 text-white">
                    Publish
                  </button>
                )}
                {canApprove && j.status === 'published' && (
                  <button onClick={() => handleDecision(j._id, 'pause')} className="rounded-lg border border-[#E2E6E3] px-3 py-1">
                    Pause
                  </button>
                )}
                {canApprove && ['published', 'paused', 'approved'].includes(j.status) && (
                  <button onClick={() => handleDecision(j._id, 'close')} className="rounded-lg border border-[#E2E6E3] px-3 py-1">
                    Close
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ApplicationsView() {
  const [apps, setApps] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    employerApi
      .get('/applications/company')
      .then((res) => setApps(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load applications.'));
  };

  useEffect(() => {
    load();
  }, []);

  const viewCandidate = async (appId: string) => {
    try {
      const { data } = await employerApi.get(`/applications/${appId}/candidate-profile`);
      setSelected(data.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not load candidate profile.');
    }
  };

  const updateStatus = async (appId: string, status: 'shortlisted' | 'rejected' | 'selected') => {
    const reason = window.prompt(`Notes / feedback for ${status}:`) || `Marked ${status}`;
    try {
      await employerApi.patch(`/applications/${appId}/status`, { status, reason });
      setFeedback(`Applicant marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update application status.');
    }
  };

  const scheduleInterview = async (appId: string) => {
    const scheduledAt = new Date(Date.now() + 86400000).toISOString();
    try {
      await employerApi.post('/interviews', { applicationId: appId, scheduledAt, mode: 'online' });
      setFeedback('Interview scheduled.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to schedule interview.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Candidate Applications</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        {apps.length === 0 ? (
          <p className="text-xs text-[#5C6460]">No applications received yet.</p>
        ) : (
          apps.map((a) => (
            <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6E3] pb-3 last:border-0">
              <div>
                <p className="font-semibold">{a.candidateId?.fullName} — {a.jobId?.title}</p>
                <p className="text-xs text-[#5C6460]">Status: <strong className="capitalize">{a.status.replace('_', ' ')}</strong></p>
              </div>
              <div className="space-x-2 text-xs">
                <button onClick={() => viewCandidate(a._id)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Profile &amp; Resume</button>
                <button onClick={() => updateStatus(a._id, 'shortlisted')} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-[#079B55]">Shortlist</button>
                <button onClick={() => scheduleInterview(a._id)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Schedule Interview</button>
                <button onClick={() => updateStatus(a._id, 'selected')} className="rounded-lg bg-[#079B55] px-2.5 py-1 text-white">Select</button>
                <button onClick={() => updateStatus(a._id, 'rejected')} className="rounded-lg border border-red-300 px-2.5 py-1 text-red-700">Reject</button>
              </div>
            </div>
          ))
        )}
      </div>

      {selected && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
          <div className="flex justify-between">
            <h2 className="font-serif text-lg font-bold">{selected.application?.candidateId?.fullName}</h2>
            <button onClick={() => setSelected(null)} className="text-[#5C6460]">Close</button>
          </div>
          <p>Headline: {selected.profile?.headline || '—'} • Exp: {selected.profile?.experienceYears ?? 0} yrs</p>
          <p>Skills: {(selected.profile?.skills ?? []).join(', ') || '—'}</p>
          {selected.resumeSignedUrl?.url && (
            <a href={selected.resumeSignedUrl.url} target="_blank" rel="noreferrer" className="inline-block font-semibold text-[#079B55] underline">
              Download Resume (Signed URL)
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function InterviewsOutcomesView() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [placements, setPlacements] = useState<any[]>([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.allSettled([
      employerApi.get('/interviews/company'),
      employerApi.get('/offers/company'),
      employerApi.get('/placements'),
    ]).then(([i, o, p]) => {
      if (i.status === 'fulfilled') setInterviews(i.value.data?.data ?? []);
      if (o.status === 'fulfilled') setOffers(o.value.data?.data ?? []);
      if (p.status === 'fulfilled') setPlacements(p.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const updateInterview = async (id: string, status: 'completed' | 'rescheduled' | 'cancelled') => {
    setError('');
    try {
      await employerApi.patch(`/interviews/${id}`, {
        status,
        ...(status === 'rescheduled' ? { scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString() } : {}),
      });
      setFeedback(`Interview marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update interview.');
    }
  };

  const remindInterview = async (id: string) => {
    try {
      await employerApi.post(`/interviews/${id}/remind`);
      setFeedback('Reminder sent to candidate.');
    } catch {
      setError('Could not send reminder.');
    }
  };

  const verifyJoining = async (placementId: string) => {
    const evidence = window.prompt('Enter joining verification evidence / HR confirmation:');
    if (!evidence) return;
    try {
      await employerApi.patch(`/placements/${placementId}/verify-joining`, { evidence });
      setFeedback('Joining verified.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to verify joining.');
    }
  };

  const closePlacement = async (placementId: string) => {
    try {
      await employerApi.patch(`/placements/${placementId}/close`);
      setFeedback('Placement closed.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Placement closure blocked until candidate & employer verification are complete.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Interviews, Offers &amp; Placements</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Interviews ({interviews.length})</h2>
          <div className="mt-3 space-y-3 text-xs">
            {interviews.map((i) => (
              <div key={i._id} className="space-y-1.5 border-b border-[#E2E6E3] pb-2">
                <p className="font-semibold">{i.candidateId?.fullName} ({i.jobId?.title || i.requirementId?.title})</p>
                <p className="text-[#5C6460]">{formatDateTimeIST(i.scheduledAt)} • {i.status}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => remindInterview(i._id)} className="rounded border px-2 py-0.5">Remind</button>
                  <button onClick={() => updateInterview(i._id, 'completed')} className="rounded border border-[#079B55] px-2 py-0.5 text-[#079B55]">Complete</button>
                  <button onClick={() => updateInterview(i._id, 'rescheduled')} className="rounded border px-2 py-0.5">Reschedule</button>
                  <button onClick={() => updateInterview(i._id, 'cancelled')} className="rounded border border-red-300 px-2 py-0.5 text-red-700">Cancel</button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Offers ({offers.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {offers.map((o) => (
              <div key={o._id} className="border-b border-[#E2E6E3] pb-1.5">
                <p className="font-semibold">{formatINR(o.offeredCTCINR)}</p>
                <p className="text-[#5C6460]">Status: {o.status}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Placements ({placements.length})</h2>
          <div className="mt-3 space-y-3 text-xs">
            {placements.map((p) => (
              <div key={p._id} className="space-y-1.5 border-b border-[#E2E6E3] pb-2">
                <p className="font-semibold">{p.candidateId?.fullName || 'Candidate'}</p>
                <p className="text-[#5C6460]">Status: {p.status}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => verifyJoining(p._id)} className="rounded border border-[#079B55] px-2 py-0.5 text-[#079B55]">Verify Joining</button>
                  <button onClick={() => closePlacement(p._id)} className="rounded bg-[#079B55] px-2 py-0.5 text-white">Close</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ManagedRequestsView() {
  const [requests, setRequests] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [form, setForm] = useState({
    jobTitle: '',
    headcount: 1,
    description: '',
    skillsText: '',
    qualifications: 'B.Tech',
    location: 'Bengaluru',
    workMode: 'On-site',
    priority: 'medium',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([
      employerApi.get('/companies/recruitment-requests'),
      employerApi.get('/companies/managed-submissions'),
    ])
      .then(([r, s]) => {
        setRequests(r.data?.data ?? []);
        setSubmissions(s.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await employerApi.post('/companies/recruitment-requests', {
        ...form,
        headcount: Number(form.headcount),
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setFeedback('Managed recruitment request submitted.');
      setForm({ ...form, jobTitle: '', description: '', skillsText: '' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit request.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Managed Recruitment Requests</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <form onSubmit={submitRequest} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3">
        <input required placeholder="Job Title" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="number" min={1} placeholder="Headcount" value={form.headcount} onChange={(e) => setForm({ ...form, headcount: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Skills (comma separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Qualifications" value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
          <option value="low">Low Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="high">High Priority</option>
          <option value="urgent">Urgent</option>
        </select>
        <textarea required rows={2} placeholder="Requirement description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
        <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Submit Request</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">My Requests ({requests.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {requests.map((r) => (
              <div key={r._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{r.jobTitle} (x{r.headcount})</span>
                <span className="capitalize font-semibold">{r.status.replace('_', ' ')} • Invoice: {r.invoiceStatus}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Authorized Candidate Submissions ({submissions.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {submissions.map((s) => (
              <div key={s._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{s.candidateId?.fullName} — {s.requirementId?.title}</span>
                <span className="capitalize font-semibold text-[#056B3C]">{s.stage}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
