import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, Lock, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { employerApi } from '../lib/api';

interface UsageData {
  hasActivePlan: boolean;
  planName: string | null;
  purchasedLeads: number;
  usedLeads: number;
  remainingLeads: number;
  endsAt: string | null;
  canExtract: boolean;
}

type RequestStatus = 'pending' | 'processing' | 'completed' | 'no_matches_found' | 'failed';

interface RequestSummary {
  _id: string;
  requirements: {
    jobRole?: string;
    skills?: string[];
    location?: string;
    minExperience?: number;
    maxExperience?: number;
  };
  status: RequestStatus;
  totalMatched: number;
  totalAlmostMatched: number;
  requiresAdminReview: boolean;
  adminReviewedAt?: string;
  createdAt: string;
}

interface LeadMatchItem {
  leadId: string;
  score: number;
  matchedCriteria: string[];
  missingCriteria: string[];
  explanation: string;
  isViewed?: boolean;
  lead: {
    _id: string;
    fullName: string;
    designation?: string;
    skills?: string[];
    experienceYears?: number;
    location?: string;
    qualification?: string;
    email?: string;
    phone?: string;
  };
}

interface QuotaInfo {
  purchasedLeads: number;
  usedLeads: number;
  remainingLeads: number;
  quotaExhausted: boolean;
  message?: string;
}

interface RequestDetail extends RequestSummary {
  resultsHiddenForReview?: boolean;
  quota?: QuotaInfo;
  matchedLeads: LeadMatchItem[];
  almostMatchedLeads: LeadMatchItem[];
}

const STATUS_BADGE: Record<RequestStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  no_matches_found: 'bg-slate-100 text-slate-600 border-slate-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
};

