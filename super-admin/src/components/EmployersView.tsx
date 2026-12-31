import React, { useEffect, useState } from 'react';
import { formatDateTimeIST } from '@essprout/utils';
import { Building2, MapPin, Users, Briefcase, CheckCircle2, X, Search } from 'lucide-react';
import { adminApi } from '../lib/api';

interface CompanyRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  logoUrl?: string;
  logo?: string;
  companyLogo?: string;
  industry: string;
  location: string;
  verificationStatus: string;
  ownerId?: { fullName: string; email: string };
  hrManagersCount?: number;
  hrEmployeesCount?: number;
  jobsCount?: number;
  applicationsCount?: number;
  selectedCount?: number;
  createdAt: string;
}

export function EmployersView() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);
  const [detail, setDetail] = useState<any>(null);
  const [reason, setReason] = useState('');

  const loadCompanies = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    adminApi
      .get('/admin/companies', { params })
      .then((res) => setCompanies(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load companies.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCompanies();
  }, [statusFilter]);

  const openVerification = async (id: string) => {
    setError('');
    try {
      const { data } = await adminApi.get(`/admin/companies/${id}/verification`);
      setDetail(data.data);
      setReason('');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to fetch verification details.');
    }
  };

  const handleDecision = async (
    companyId: string,
    status: 'approved' | 'rejected' | 'docs_requested' | 'suspended'
  ) => {
    const decisionReason = reason.trim() || `Marked as ${status} by Admin`;
    try {
      await adminApi.patch(`/companies/${companyId}/verify`, { status, reason: decisionReason });
      setFeedback(`Company ${status.replace('_', ' ')} successfully.`);
      await openVerification(companyId);
      loadCompanies();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update company verification status.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Employer Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Review company registrations, verification documents, authorised company users, and approval history.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-[#1E354D]/30 bg-[#FFF4DC] px-4 py-3 text-xs text-[#152638]">
          {feedback}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6460]" />
            <input
              type="text"
              placeholder="Search company, owner, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-[#E2E6E3] py-2 pl-9 pr-3.5 text-sm focus:border-[#1E354D] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="docs_requested">Docs Requested</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="suspended">Suspended</option>
            </select>
            <button
              onClick={loadCompanies}
              className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#1E354D]"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6]" />
              ))}
            </div>
          ) : companies.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-12 text-center">
              <Building2 className="mx-auto h-10 w-10 text-[#5C6460]/40" />
              <p className="mt-2 text-sm font-semibold text-[#151515]">No companies found.</p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {companies
                .filter((c) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (c.name || '').toLowerCase().includes(q) ||
                    (c.ownerId?.fullName || '').toLowerCase().includes(q) ||
                    (c.ownerId?.email || '').toLowerCase().includes(q) ||
                    (c.location || '').toLowerCase().includes(q)
                  );
                })
                .map((c) => {
                const statusColor =
                  c.verificationStatus === 'approved'
                    ? 'bg-[#FFF4DC] text-[#152638]'
                    : c.verificationStatus === 'rejected' || c.verificationStatus === 'suspended'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-800';
                return (
                  <div
                    key={c._id}
                    onClick={() => openVerification(c._id)}
                    className="flex h-full cursor-pointer flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1E354D]/50 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] text-base font-bold text-[#1E354D]">
                            {c.logoUrl || c.logo || c.companyLogo ? (
                              <img
                                src={c.logoUrl || c.logo || c.companyLogo}
                                alt={c.name}
                                className="h-full w-full object-contain p-1"
                              />
                            ) : (
                              (c.name || 'C').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-bold text-[#151515]">{c.name}</h3>
                            <p className="flex items-center gap-1 truncate text-xs text-[#5C6460]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {c.industry} • {c.location}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${statusColor}`}
                        >
                          {c.verificationStatus.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F7F8F6] p-3 text-center">
                        <div>
                          <p className="text-sm font-bold text-[#151515]">{c.hrManagersCount ?? '—'}</p>
                          <p className="text-[10px] text-[#5C6460]">HR Mgrs</p>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#151515]">{c.jobsCount ?? '—'}</p>
                          <p className="text-[10px] text-[#5C6460]">Jobs</p>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1E354D]">{c.selectedCount ?? '—'}</p>
                          <p className="text-[10px] text-[#5C6460]">Selected</p>
                        </div>
                      </div>

                      <p className="mt-3 truncate text-xs text-[#5C6460]">
                        Owner: <span className="font-medium text-[#151515]">{c.ownerId?.fullName || '—'}</span> ({c.ownerId?.email || c.email})
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openVerification(c._id);
                      }}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#152638]"
                    >
                      View Details
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {detail?.company && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] text-base font-bold text-[#1E354D]">
                {detail.company.logoUrl ? (
                  <img
                    src={detail.company.logoUrl}
                    alt={detail.company.name}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  (detail.company.name || 'C').charAt(0).toUpperCase()
                )}
              </div>
              <h2 className="font-serif text-xl font-bold">
                {detail.company.name} — {detail.company.verificationStatus}
              </h2>
            </div>
            <button onClick={() => setDetail(null)} className="text-xs text-[#5C6460]">
              Close
            </button>
          </div>
          <p className="text-xs text-[#5C6460]">
            Email: {detail.company.email} • Phone: {detail.company.phone} • Location:{' '}
            {detail.company.location}
          </p>

          <div className="grid gap-4 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Basic Info</h3>
              <div className="space-y-2 leading-relaxed">
                <p><span className="font-semibold text-[#151515]">Legal Name:</span> <span className="text-[#5C6460]">{detail.company.legalName || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Display Name:</span> <span className="text-[#5C6460]">{detail.company.displayName || detail.company.name || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Industry:</span> <span className="text-[#5C6460]">{detail.company.industry || '—'}</span></p>
                <p className="break-words"><span className="font-semibold text-[#151515]">Website:</span> <span className="text-[#5C6460]">{detail.company.website || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Profile Status:</span> <span className="capitalize font-semibold text-[#151515]">{detail.company.profileStatus || 'incomplete'}</span> <span className="text-[#5C6460]">({detail.company.profileCompletionPercent ?? 0}%)</span></p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Address</h3>
              <div className="space-y-2 leading-relaxed">
                <p><span className="font-semibold text-[#151515]">Country:</span> <span className="text-[#5C6460]">{detail.company.country || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">State / District:</span> <span className="text-[#5C6460]">{[detail.company.state, detail.company.district].filter(Boolean).join(', ') || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">City / Pincode:</span> <span className="text-[#5C6460]">{[detail.company.city, detail.company.pinCode].filter(Boolean).join(' - ') || '—'}</span></p>
                <p className="break-words"><span className="font-semibold text-[#151515]">Area / Address:</span> <span className="text-[#5C6460]">{[detail.company.areaStreet, detail.company.address].filter(Boolean).join(', ') || '—'}</span></p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Business Info</h3>
              <div className="space-y-2 leading-relaxed">
                <p><span className="font-semibold text-[#151515]">Company Type:</span> <span className="text-[#5C6460]">{detail.company.businessType || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Established:</span> <span className="text-[#5C6460]">{detail.company.yearOfEstablishment || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Company Size:</span> <span className="text-[#5C6460]">{detail.company.size || '—'}</span></p>
                <p className="break-all"><span className="font-semibold text-[#151515]">LinkedIn:</span> <span className="text-[#5C6460]">{detail.company.linkedinUrl || '—'}</span></p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Legal &amp; Registration</h3>
              <div className="space-y-2 leading-relaxed">
                <p><span className="font-semibold text-[#151515]">PAN:</span> <span className="text-[#5C6460]">{detail.company.pan || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">CIN / LLPIN:</span> <span className="text-[#5C6460]">{detail.company.cinOrLlpin || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">GSTIN:</span> <span className="text-[#5C6460]">{detail.company.gstin || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">TAN:</span> <span className="text-[#5C6460]">{detail.company.tan || '—'}</span></p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 sm:col-span-2">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Contact Person</h3>
              <div className="grid gap-x-6 gap-y-2 leading-relaxed sm:grid-cols-2">
                <p><span className="font-semibold text-[#151515]">Name:</span> <span className="text-[#5C6460]">{detail.company.contactPersonName || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Designation:</span> <span className="text-[#5C6460]">{detail.company.contactPersonDesignation || '—'}</span></p>
                <p className="break-words"><span className="font-semibold text-[#151515]">Email:</span> <span className="text-[#5C6460]">{detail.company.contactPersonEmail || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Phone:</span> <span className="text-[#5C6460]">{detail.company.contactPersonPhone || '—'}{detail.company.contactPersonAltPhone ? ` / ${detail.company.contactPersonAltPhone}` : ''}</span></p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6E3] bg-white p-4 sm:col-span-2">
              <h3 className="mb-3 border-b border-[#E2E6E3] pb-2 text-[11px] font-bold uppercase tracking-wide text-[#5C6460]">Branding</h3>
              <div className="space-y-2.5 leading-relaxed">
                <p><span className="font-semibold text-[#151515]">Workplace:</span> <span className="text-[#5C6460]">{detail.company.workplaceType || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">About:</span> <span className="text-[#5C6460]">{detail.company.aboutCompany || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Mission:</span> <span className="text-[#5C6460]">{detail.company.mission || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Vision:</span> <span className="text-[#5C6460]">{detail.company.vision || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Benefits:</span> <span className="text-[#5C6460]">{detail.company.benefits || '—'}</span></p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">Verification Documents</h3>
            {(() => {
              const allDocs = [
                ...(detail.signedDocuments ?? []).map((d: any) => ({
                  id: d.key,
                  label: d.fileName || d.key,
                  url: d.url,
                })),
                ...(detail.company?.documents ?? [])
                  .filter((d: any) => d?.url || d?.s3Key)
                  .map((d: any, idx: number) => ({
                    id: `${d.fileName || 'doc'}-${idx}`,
                    label: `${d.docType ? String(d.docType).toUpperCase() + ': ' : ''}${d.fileName || 'Document'}`,
                    url: d.url || d.s3Key,
                  })),
              ];
              if (allDocs.length === 0) {
                return <p className="mt-1 text-xs text-[#5C6460]">No documents uploaded.</p>;
              }
              return (
                <ul className="mt-1 space-y-1 text-xs">
                  {allDocs.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => {
                          const raw = String(d.url || '').trim();
                          if (!raw) return;
                          if (raw.startsWith('data:')) {
                            try {
                              const [header, base64] = raw.split(',');
                              const mime = header.match(/data:([^;]+)/)?.[1] || 'application/octet-stream';
                              const binary = atob(base64);
                              const bytes = new Uint8Array(binary.length);
                              for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                              const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
                              window.open(blobUrl, '_blank', 'noopener,noreferrer');
                              setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                            } catch {
                              // ignore malformed data URL
                            }
                            return;
                          }
                          window.open(raw, '_blank', 'noopener,noreferrer');
                        }}
                        className="text-[#1E354D] underline hover:text-[#0F1E2E]"
                      >
                        {d.label}
                      </button>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">
              HR &amp; Recruitment Managers ({(detail.authorisedUsers ?? []).length})
            </h3>
            <div className="mt-1 space-y-1 text-xs">
              {(detail.authorisedUsers ?? []).map((u: any) => (
                <div key={u._id} className="flex items-center justify-between border-b border-[#E2E6E3] py-1.5">
                  <div>
                    <span className="font-medium text-[#151515]">{u.fullName}</span>
                    <span className="ml-1.5 text-[#5C6460]">({u.email})</span>
                  </div>
                  <span className="rounded-full bg-[#FFF4DC] px-2.5 py-0.5 text-[10px] font-semibold capitalize text-[#152638]">
                    {u.role.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F7F8F6] p-3 text-center sm:grid-cols-5">
              <div>
                <p className="text-base font-bold text-[#151515]">
                  {detail.summary?.branchesCount ?? (detail.branches ?? []).length}
                </p>
                <p className="text-[10px] text-[#5C6460]">Branches</p>
              </div>
              <div>
                <p className="text-base font-bold text-[#151515]">
                  {detail.summary?.jobsCount ?? (detail.jobs ?? []).length}
                </p>
                <p className="text-[10px] text-[#5C6460]">Jobs</p>
              </div>
              <div>
                <p className="text-base font-bold text-[#151515]">
                  {detail.summary?.totalApplied ?? 0}
                </p>
                <p className="text-[10px] text-[#5C6460]">Applied</p>
              </div>
              <div>
                <p className="text-base font-bold text-[#1E354D]">
                  {detail.summary?.totalSelected ?? 0}
                </p>
                <p className="text-[10px] text-[#5C6460]">Selected</p>
              </div>
              <div>
                <p className="text-base font-bold text-[#152638]">
                  {detail.summary?.totalJoined ?? 0}
                </p>
                <p className="text-[10px] text-[#5C6460]">Joined</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">
              Company Branches ({(detail.branches ?? []).length})
            </h3>
            {(detail.branches ?? []).length === 0 ? (
              <p className="mt-1 text-xs text-[#5C6460]">No branches created yet.</p>
            ) : (
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                {(detail.branches ?? []).map((b: any) => (
                  <div
                    key={b._id}
                    className="flex items-center justify-between rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#151515]">{b.name}</p>
                      <p className="text-[11px] text-[#5C6460]">
                        {b.code} • {b.location}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        b.isActive === false
                          ? 'bg-red-50 text-red-700'
                          : 'bg-[#FFF4DC] text-[#152638]'
                      }`}
                    >
                      {b.isActive === false ? 'Suspended' : 'Active'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase text-[#5C6460]">
                Posted Jobs &amp; Hiring Funnel ({(detail.jobs ?? []).length})
              </h3>
            </div>
            {(detail.jobs ?? []).length === 0 ? (
              <p className="mt-1 text-xs text-[#5C6460]">No jobs posted yet.</p>
            ) : (
              <div className="mt-2 overflow-x-auto rounded-xl border border-[#E2E6E3]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F8F6] text-[10px] uppercase text-[#5C6460]">
                    <tr>
                      <th className="px-3 py-2">Job Title</th>
                      <th className="px-3 py-2">Posted By</th>
                      <th className="px-3 py-2 text-center">Applied</th>
                      <th className="px-3 py-2 text-center">Selected</th>
                      <th className="px-3 py-2 text-center">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6E3]">
                    {(detail.jobs ?? []).map((j: any) => (
                      <tr key={j._id}>
                        <td className="px-3 py-2 font-medium text-[#151515]">{j.title}</td>
                        <td className="px-3 py-2 text-[#5C6460]">{j.postedBy || 'HR Team'}</td>
                        <td className="px-3 py-2 text-center font-semibold">{j.appliedCount ?? 0}</td>
                        <td className="px-3 py-2 text-center font-semibold text-[#1E354D]">
                          {j.selectedCount ?? 0}
                        </td>
                        <td className="px-3 py-2 text-center font-semibold text-[#152638]">
                          {j.joinedCount ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">Verification History</h3>
            <div className="mt-1 space-y-1 text-xs">
              {(detail.company.verificationHistory ?? []).map((h: any, idx: number) => (
                <div key={idx} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                  <span>{h.status} — {h.reason}</span>
                  <span className="text-[#5C6460]">{formatDateTimeIST(h.reviewedAt)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-[#E2E6E3] pt-4">
            <input
              type="text"
              placeholder="Reviewer notes / reason..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              {detail.company.verificationStatus !== 'approved' && (
                <button
                  onClick={() => handleDecision(detail.company._id, 'approved')}
                  className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white"
                >
                  Approve
                </button>
              )}
              {detail.company.verificationStatus !== 'docs_requested' && (
                <button
                  onClick={() => handleDecision(detail.company._id, 'docs_requested')}
                  className="rounded-xl border border-amber-300 px-4 py-2 text-xs font-semibold text-amber-800"
                >
                  Request More Info
                </button>
              )}
              {detail.company.verificationStatus !== 'rejected' && (
                <>
                  <button
                    onClick={async () => {
                      if (!window.confirm('Reject this company and initiate a refund for their original registration payment?')) return;
                      await handleDecision(detail.company._id, 'rejected');
                      try {
                        const { data } = await adminApi.post(`/payments/company/${detail.company._id}/refund`, {
                          reason: reason.trim() || 'Company verification rejected by Admin',
                        });
                        setFeedback(data?.message || 'Company rejected and refund initiated.');
                      } catch (err: any) {
                        setError(err?.response?.data?.message || 'Company rejected, but refund could not be initiated from the gateway.');
                      }
                    }}
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Reject &amp; Refund
                  </button>
                </>
              )}
              {detail.company.verificationStatus !== 'suspended' && (
                <button
                  onClick={() => handleDecision(detail.company._id, 'suspended')}
                  className="rounded-xl border border-red-500 px-4 py-2 text-xs font-semibold text-red-800"
                >
                  Suspend
                </button>
              )}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
