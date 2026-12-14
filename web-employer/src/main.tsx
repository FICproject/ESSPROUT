import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { JOB_CATEGORIES, JOB_TYPES, WORK_MODES } from '@essprout/constants';
import { formatDate, formatDateTimeIST, formatINR } from '@essprout/utils';
import type { CompanySummary, JobSummary } from '@essprout/types';
import './globals.css';
import { clearSession, employerApi, getStoredUser, setSession } from './lib/api';

function EmployerLogin() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === 'register') {
        const { data } = await employerApi.post('/auth/register', {
          fullName,
          email,
          phone,
          password,
          role: 'company_owner',
          termsAccepted: true,
          privacyAccepted: true,
        });
        if (data.success) {
          setMessage('Company Owner registered! Please sign in.');
          setMode('login');
        }
      } else {
        const { data } = await employerApi.post('/auth/login', { email, password });
        if (data.success && data.data) {
          if (!['company_owner', 'employer_hr'].includes(data.data.user.role)) {
            setError('Only Employer Admin or Employer Recruiter accounts can access this portal.');
            return;
          }
          setSession(data.data);
          navigate('/');
        }
      }
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Authentication failed'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
          ESSPROUT Employer Portal
        </span>
        <h1 className="mt-1 font-serif text-2xl font-bold">
          {mode === 'login' ? 'Employer Sign In' : 'Register Employer Admin'}
        </h1>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
        {message && (
          <p className="mt-3 rounded-lg bg-[#E6F5ED] p-2.5 text-xs text-[#056B3C]">{message}</p>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {mode === 'register' && (
            <>
              <input
                required
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Indian Mobile (9876543210)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
              />
            </>
          )}
          <input
            type="email"
            required
            placeholder="Work Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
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
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Employer Admin'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          className="mt-4 w-full text-center text-xs font-semibold text-[#079B55]"
        >
          {mode === 'login' ? 'New Company? Register Employer Admin' : 'Already registered? Sign In'}
        </button>
      </div>
    </div>
  );
}

type EmployerTab =
  | 'overview'
  | 'company'
  | 'hr'
  | 'jobs'
  | 'approvals'
  | 'applications'
  | 'interviews'
  | 'managed'
  | 'billing'
  | 'support';

