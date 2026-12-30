import React, { useEffect, useState } from 'react';
import { RefreshCw, Settings, CheckCircle2, AlertCircle, Eye } from 'lucide-react';
import { adminApi } from '../lib/api';

type RequestStatus = 'pending' | 'processing' | 'completed' | 'no_matches_found' | 'failed';

interface ExtractionRequestItem {
  _id: string;
  employerId?: { _id?: string; fullName?: string; email?: string };
  companyId?: { _id?: string; name?: string };
  subscriptionId?: {
    planCode?: string;
    planSnapshot?: { name?: string };
    status?: string;
    endsAt?: string;
    credits?: { leadTotal?: number; leadUsed?: number };
  };
  requirements: {
    jobRole?: string;
    skills?: string[];
    industry?: string;
    minExperience?: number;
    maxExperience?: number;
    location?: string;
    education?: string;
    employmentType?: string;
    leadsRequired?: number;
    additionalRequirements?: string;
  };
  status: RequestStatus;
  requiresAdminReview: boolean;
  adminReviewedAt?: string;
  adminNotes?: string;
  totalMatched: number;
  totalAlmostMatched: number;
  createdAt: string;
  completedAt?: string;
}

interface PopulatedMatchEntry {
  leadId: string;
  score: number;
  matchedCriteria: string[];
  missingCriteria: string[];
  explanation: string;
  lead?: {
    _id: string;
    fullName: string;
    designation?: string;
    skills?: string[];
    experienceYears?: number;
    location?: string;
    qualification?: string;
    email?: string;
    phone?: string;
    source?: string;
  };
}

interface ExtractionRequestDetail extends Omit<ExtractionRequestItem, 'totalMatched' | 'totalAlmostMatched'> {
  totalMatched: number;
  totalAlmostMatched: number;
  matchedLeads: PopulatedMatchEntry[];
  almostMatchedLeads: PopulatedMatchEntry[];
}

interface MatchingConfig {
  matchedThreshold: number;
  almostMatchedThreshold: number;
  weights: {
    skills: number;
    experience: number;
    designation: number;
    industry: number;
    location: number;
    education: number;
  };
  enabledCriteria: {
    skills: boolean;
    experience: boolean;
    designation: boolean;
    industry: boolean;
    location: boolean;
    education: boolean;
  };
  maxResultsPerRequest: number;
  requireAdminReview: boolean;
}

const STATUS_BADGE: Record<RequestStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  no_matches_found: 'bg-slate-100 text-slate-600 border-slate-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
};

