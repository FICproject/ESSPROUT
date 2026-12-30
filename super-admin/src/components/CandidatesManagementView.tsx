import React, { useEffect, useState } from 'react';
import { Search, ArrowLeft, Building2, ExternalLink } from 'lucide-react';
import { adminApi } from '../lib/api';

interface CandidateRow {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  isVerified?: boolean;
  planType?: 'Free' | 'Paid';
  isActive?: boolean;
  jobType?: string;
  classification?: string;
  createdAt?: string;
}

export function CandidatesManagementView() {
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [candidateDetails, setCandidateDetails] = useState<any>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);

  async function openCandidateDetails(candidateId: string) {
    setSelectedCandidateId(candidateId);
    setDetailsLoading(true);
    setCandidateDetails(null);
    setExpandedAppId(null);
    try {
      const { data } = await adminApi.get(`/admin/candidates/${candidateId}/details`);
      setCandidateDetails(data?.data || null);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to load candidate details.';
      setError(msg);
    } finally {
      setDetailsLoading(false);
    }
  }

  async function loadCandidates() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await adminApi.get('/admin/users', {
        params: { role: 'candidate' },
      });
      setCandidates(Array.isArray(data?.data) ? data.data : []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to load candidates.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCandidates();
  }, []);

  async function toggleStatus(user: CandidateRow) {
    try {
      await adminApi.patch(`/admin/users/${user._id}`, {
        isActive: !user.isActive,
      });
      setCandidates((prev) =>
        prev.map((c) => (c._id === user._id ? { ...c, isActive: !c.isActive } : c))
      );
    } catch {
      loadCandidates();
    }
  }

  const filtered = candidates.filter((c) => {
    const matchesSearch =
      !search.trim() ||
      c.fullName?.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && c.isActive !== false) ||
      (statusFilter === 'suspended' && c.isActive === false);
    const matchesPlan =
      planFilter === 'all' ||
      (planFilter === 'paid' && c.planType === 'Paid') ||
      (planFilter === 'free' && c.planType !== 'Paid');
    return matchesSearch && matchesStatus && matchesPlan;
  });

  if (selectedCandidateId) {
    const u = candidateDetails?.user;
    const p = candidateDetails?.profile;
    const sub = candidateDetails?.subscription;
    const apps: any[] = candidateDetails?.applications || [];
    const planType = candidateDetails?.planType || 'Free';
    const latestResume =
      Array.isArray(p?.resumes) && p.resumes.length > 0
        ? p.resumes[p.resumes.length - 1]
        : null;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setSelectedCandidateId(null);
            setCandidateDetails(null);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C6460] hover:text-[#1E354D]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Candidates Management
        </button>

        {detailsLoading ? (
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-10 text-center text-sm text-[#5C6460]">
            Loading candidate profile...
          </div>
        ) : !u ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error || 'Candidate details not found.'}
          </div>
        ) : (
          <>
            {/* Profile Header */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1E354D] text-lg font-bold text-white">
                    {(u.fullName || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h1 className="font-serif text-2xl font-bold text-[#151515]">{u.fullName}</h1>
                    <p className="text-xs text-[#5C6460]">
                      {u.email} {u.phone ? `• ${u.phone}` : ''}
                    </p>
                    {p?.headline && (
                      <p className="mt-1 text-xs font-medium text-[#1E354D]">{p.headline}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      planType === 'Paid'
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {planType} Plan
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      u.isActive !== false
                        ? 'bg-[#FFF4DC] text-[#152638]'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {u.isActive !== false ? 'Active' : 'Suspended'}
                  </span>
                </div>
              </div>

              <div className="mt-6 grid gap-4 border-t border-[#E2E6E3] pt-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-[#5C6460]">Current City</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">{p?.currentCity || '—'}</p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Preferred Locations</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {p?.preferredLocations?.length ? p.preferredLocations.join(', ') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Qualification</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">{p?.qualification || '—'}</p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Experience</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {p?.experienceYears != null ? `${p.experienceYears} years` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Expected Salary</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {p?.expectedSalaryINR
                      ? `₹${Number(p.expectedSalaryINR).toLocaleString('en-IN')}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Languages</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {p?.languages?.length ? p.languages.join(', ') : '—'}
                  </p>
                </div>
              </div>

              {p?.skills?.length > 0 && (
                <div className="mt-5 border-t border-[#E2E6E3] pt-4">
                  <p className="text-xs font-semibold text-[#151515]">Skills</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.skills.map((s: string) => (
                      <span
                        key={s}
                        className="rounded-full bg-[#EAEFF5] px-2.5 py-0.5 text-[11px] font-medium text-[#1E354D]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {latestResume && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#151515]">Resume: {latestResume.fileName}</p>
                    {latestResume.uploadedAt && (
                      <p className="text-[11px] text-[#5C6460]">
                        Uploaded {new Date(latestResume.uploadedAt).toLocaleDateString('en-IN')}
                      </p>
                    )}
                  </div>
                  {latestResume.url && (
                    <a
                      href={latestResume.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1E354D] px-3 py-1.5 font-semibold text-white hover:bg-[#152638]"
                    >
                      View / Download <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Subscription Details */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
              <h2 className="font-serif text-lg font-bold text-[#151515]">Subscription Details</h2>
              <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[#5C6460]">Current Plan Type</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">{planType}</p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Plan Name</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {sub?.planName || sub?.planCode || (planType === 'Paid' ? 'Premium Plan' : 'Free Plan')}
                  </p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Start Date</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {sub?.startsAt || sub?.startDate
                      ? new Date(sub.startsAt || sub.startDate).toLocaleDateString('en-IN')
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#5C6460]">Expiry Date</p>
                  <p className="mt-0.5 font-semibold text-[#151515]">
                    {sub?.endsAt || sub?.endDate
                      ? new Date(sub.endsAt || sub.endDate).toLocaleDateString('en-IN')
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Applied Jobs */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
              <h2 className="font-serif text-lg font-bold text-[#151515]">
                Applied Jobs ({apps.length})
              </h2>
              {apps.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C6460]">
                  This candidate has not applied to any jobs yet.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {apps.map((app) => {
                    const job = app.jobId || {};
                    const company = job.companyId || {};
                    const isExpanded = expandedAppId === app._id;
                    return (
                      <div
                        key={app._id}
                        className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setExpandedAppId(isExpanded ? null : app._id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              setExpandedAppId(isExpanded ? null : app._id);
                            }
                          }}
                          className="flex cursor-pointer flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E6E3] bg-white">
                              {company.logoUrl ? (
                                <img
                                  src={company.logoUrl}
                                  alt={company.name || 'Company'}
                                  className="h-full w-full object-contain p-1"
                                />
                              ) : (
                                <Building2 className="h-5 w-5 text-[#1E354D]" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#151515]">
                                {job.title || 'Job Unavailable'}
                              </p>
                              <p className="text-xs text-[#5C6460]">
                                {[company.name, job.location, job.jobType, job.category]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-[#5C6460]">
                              {app.createdAt
                                ? new Date(app.createdAt).toLocaleDateString('en-IN')
                                : ''}
                            </span>
                            <span className="rounded-full bg-[#EAEFF5] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#1E354D]">
                              {String(app.status || 'applied').replace(/_/g, ' ')}
                            </span>
                          </div>
                        </div>
                        {isExpanded && job.description && (
                          <div className="mt-3 border-t border-[#E2E6E3] pt-3 text-xs text-[#5C6460]">
                            <p className="font-semibold text-[#151515]">Job Description</p>
                            <p className="mt-1 whitespace-pre-line">{job.description}</p>
                            {job.salaryMin != null && job.salaryMax != null && (
                              <p className="mt-2 font-semibold text-[#151515]">
                                Salary: ₹{Number(job.salaryMin).toLocaleString('en-IN')} – ₹
                                {Number(job.salaryMax).toLocaleString('en-IN')}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#151515]">Candidates Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          View, filter, and manage registered candidate accounts on ESSPROUT.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6460]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidate by name, email, or phone..."
              className="w-full rounded-xl border border-[#E2E6E3] py-2 pl-10 pr-3.5 text-sm focus:border-[#1E354D] focus:outline-none"
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value as 'all' | 'free' | 'paid')}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-sm focus:border-[#1E354D] focus:outline-none"
          >
            <option value="all">All Plans</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-sm focus:border-[#1E354D] focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button
            type="button"
            onClick={loadCandidates}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-semibold text-[#151515] hover:bg-[#F7F8F6]"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs font-semibold uppercase tracking-wide text-[#5C6460]">
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Email</th>
                <th className="py-3 pr-4">Phone</th>
                <th className="py-3 pr-4">Plan Type</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6E3]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#5C6460]">
                    Loading candidates...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#5C6460]">
                    No candidates found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => openCandidateDetails(c._id)}
                    className="cursor-pointer hover:bg-[#F7F8F6]"
                  >
                    <td className="py-3 pr-4 font-semibold text-[#151515] hover:text-[#1E354D] hover:underline">
                      {c.fullName}
                    </td>
                    <td className="py-3 pr-4 text-[#5C6460]">{c.email}</td>
                    <td className="py-3 pr-4 text-[#5C6460]">{c.phone || '—'}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.planType === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {c.planType === 'Paid' ? 'Paid' : 'Free'}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.isActive !== false
                            ? 'bg-[#FFF4DC] text-[#152638]'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {c.isActive !== false ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => toggleStatus(c)}
                        className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-xs font-semibold text-[#151515] hover:border-[#1E354D] hover:text-[#1E354D]"
                      >
                        {c.isActive !== false ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