function EmployerWorkspace() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [tab, setTab] = useState<EmployerTab>('overview');
  const [company, setCompany] = useState<CompanySummary | null>(null);
  const [docs, setDocs] = useState<Array<{ _id: string; docType: string; fileName: string; status: string }>>([]);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [hrUsers, setHrUsers] = useState<Array<{ _id: string; fullName: string; email: string }>>([]);
  const [applications, setApplications] = useState<
    Array<{
      _id: string;
      status: string;
      candidateId?: { fullName: string; email: string };
      jobId?: { title: string };
    }>
  >([]);
  const [interviews, setInterviews] = useState<
    Array<{ _id: string; scheduledAt: string; mode: string; status: string; jobId?: { title: string }; candidateId?: { fullName: string } }>
  >([]);
  const [managedRequests, setManagedRequests] = useState<
    Array<{ _id: string; jobTitle: string; headcount: number; location: string; status: string; priority: string; invoiceStatus: string; createdAt: string }>
  >([]);
  const [managedSubmissions, setManagedSubmissions] = useState<
    Array<{ _id: string; stage: string; candidateId?: { fullName: string }; requirementId?: { title: string } }>
  >([]);
  const [payments, setPayments] = useState<Array<{ _id: string; invoiceNumber: string; amountINR: number; status: string; purpose: string }>>([]);
  const [employerInvoices, setEmployerInvoices] = useState<Array<{ _id: string; invoiceNumber: string; billingType: string; totalINR: number; paidINR: number; status: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ _id: string; subject: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [compForm, setCompForm] = useState({ name: '', email: '', phone: '', industry: 'IT & Software', location: '' });
  const [hrForm, setHrForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [jobForm, setJobForm] = useState({
    title: '',
    category: JOB_CATEGORIES[0] as string,
    description: '',
    skills: 'TypeScript, React',
    experienceMin: 1,
    experienceMax: 4,
    qualification: 'B.Tech / Any Graduate',
    salaryMin: 600000,
    salaryMax: 1200000,
    location: '',
    jobType: JOB_TYPES[0] as string,
    workMode: WORK_MODES[0] as string,
    classification: 'normal',
    status: 'pending_approval',
  });
  const [reqForm, setReqForm] = useState({
    jobTitle: '',
    headcount: 1,
    description: '',
    skills: 'React, Node.js',
    qualifications: 'B.Tech / MCA',
    location: 'Bengaluru',
    priority: 'high',
  });
  const [ticketForm, setTicketForm] = useState({ subject: '', message: '' });

  async function loadAll() {
    setLoading(true);
    try {
      const compRes = await employerApi.get('/companies/me').catch(() => null);
      if (compRes?.data?.success) {
        setCompany(compRes.data.data);
        const [docsRes, jobsRes, appsRes, intRes, reqRes, subRes, payRes, tktRes] = await Promise.all([
          employerApi.get('/companies/documents').catch(() => null),
          employerApi.get('/jobs/company').catch(() => null),
          employerApi.get('/applications/company').catch(() => null),
          employerApi.get('/interviews/company').catch(() => null),
          employerApi.get('/companies/recruitment-requests').catch(() => null),
          employerApi.get('/companies/managed-submissions').catch(() => null),
          employerApi.get('/payments/me').catch(() => null),
          employerApi.get('/companies/support-tickets').catch(() => null),
        ]);
        setDocs(docsRes?.data?.data ?? []);
        setJobs(jobsRes?.data?.data ?? []);
        setApplications(appsRes?.data?.data ?? []);
        setInterviews(intRes?.data?.data ?? []);
        setManagedRequests(reqRes?.data?.data ?? []);
        setManagedSubmissions(subRes?.data?.data ?? []);
        setPayments(payRes?.data?.data?.payments ?? []);
        setEmployerInvoices(payRes?.data?.data?.invoices ?? []);
        setTickets(tktRes?.data?.data ?? []);
        if (user?.role === 'company_owner') {
          const hrRes = await employerApi.get('/companies/hr-accounts').catch(() => null);
          setHrUsers(hrRes?.data?.data ?? []);
        }
      }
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

  async function handleRegisterCompany(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const { data } = await employerApi.post('/companies', compForm);
      if (data.success) {
        setFeedback('Company registered! Re-login to refresh company context.');
        loadAll();
      }
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Company registration failed'
      );
    }
  }

  async function handleUploadCompanyDoc(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback('Uploading verification document...');
    try {
      const { data } = await employerApi.post('/storage/signed-upload', {
        category: 'company_doc',
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size || 1024,
      });
      if (data?.data?.key) {
        await employerApi.post('/companies/documents', {
          docType: 'gst',
          fileName: file.name,
          s3Key: data.data.key,
        });
        setFeedback('Verification document attached for Super Admin review.');
        loadAll();
      }
    } catch {
      setFeedback('Could not attach verification document.');
    }
  }

  async function handleCreateHr(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await employerApi.post('/companies/hr-accounts', hrForm);
      setHrForm({ fullName: '', email: '', phone: '', password: '' });
      setFeedback('Employer Recruiter account created.');
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not create HR account'
      );
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await employerApi.post('/jobs', {
        ...jobForm,
        skills: jobForm.skills.split(',').map((s) => s.trim()).filter(Boolean),
        experienceMin: Number(jobForm.experienceMin),
        experienceMax: Number(jobForm.experienceMax),
        salaryMin: Number(jobForm.salaryMin),
        salaryMax: Number(jobForm.salaryMax),
      });
      setFeedback(
        jobForm.status === 'draft'
          ? 'Job saved as draft.'
          : 'Job submitted for Company Owner approval.'
      );
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not create job'
      );
    }
  }

  async function handleJobDecision(jobId: string, action: 'submit' | 'approve' | 'reject' | 'pause' | 'close') {
    setFeedback(null);
    try {
      await employerApi.patch(`/jobs/${jobId}/decision`, {
        action,
        reason: action === 'reject' ? 'Rejected by Company Owner' : undefined,
      });
      setFeedback(`Job action '${action}' completed.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Action failed'
      );
    }
  }

  async function handleAppStatus(appId: string, status: string) {
    try {
      await employerApi.patch(`/applications/${appId}/status`, {
        status,
        reason: status === 'rejected' ? 'Did not match role requirements' : 'Shortlisted by hiring team',
      });
      setFeedback(`Application moved to ${status}.`);
      loadAll();
    } catch (err: unknown) {
      setFeedback(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Action blocked'
      );
    }
  }

  async function handleSubmitManagedReq(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await employerApi.post('/companies/recruitment-requests', {
        ...reqForm,
        headcount: Number(reqForm.headcount),
        skills: reqForm.skills.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setReqForm({ jobTitle: '', headcount: 1, description: '', skills: 'React, Node.js', qualifications: 'B.Tech / MCA', location: 'Bengaluru', priority: 'high' });
      setFeedback('Managed recruitment request submitted to Essprout.');
      loadAll();
    } catch {
      setFeedback('Could not submit managed recruitment request.');
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    try {
      await employerApi.post('/companies/support-tickets', { ...ticketForm, category: 'other' });
      setTicketForm({ subject: '', message: '' });
      setFeedback('Support ticket submitted.');
      loadAll();
    } catch {
      setFeedback('Could not submit support ticket.');
    }
  }

  const allModules = [
    { key: 'company', name: 'Company Profile', desc: 'Verification status & documents.', ownerOnly: false },
    { key: 'hr', name: 'HR Team', desc: 'Manage Employer Recruiter accounts.', ownerOnly: true },
    { key: 'jobs', name: 'Post Vacancy', desc: 'Create draft or submit for approval.', ownerOnly: false },
    { key: 'approvals', name: 'Vacancies & Approvals', desc: 'Approve, pause, or close jobs.', ownerOnly: false },
    { key: 'applications', name: 'Applicants', desc: 'Company-scoped shortlist & reject.', ownerOnly: false },
    { key: 'interviews', name: 'Interviews', desc: 'Track interviews in IST.', ownerOnly: false },
    { key: 'managed', name: 'Managed Hiring Requests', desc: 'Request Essprout recruitment delivery.', ownerOnly: false },
    { key: 'billing', name: 'Invoices & Billing', desc: 'Employer subscriptions & invoices.', ownerOnly: true },
    { key: 'support', name: 'Support', desc: 'Raise employer support tickets.', ownerOnly: false },
  ] as const;
  const modules = allModules.filter((m) => !m.ownerOnly || user?.role === 'company_owner');

  const selectedCount = applications.filter((a) => a.status === 'selected').length;

  return (
    <div className="min-h-screen bg-[#F7F8F6] p-6 text-[#151515] md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Employer Portal ({user?.role})
            </span>
            <h1 className="mt-1 font-serif text-3xl font-bold">
              {company?.name || 'Company Owner & HR Workspace'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTab('jobs')}
              className="rounded-lg bg-[#079B55] px-4 py-2 text-sm font-semibold text-white hover:bg-[#056B3C]"
            >
              Post New Job
            </button>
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
        </div>

        {company && company.verificationStatus !== 'approved' && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Company Verification Status: <strong className="uppercase">{company.verificationStatus}</strong>. Publishing jobs and applicant shortlisting/rejection are locked until platform verification is approved.
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'overview' ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
            }`}
          >
            Overview
          </button>
          {modules.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setTab(m.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === m.key ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {feedback}
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-[#5C6460]">Loading employer workspace...</p>
        ) : (
          <div className="mt-6">
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                    <p className="text-xs text-[#5C6460]">Total Vacancies</p>
                    <p className="mt-1 text-2xl font-bold">{jobs.length}</p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                    <p className="text-xs text-[#5C6460]">Total Applicants</p>
                    <p className="mt-1 text-2xl font-bold">{applications.length}</p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                    <p className="text-xs text-[#5C6460]">Selected Candidates</p>
                    <p className="mt-1 text-2xl font-bold text-[#079B55]">{selectedCount}</p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                    <p className="text-xs text-[#5C6460]">Managed Requests</p>
                    <p className="mt-1 text-2xl font-bold">{managedRequests.length}</p>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {modules.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setTab(m.key)}
                      className="rounded-2xl border border-[#E2E6E3] bg-white p-6 text-left transition hover:border-[#079B55]"
                    >
                      <h2 className="text-base font-semibold">{m.name}</h2>
                      <p className="mt-1 text-xs text-[#5C6460]">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'company' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                {company ? (
                  <div className="space-y-4">
                    <div>
                      <h2 className="font-serif text-xl font-bold">{company.name}</h2>
                      <p className="mt-1 text-sm text-[#5C6460]">
                        {company.industry} • {company.location} • Verification:{' '}
                        <strong className="capitalize text-[#079B55]">{company.verificationStatus}</strong>
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium">Upload GST / Incorporation Document (Private S3)</label>
                      <input type="file" accept=".pdf,.png,.jpg" onChange={handleUploadCompanyDoc} className="mt-1 text-xs" />
                      {docs.length > 0 && (
                        <div className="mt-3 space-y-1 text-xs">
                          {docs.map((d) => (
                            <div key={d._id} className="rounded border border-[#E2E6E3] px-3 py-1.5">
                              {d.fileName} ({d.docType}) — {d.status}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleRegisterCompany} className="max-w-lg space-y-3">
                    <h2 className="font-serif text-xl font-bold">Register Your Company</h2>
                    <input required placeholder="Company Name" value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                    <input type="email" required placeholder="Company Email" value={compForm.email} onChange={(e) => setCompForm({ ...compForm, email: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                    <input required placeholder="Indian Phone" value={compForm.phone} onChange={(e) => setCompForm({ ...compForm, phone: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                    <input required placeholder="City (e.g., Bengaluru)" value={compForm.location} onChange={(e) => setCompForm({ ...compForm, location: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                    <button type="submit" className="rounded-lg bg-[#079B55] px-5 py-2 text-sm font-semibold text-white">Register Company</button>
                  </form>
                )}
              </div>
            )}

            {tab === 'hr' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleCreateHr} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Add Employer Recruiter</h2>
                  <input required placeholder="Full Name" value={hrForm.fullName} onChange={(e) => setHrForm({ ...hrForm, fullName: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <input type="email" required placeholder="Email" value={hrForm.email} onChange={(e) => setHrForm({ ...hrForm, email: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <input required placeholder="Indian Phone" value={hrForm.phone} onChange={(e) => setHrForm({ ...hrForm, phone: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <input type="password" required minLength={8} placeholder="Password" value={hrForm.password} onChange={(e) => setHrForm({ ...hrForm, password: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <button type="submit" className="rounded-lg bg-[#079B55] px-5 py-2 text-sm font-semibold text-white">Add HR User</button>
                </form>
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Company HR Team</h2>
                  {hrUsers.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No HR accounts yet.</p> : (
                    <div className="mt-3 space-y-2">{hrUsers.map((h) => (<div key={h._id} className="rounded-lg border border-[#E2E6E3] p-3 text-sm"><p className="font-semibold">{h.fullName}</p><p className="text-xs text-[#5C6460]">{h.email}</p></div>))}</div>
                  )}
                </div>
              </div>
            )}

            {tab === 'jobs' && (
              <form onSubmit={handleCreateJob} className="max-w-2xl space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Create Vacancy</h2>
                <input required placeholder="Job Title" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={jobForm.category} onChange={(e) => setJobForm({ ...jobForm, category: e.target.value })} className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm">{JOB_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}</select>
                  <input required placeholder="City" value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                </div>
                <textarea required minLength={20} rows={3} placeholder="Description" value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="Skills (comma separated)" value={jobForm.skills} onChange={(e) => setJobForm({ ...jobForm, skills: e.target.value })} className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <select value={jobForm.status} onChange={(e) => setJobForm({ ...jobForm, status: e.target.value })} className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm">
                    <option value="pending_approval">Submit for Approval</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>
                <button type="submit" className="rounded-lg bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white">Save Vacancy</button>
              </form>
            )}

            {tab === 'approvals' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Company Vacancies &amp; Approvals</h2>
                {jobs.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No vacancies yet.</p> : (
                  <div className="mt-4 space-y-3">
                    {jobs.map((j) => (
                      <div key={j._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4">
                        <div>
                          <p className="font-semibold">{j.title}</p>
                          <p className="text-xs text-[#5C6460]">{j.location} • {j.jobType} • Status: <strong className="capitalize">{j.status.replace('_', ' ')}</strong></p>
                        </div>
                        <div className="flex gap-2">
                          {j.status === 'draft' && (
                            <button type="button" onClick={() => handleJobDecision(j._id, 'submit')} className="rounded-lg border border-[#079B55] px-3 py-1 text-xs font-semibold text-[#079B55]">Submit</button>
                          )}
                          {user?.role === 'company_owner' && j.status === 'pending_approval' && (
                            <>
                              <button type="button" onClick={() => handleJobDecision(j._id, 'approve')} className="rounded-lg bg-[#079B55] px-3 py-1 text-xs font-semibold text-white">Approve &amp; Publish</button>
                              <button type="button" onClick={() => handleJobDecision(j._id, 'reject')} className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold text-red-700">Reject</button>
                            </>
                          )}
                          {j.status === 'published' && (
                            <button type="button" onClick={() => handleJobDecision(j._id, 'pause')} className="rounded-lg border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-800">Pause</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'applications' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Company Applicants</h2>
                {applications.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No applicants yet.</p> : (
                  <div className="mt-4 space-y-3">
                    {applications.map((a) => (
                      <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4">
                        <div>
                          <p className="font-semibold">{a.candidateId?.fullName || 'Candidate'}</p>
                          <p className="text-xs text-[#5C6460]">{a.jobId?.title} • Status: <strong className="capitalize">{a.status.replace('_', ' ')}</strong></p>
                        </div>
                        <div className="flex gap-2">
                          {a.status === 'applied' && (
                            <>
                              <button type="button" onClick={() => handleAppStatus(a._id, 'shortlisted')} className="rounded-lg bg-[#079B55] px-3 py-1 text-xs font-semibold text-white">Shortlist</button>
                              <button type="button" onClick={() => handleAppStatus(a._id, 'rejected')} className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold text-red-700">Reject</button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'interviews' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Scheduled Interviews (IST)</h2>
                {interviews.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No interviews scheduled.</p> : (
                  <div className="mt-4 space-y-2">{interviews.map((i) => (<div key={i._id} className="rounded-xl border border-[#E2E6E3] p-4 text-sm"><p className="font-semibold">{i.candidateId?.fullName} — {i.jobId?.title}</p><p className="text-xs text-[#5C6460]">{formatDateTimeIST(i.scheduledAt)} • {i.mode} • {i.status}</p></div>))}</div>
                )}
              </div>
            )}

            {tab === 'managed' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleSubmitManagedReq} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Request Essprout Managed Recruitment</h2>
                  <input required placeholder="Job Title" value={reqForm.jobTitle} onChange={(e) => setReqForm({ ...reqForm, jobTitle: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" min={1} value={reqForm.headcount} onChange={(e) => setReqForm({ ...reqForm, headcount: Number(e.target.value) })} placeholder="Headcount" className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                    <input required placeholder="Location" value={reqForm.location} onChange={(e) => setReqForm({ ...reqForm, location: e.target.value })} className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  </div>
                  <textarea required rows={3} placeholder="Role requirements & deliverables" value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <button type="submit" className="rounded-lg bg-[#079B55] px-5 py-2 text-sm font-semibold text-white">Submit Managed Request</button>
                </form>

                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">My Managed Requests</h2>
                  {managedRequests.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No managed requests submitted yet.</p> : (
                    <div className="mt-3 space-y-2">
                      {managedRequests.map((r) => (
                        <div key={r._id} className="rounded-xl border border-[#E2E6E3] p-3 text-xs">
                          <p className="font-semibold">{r.jobTitle} (x{r.headcount})</p>
                          <p className="text-[#5C6460]">{r.location} • Status: <strong className="capitalize">{r.status.replace('_', ' ')}</strong> • Invoice: {r.invoiceStatus} • {formatDate(r.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <h3 className="mt-6 font-serif text-lg font-bold">Authorized Essprout Submissions</h3>
                  {managedSubmissions.length === 0 ? <p className="mt-2 text-xs text-[#5C6460]">No candidates submitted by Essprout yet.</p> : (
                    <div className="mt-2 space-y-2">
                      {managedSubmissions.map((s) => (
                        <div key={s._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                          <span className="font-semibold">{s.candidateId?.fullName} — {s.requirementId?.title}</span>
                          <span className="capitalize text-[#079B55]">{s.stage}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'billing' && (
              <div className="space-y-6 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div>
                  <h2 className="font-serif text-xl font-bold">Employer Recruitment Invoices</h2>
                  {employerInvoices.length === 0 ? <p className="mt-2 text-sm text-[#5C6460]">No recruitment invoices issued yet.</p> : (
                    <div className="mt-3 space-y-2">{employerInvoices.map((inv) => (<div key={inv._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-sm"><span>{inv.invoiceNumber} ({inv.billingType})</span><span className="font-semibold">{formatINR(inv.totalINR)} • Paid: {formatINR(inv.paidINR)} • {inv.status}</span></div>))}</div>
                  )}
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold">Payment Transactions</h3>
                  {payments.length === 0 ? <p className="mt-2 text-sm text-[#5C6460]">No payment transactions yet.</p> : (
                    <div className="mt-3 space-y-2">{payments.map((p) => (<div key={p._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-sm"><span>{p.invoiceNumber} ({p.purpose})</span><span className="font-semibold">{formatINR(p.amountINR)} • {p.status}</span></div>))}</div>
                  )}
                </div>
              </div>
            )}

            {tab === 'support' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleCreateTicket} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Employer Support</h2>
                  <input required placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <textarea required rows={3} placeholder="Message" value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm" />
                  <button type="submit" className="rounded-lg bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">Submit Ticket</button>
                </form>
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Submitted Tickets</h2>
                  {tickets.length === 0 ? <p className="mt-3 text-sm text-[#5C6460]">No tickets yet.</p> : (
                    <div className="mt-3 space-y-2">{tickets.map((t) => (<div key={t._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs"><span>{t.subject}</span><span className="font-semibold">{t.status}</span></div>))}</div>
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
        <Route path="/login" element={<EmployerLogin />} />
        <Route path="*" element={<EmployerWorkspace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