export function LeadExtractionAdminView() {
  const [activeTab, setActiveTab] = useState<'requests' | 'config'>('requests');
  const [requests, setRequests] = useState<ExtractionRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<ExtractionRequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [config, setConfig] = useState<MatchingConfig | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const loadRequests = async (status = statusFilter) => {
    setLoading(true);
    try {
      const qs = status ? `?status=${encodeURIComponent(status)}` : '';
      const { data } = await adminApi.get(`/leads/requests${qs}`);
      setRequests(Array.isArray(data?.data) ? data.data : []);
    } catch {
      setError('Failed to load lead extraction requests.');
    } finally {
      setLoading(false);
    }
  };

  const loadConfig = async () => {
    try {
      const { data } = await adminApi.get('/leads/config');
      if (data?.data) setConfig(data.data);
    } catch {
      setError('Failed to load matching configuration.');
    }
  };

  useEffect(() => {
    loadRequests('');
    loadConfig();
  }, []);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    setMessage('');
    setError('');
    try {
      const { data } = await adminApi.get(`/leads/requests/${id}`);
      setSelectedDetail(data?.data || null);
    } catch {
      setError('Failed to fetch request details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (id: string, status: RequestStatus, approveVisibility = false) => {
    setMessage('');
    setError('');
    try {
      await adminApi.patch(`/leads/requests/${id}/status`, { status, approveVisibility });
      setMessage(`Status updated to ${status.replace(/_/g, ' ')}.`);
      await loadRequests();
      if (selectedDetail?._id === id) {
        await openDetail(id);
      }
    } catch {
      setError('Failed to update status.');
    }
  };

  const rerunMatching = async (id: string) => {
    setMessage('');
    setError('');
    try {
      const { data } = await adminApi.post(`/leads/requests/${id}/rerun`);
      setMessage(data?.message || 'Matching re-run completed.');
      await loadRequests();
      if (selectedDetail?._id === id) {
        await openDetail(id);
      }
    } catch {
      setError('Failed to re-run matching.');
    }
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    setMessage('');
    setError('');
    try {
      const { data } = await adminApi.patch('/leads/config', {
        matchedThreshold: Number(config.matchedThreshold),
        almostMatchedThreshold: Number(config.almostMatchedThreshold),
        weights: config.weights,
        enabledCriteria: config.enabledCriteria,
        maxResultsPerRequest: Number(config.maxResultsPerRequest),
        requireAdminReview: Boolean(config.requireAdminReview),
      });
      if (data?.data) setConfig(data.data);
      setMessage('Matching configuration saved successfully.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save configuration.';
      setError(msg);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#151515]">Lead Extraction</h1>
          <p className="text-sm text-[#5C6460]">
            Manage employer lead extraction requests, review matched results, and configure scoring weights.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'requests'
                ? 'bg-[#079B55] text-white'
                : 'border border-[#E2E6E3] bg-white text-[#151515]'
            }`}
          >
            Extraction Requests
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'config'
                ? 'bg-[#079B55] text-white'
                : 'border border-[#E2E6E3] bg-white text-[#151515]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Matching Config
          </button>
        </div>
      </div>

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

      {activeTab === 'requests' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] bg-white p-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[#5C6460]">Status:</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    loadRequests(e.target.value);
                  }}
                  className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                  <option value="no_matches_found">No Matches Found</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => loadRequests()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#F7F8F6]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E6E3] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6E3] bg-[#F7F8F6] text-[11px] uppercase text-[#5C6460]">
                  <tr>
                    <th className="px-4 py-3">Employer / Company</th>
                    <th className="px-4 py-3">Requirements</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Matches</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6E3]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#5C6460]">
                        Loading extraction requests...
                      </td>
                    </tr>
                  ) : requests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#5C6460]">
                        No lead extraction requests found.
                      </td>
                    </tr>
                  ) : (
                    requests.map((item) => (
                      <tr key={item._id} className="hover:bg-[#F7F8F6]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#151515]">
                            {item.companyId?.name || item.employerId?.fullName || 'Employer'}
                          </div>
                          <div className="text-[11px] text-[#5C6460]">{item.employerId?.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#151515]">
                            {item.requirements.jobRole || 'General Candidates'}
                          </div>
                          <div className="text-[11px] text-[#5C6460]">
                            {(item.requirements.skills || []).slice(0, 3).join(', ') || item.requirements.location || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#151515]">
                            {item.subscriptionId?.planSnapshot?.name || item.subscriptionId?.planCode || 'N/A'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-emerald-700 font-semibold">{item.totalMatched} Matched</div>
                          <div className="text-[11px] text-amber-700">{item.totalAlmostMatched} Almost</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              STATUS_BADGE[item.status] || STATUS_BADGE.pending
                            }`}
                          >
                            {item.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openDetail(item._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#E6F5ED] px-2.5 py-1 text-[11px] font-semibold text-[#056B3C] hover:bg-[#079B55] hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E6E3] bg-white p-5">
            {detailLoading ? (
              <p className="text-xs text-[#5C6460]">Loading details...</p>
            ) : !selectedDetail ? (
              <p className="text-xs text-[#5C6460]">Select a request to review matched leads and update status.</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#151515]">
                    {selectedDetail.requirements.jobRole || 'Lead Request'}
                  </h2>
                  <p className="text-[11px] text-[#5C6460]">
                    {selectedDetail.companyId?.name || selectedDetail.employerId?.fullName} •{' '}
                    {new Date(selectedDetail.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="rounded-lg bg-[#F7F8F6] p-3 text-xs space-y-1">
                  <div>
                    <span className="font-semibold">Skills:</span>{' '}
                    {(selectedDetail.requirements.skills || []).join(', ') || 'Any'}
                  </div>
                  <div>
                    <span className="font-semibold">Experience:</span>{' '}
                    {selectedDetail.requirements.minExperience ?? 0}–
                    {selectedDetail.requirements.maxExperience ?? 'Any'} yrs
                  </div>
                  <div>
                    <span className="font-semibold">Location:</span>{' '}
                    {selectedDetail.requirements.location || 'Any'}
                  </div>
                  <div>
                    <span className="font-semibold">Education:</span>{' '}
                    {selectedDetail.requirements.education || 'Any'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedDetail._id, 'completed', true)}
                    className="rounded-lg bg-[#079B55] px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    Approve & Complete
                  </button>
                  <button
                    type="button"
                    onClick={() => rerunMatching(selectedDetail._id)}
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-[11px] font-semibold text-[#151515]"
                  >
                    Re-run Matching
                  </button>
                  <select
                    value={selectedDetail.status}
                    onChange={(e) => updateStatus(selectedDetail._id, e.target.value as RequestStatus)}
                    className="rounded-lg border border-[#E2E6E3] px-2 py-1 text-[11px]"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="completed">Completed</option>
                    <option value="no_matches_found">No Matches Found</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  <h3 className="text-xs font-bold text-emerald-700">
                    Matched Leads ({selectedDetail.matchedLeads.length})
                  </h3>
                  {selectedDetail.matchedLeads.length === 0 ? (
                    <p className="text-[11px] text-[#5C6460]">No matched leads.</p>
                  ) : (
                    selectedDetail.matchedLeads.map((m) => (
                      <div key={String(m.leadId)} className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5 text-[11px]">
                        <div className="flex items-center justify-between font-semibold text-[#151515]">
                          <span>{m.lead?.fullName || 'Candidate'}</span>
                          <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">
                            {m.score}%
                          </span>
                        </div>
                        <div className="text-[#5C6460]">
                          {m.lead?.designation || '—'} • {m.lead?.experienceYears ?? 0} yrs • {m.lead?.location || '—'}
                        </div>
                        <div className="mt-1 text-emerald-800">{m.explanation}</div>
                      </div>
                    ))
                  )}

                  <h3 className="pt-2 text-xs font-bold text-amber-700">
                    Almost-Matched Leads ({selectedDetail.almostMatchedLeads.length})
                  </h3>
                  {selectedDetail.almostMatchedLeads.length === 0 ? (
                    <p className="text-[11px] text-[#5C6460]">No almost-matched leads.</p>
                  ) : (
                    selectedDetail.almostMatchedLeads.map((m) => (
                      <div key={String(m.leadId)} className="rounded-lg border border-amber-200 bg-amber-50/40 p-2.5 text-[11px]">
                        <div className="flex items-center justify-between font-semibold text-[#151515]">
                          <span>{m.lead?.fullName || 'Candidate'}</span>
                          <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">
                            {m.score}%
                          </span>
                        </div>
                        <div className="text-[#5C6460]">
                          {m.lead?.designation || '—'} • {m.lead?.experienceYears ?? 0} yrs • {m.lead?.location || '—'}
                        </div>
                        <div className="mt-1 text-amber-800">{m.explanation}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={saveConfig} className="max-w-2xl space-y-6 rounded-xl border border-[#E2E6E3] bg-white p-6">
          {!config ? (
            <p className="text-xs text-[#5C6460]">Loading configuration...</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Matched Threshold (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={config.matchedThreshold}
                    onChange={(e) => setConfig({ ...config, matchedThreshold: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Almost-Matched Threshold (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={config.almostMatchedThreshold}
                    onChange={(e) =>
                      setConfig({ ...config, almostMatchedThreshold: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Max Results / Request
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={config.maxResultsPerRequest}
                    onChange={(e) =>
                      setConfig({ ...config, maxResultsPerRequest: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-[#5C6460] mb-3">
                  Criteria Weights & Toggle
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(Object.keys(config.weights) as Array<keyof MatchingConfig['weights']>).map((key) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E6E3] p-3"
                    >
                      <label className="flex items-center gap-2 text-xs font-semibold capitalize text-[#151515]">
                        <input
                          type="checkbox"
                          checked={config.enabledCriteria[key]}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              enabledCriteria: { ...config.enabledCriteria, [key]: e.target.checked },
                            })
                          }
                        />
                        {key}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={config.weights[key]}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            weights: { ...config.weights, [key]: Number(e.target.value) },
                          })
                        }
                        className="w-20 rounded-lg border border-[#E2E6E3] px-2 py-1 text-right text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#151515]">
                <input
                  type="checkbox"
                  checked={config.requireAdminReview}
                  onChange={(e) => setConfig({ ...config, requireAdminReview: e.target.checked })}
                />
                Require Admin review before extraction results become visible to employers
              </label>

              <button
                type="submit"
                disabled={savingConfig}
                className="rounded-lg bg-[#079B55] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:opacity-60"
              >
                {savingConfig ? 'Saving...' : 'Save Configuration'}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