export function EmployerLeadExtractionView() {
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<RequestDetail | null>(null);
  const [resultTab, setResultTab] = useState<'matched' | 'almost'>('matched');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    jobRole: '',
    skills: '',
    industry: '',
    minExperience: '',
    maxExperience: '',
    location: '',
    education: '',
    employmentType: '',
    minSalary: '',
    maxSalary: '',
    leadsRequired: '20',
    additionalRequirements: '',
  });

  const loadUsage = async () => {
    setLoadingUsage(true);
    try {
      const { data } = await employerApi.get('/leads/usage');
      setUsage(data?.data || null);
    } catch {
      setUsage(null);
    } finally {
      setLoadingUsage(false);
    }
  };

  const loadRequests = async () => {
    try {
      const { data } = await employerApi.get('/leads/requests');
      setRequests(Array.isArray(data?.data) ? data.data : []);
    } catch {
      setRequests([]);
    }
  };

  useEffect(() => {
    loadUsage();
    loadRequests();
  }, []);

  const openDetail = async (id: string) => {
    setError('');
    try {
      const { data } = await employerApi.get(`/leads/requests/${id}`);
      setSelectedDetail(data?.data || null);
      setResultTab('matched');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to load extraction results.';
      setError(msg);
    }
  };

  const handleRevealLead = async (requestId: string, leadId: string) => {
    setError('');
    setMessage('');
    try {
      const { data } = await employerApi.post(`/leads/requests/${requestId}/reveal`, { leadId });
      const revealed = data?.data;
      if (revealed?.lead && selectedDetail) {
        const updateList = (list: LeadMatchItem[]) =>
          list.map((item) =>
            String(item.leadId) === String(leadId)
              ? { ...item, isViewed: true, lead: { ...item.lead, ...revealed.lead } }
              : item
          );
        setSelectedDetail({
          ...selectedDetail,
          quota: revealed.quota ?? selectedDetail.quota,
          matchedLeads: updateList(selectedDetail.matchedLeads),
          almostMatchedLeads: updateList(selectedDetail.almostMatchedLeads),
        });
        if (revealed.quota) {
          setUsage((prev) =>
            prev
              ? {
                  ...prev,
                  usedLeads: revealed.quota.usedLeads,
                  remainingLeads: revealed.quota.remainingLeads,
                }
              : prev
          );
        }
      }
      setMessage(data?.message || 'Lead details unlocked.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to reveal lead details.';
      setError(msg);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    setError('');
    try {
      const payload = {
        jobRole: form.jobRole.trim() || undefined,
        skills: form.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        industry: form.industry.trim() || undefined,
        minExperience: form.minExperience ? Number(form.minExperience) : undefined,
        maxExperience: form.maxExperience ? Number(form.maxExperience) : undefined,
        location: form.location.trim() || undefined,
        education: form.education.trim() || undefined,
        employmentType: form.employmentType.trim() || undefined,
        minSalary: form.minSalary ? Number(form.minSalary) : undefined,
        maxSalary: form.maxSalary ? Number(form.maxSalary) : undefined,
        leadsRequired: form.leadsRequired ? Number(form.leadsRequired) : undefined,
        additionalRequirements: form.additionalRequirements.trim() || undefined,
      };
      const { data } = await employerApi.post('/leads/requests', payload);
      setMessage(data?.message || 'Lead extraction request submitted.');
      await loadRequests();
      if (data?.data?._id) {
        await openDetail(data.data._id);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit lead extraction request.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingUsage) {
    return <p className="text-sm text-[#5C6460]">Checking Lead Access subscription...</p>;
  }

  if (!usage?.hasActivePlan) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E2E6E3] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#151515]">Active Lead Access Plan Required</h1>
        <p className="mt-2 text-sm text-[#5C6460]">
          Subscribe to an eligible Candidate Access / Lead Access plan to submit requirements and receive smart-matched candidate leads.
        </p>
        <Link
          to="/employer/subscriptions"
          className="mt-6 inline-block rounded-xl bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
        >
          View Plans & Purchase
        </Link>
      </div>
    );
  }

  const activeLeads = selectedDetail
    ? (resultTab === 'matched' ? selectedDetail.matchedLeads : selectedDetail.almostMatchedLeads).filter(
        (item) => {
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return (
            item.lead.fullName.toLowerCase().includes(q) ||
            (item.lead.designation || '').toLowerCase().includes(q) ||
            (item.lead.location || '').toLowerCase().includes(q) ||
            (item.lead.skills || []).some((s) => s.toLowerCase().includes(q))
          );
        }
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#151515]">
            <Sparkles className="h-6 w-6 text-[#079B55]" />
            Find Leads
          </h1>
          <p className="text-sm text-[#5C6460]">
            Enter your hiring requirements to receive matched and almost-matched leads from ESSPROUT&apos;s verified database.
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs">
          <div className="font-semibold text-[#151515]">{usage.planName || 'Active Plan'}</div>
          <div className="text-[#056B3C]">
            {usage.remainingLeads} / {usage.purchasedLeads} lead credits remaining
          </div>
        </div>
      </div>

      {usage.purchasedLeads > 0 && usage.remainingLeads === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <span>
            You have used all {usage.purchasedLeads} leads included in your plan. Upgrade your plan or purchase additional lead access to view more leads.
          </span>
          <Link
            to="/employer/subscriptions"
            className="shrink-0 rounded-lg bg-[#079B55] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#056B3C]"
          >
            View Plans
          </Link>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {message}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-5"
        >
          <h2 className="text-base font-bold text-[#151515]">Submit Lead Requirements</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#151515]">Job Role / Designation</label>
              <input
                type="text"
                value={form.jobRole}
                onChange={(e) => setForm({ ...form, jobRole: e.target.value })}
                placeholder="e.g. Sales Executive, React Developer"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#151515]">Skills (comma separated)</label>
              <input
                type="text"
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                placeholder="e.g. React, TypeScript, Sales"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Min Exp (yrs)</label>
              <input
                type="number"
                min={0}
                value={form.minExperience}
                onChange={(e) => setForm({ ...form, minExperience: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Max Exp (yrs)</label>
              <input
                type="number"
                min={0}
                value={form.maxExperience}
                onChange={(e) => setForm({ ...form, maxExperience: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Industry</label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g. IT, Retail"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Preferred Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Chennai"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Education</label>
              <input
                type="text"
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                placeholder="e.g. B.E, MBA"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Employment Type</label>
              <input
                type="text"
                value={form.employmentType}
                onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                placeholder="e.g. Full-time"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#151515]">Leads Required</label>
              <input
                type="number"
                min={1}
                max={200}
                value={form.leadsRequired}
                onChange={(e) => setForm({ ...form, leadsRequired: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#151515]">Additional Requirements</label>
              <textarea
                rows={2}
                value={form.additionalRequirements}
                onChange={(e) => setForm({ ...form, additionalRequirements: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#079B55] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:opacity-60"
          >
            {submitting ? 'Finding Matching Leads...' : 'Find Matching Leads'}
          </button>
        </form>

        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#151515]">Your Extraction Requests</h2>
              <button
                type="button"
                onClick={loadRequests}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1 text-[11px] font-semibold"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
            {requests.length === 0 ? (
              <p className="text-xs text-[#5C6460]">No extraction requests submitted yet.</p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {requests.map((req) => (
                  <button
                    key={req._id}
                    type="button"
                    onClick={() => openDetail(req._id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                      selectedDetail?._id === req._id
                        ? 'border-[#079B55] bg-[#E6F5ED]/40'
                        : 'border-[#E2E6E3] hover:bg-[#F7F8F6]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-[#151515]">
                        {req.requirements.jobRole || (req.requirements.skills || []).join(', ') || 'Candidates'}
                      </div>
                      <div className="text-[11px] text-[#5C6460]">
                        {req.totalMatched} Matched • {req.totalAlmostMatched} Almost •{' '}
                        {new Date(req.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                        STATUS_BADGE[req.status] || STATUS_BADGE.pending
                      }`}
                    >
                      {req.status.replace(/_/g, ' ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedDetail && (
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
              {selectedDetail.resultsHiddenForReview ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                  Your request is pending Admin review before matched leads are displayed. You will be notified once approved.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setResultTab('matched')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          resultTab === 'matched'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#F7F8F6] text-[#151515]'
                        }`}
                      >
                        Matched Leads ({selectedDetail.matchedLeads.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setResultTab('almost')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          resultTab === 'almost'
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#F7F8F6] text-[#151515]'
                        }`}
                      >
                        Almost-Matched ({selectedDetail.almostMatchedLeads.length})
                      </button>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5C6460]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search results..."
                        className="rounded-lg border border-[#E2E6E3] pl-8 pr-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  {activeLeads.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#5C6460]">
                      No leads found in this category.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {activeLeads.map((m) => (
                        <div
                          key={String(m.leadId)}
                          className="rounded-xl border border-[#E2E6E3] p-4 text-xs space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-[#151515]">{m.lead.fullName}</div>
                              <div className="text-[#5C6460]">
                                {m.lead.designation || '—'} • {m.lead.experienceYears ?? 0} yrs •{' '}
                                {m.lead.location || '—'} • {m.lead.qualification || '—'}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${
                                resultTab === 'matched' ? 'bg-emerald-600' : 'bg-amber-600'
                              }`}
                            >
                              {m.score}% Match
                            </span>
                          </div>
                          {Array.isArray(m.lead.skills) && m.lead.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {m.lead.skills.slice(0, 8).map((s) => (
                                <span
                                  key={s}
                                  className="rounded bg-[#E6F5ED] px-2 py-0.5 text-[10px] font-medium text-[#056B3C]"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="text-[11px] text-[#5C6460]">
                            <span className="font-semibold text-[#151515]">Why:</span> {m.explanation}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E6E3]">
                            {m.isViewed ? (
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#056B3C]">
                                <span className="rounded bg-[#E6F5ED] px-2 py-0.5 font-semibold">Viewed</span>
                                {m.lead.email && <span>Email: {m.lead.email}</span>}
                                {m.lead.phone && <span>Phone: {m.lead.phone}</span>}
                              </div>
                            ) : (
                              <>
                                <span className="text-[11px] text-[#5C6460]">
                                  Contact details hidden
                                </span>
                                <button
                                  type="button"
                                  disabled={Boolean(usage.remainingLeads <= 0)}
                                  onClick={() => handleRevealLead(selectedDetail._id, String(m.leadId))}
                                  className="rounded-lg bg-[#079B55] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
                                >
                                  View Details (1 Credit)
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
