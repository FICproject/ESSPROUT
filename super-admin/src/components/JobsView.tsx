import React, { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';

interface JobRow {
  _id: string;
  title: string;
  category: string;
  location: string;
  classification: string;
  status: string;
  companyId?: { name: string };
}

export function JobsView({ hotOnly = false }: { hotOnly?: boolean }) {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState<'all' | 'normal' | 'hot'>(
    hotOnly ? 'hot' : 'all'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [packages, setPackages] = useState<any[]>([]);
  const [pkgForm, setPkgForm] = useState({ name: '', durationDays: 7, priceINR: 499 });
  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [appFilter, setAppFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'shortlisted' | 'selected'>('all');

  const openJobDetail = async (jobId: string) => {
    setDetailLoading(true);
    setError('');
    try {
      const { data } = await adminApi.get(`/admin/jobs/${jobId}/details`);
      setSelectedDetail(data?.data ?? null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not load job details.');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (!feedback && !error) return;
    const timer = setTimeout(() => {
      setFeedback('');
      setError('');
    }, 5000);
    return () => clearTimeout(timer);
  }, [feedback, error]);

  const loadPackages = () => {
    if (!hotOnly) return;
    adminApi
      .get('/admin/hot-packages')
      .then((res) => setPackages(res.data?.data ?? []))
      .catch(() => {});
  };

  useEffect(() => {
    loadPackages();
  }, [hotOnly]);

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.post('/admin/hot-packages', {
        name: pkgForm.name,
        durationDays: Number(pkgForm.durationDays),
        priceINR: Number(pkgForm.priceINR),
        isActive: true,
      });
      setPkgForm({ name: '', durationDays: 7, priceINR: 499 });
      setFeedback('Hot Job package created.');
      loadPackages();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create package.');
    }
  };

  const handleEditPackage = async (pkg: any) => {
    const priceStr = window.prompt(`New price (INR) for ${pkg.name}:`, String(pkg.priceINR));
    if (!priceStr) return;
    const daysStr = window.prompt(`New duration (days) for ${pkg.name}:`, String(pkg.durationDays));
    if (!daysStr) return;
    try {
      await adminApi.patch(`/admin/hot-packages/${pkg._id}`, {
        priceINR: Number(priceStr),
        durationDays: Number(daysStr),
      });
      setFeedback(`Updated ${pkg.name}.`);
      loadPackages();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update package.');
    }
  };

  const handleTogglePackage = async (pkg: any) => {
    try {
      await adminApi.patch(`/admin/hot-packages/${pkg._id}`, { isActive: !pkg.isActive });
      setFeedback(`${pkg.name} ${pkg.isActive ? 'deactivated' : 'activated'}.`);
      loadPackages();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update package.');
    }
  };

  const handleDeletePackage = async (pkg: any) => {
    if (!window.confirm(`Delete "${pkg.name}" package? This action cannot be undone.`)) return;
    try {
      await adminApi.delete(`/admin/hot-packages/${pkg._id}`);
      setFeedback(`Deleted ${pkg.name}.`);
      loadPackages();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to delete package.');
    }
  };

  const loadJobs = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    if (search) params.q = search;
    if (statusFilter) params.status = statusFilter;
    if (hotOnly) {
      params.classification = 'hot';
    } else if (jobTypeFilter !== 'all') {
      params.classification = jobTypeFilter;
    }

    adminApi
      .get('/admin/jobs', { params })
      .then((res) => setJobs(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load jobs.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJobs();
  }, [statusFilter, jobTypeFilter, hotOnly]);

  const handleDecision = async (jobId: string, action: 'approve' | 'reject' | 'pause' | 'close') => {
    const reason =
      action === 'reject' ? window.prompt('Enter rejection / change request reason:') || 'Rejected by Admin' : undefined;
    try {
      await adminApi.patch(`/jobs/${jobId}/decision`, { action, reason });
      setFeedback(`Job ${action}d successfully.`);
      loadJobs();
      if (selectedDetail?.job?._id === jobId) {
        openJobDetail(jobId);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || `Could not ${action} job.`);
    }
  };

  if (detailLoading) {
    return (
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-8 text-sm text-[#5C6460]">
        Loading job details...
      </div>
    );
  }

  if (selectedDetail?.job) {
    const job = selectedDetail.job;
    const company = job.companyId || {};
    const stats = selectedDetail.stats || { total: 0, shortlisted: 0, selected: 0, rejected: 0 };
    const applications: any[] = selectedDetail.applications || [];
    const filteredApps =
      appFilter === 'all'
        ? applications
        : applications.filter((a) => String(a.status || '').toLowerCase() === appFilter);
    const shortlisted = applications.filter((a) => a.status === 'shortlisted');
    const selected = applications.filter((a) => a.status === 'selected');

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedDetail(null)}
            className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-semibold text-[#1E354D] hover:border-[#1E354D]"
          >
            ← Back to Jobs
          </button>
          <div className="flex flex-wrap gap-2">
            {job.status === 'published' && (
              <button
                type="button"
                onClick={() => handleDecision(job._id, 'pause')}
                className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                Pause Job
              </button>
            )}
            {job.status === 'paused' && (
              <button
                type="button"
                onClick={() => handleDecision(job._id, 'approve')}
                className="rounded-xl bg-[#1E354D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Resume Job
              </button>
            )}
            {job.status !== 'closed' && (
              <button
                type="button"
                onClick={() => handleDecision(job._id, 'close')}
                className="rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
              >
                Close Job
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] text-base font-bold text-[#1E354D]">
                {company.logoUrl ? (
                  <img src={company.logoUrl} alt={company.name} className="h-full w-full object-contain p-1" />
                ) : (
                  (company.name || 'C').charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#151515]">{job.title}</h1>
                <p className="mt-0.5 text-xs text-[#5C6460]">
                  {company.name || '—'} • {job.category} • {job.location} • {job.jobType || 'Full-Time'}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-[#5C6460]">Status:</span> <span className="font-semibold capitalize">{job.status}</span></div>
              <div><span className="text-[#5C6460]">Type:</span> <span className="font-semibold">{job.classification === 'hot' ? 'Hot Job' : 'Normal Job'}</span></div>
              <div>
                <span className="text-[#5C6460]">Salary:</span>{' '}
                <span className="font-semibold">
                  {job.salaryMin || job.salaryMax ? `₹${job.salaryMin ?? 0} – ₹${job.salaryMax ?? 0}` : 'Not disclosed'}
                </span>
              </div>
              <div>
                <span className="text-[#5C6460]">Posted:</span>{' '}
                <span className="font-semibold">{job.createdAt ? new Date(job.createdAt).toLocaleDateString() : '—'}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 text-xs">
            <h2 className="font-serif text-lg font-bold">Company Details</h2>
            <div className="mt-3 space-y-2">
              <p><span className="text-[#5C6460]">Company:</span> <span className="font-semibold">{company.name || '—'}</span></p>
              <p><span className="text-[#5C6460]">Email:</span> <span className="font-semibold">{company.email || '—'}</span></p>
              <p><span className="text-[#5C6460]">Phone:</span> <span className="font-semibold">{company.phone || '—'}</span></p>
              <p><span className="text-[#5C6460]">Location:</span> <span className="font-semibold">{company.location || '—'}</span></p>
              <p><span className="text-[#5C6460]">Owner:</span> <span className="font-semibold">{company.ownerId?.fullName || '—'}</span></p>
              <p><span className="text-[#5C6460]">Posted By:</span> <span className="font-semibold">{job.createdBy?.fullName || '—'} ({job.createdBy?.role || '—'})</span></p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
            <p className="text-xs text-[#5C6460]">Total Applications</p>
            <p className="mt-1 font-sans text-2xl font-bold lining-nums tabular-nums">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
            <p className="text-xs text-[#5C6460]">Shortlisted Candidates</p>
            <p className="mt-1 font-sans text-2xl font-bold lining-nums tabular-nums text-[#1E354D]">{stats.shortlisted}</p>
          </div>
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
            <p className="text-xs text-[#5C6460]">Selected Candidates</p>
            <p className="mt-1 font-sans text-2xl font-bold lining-nums tabular-nums text-emerald-700">{stats.selected}</p>
          </div>
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
            <p className="text-xs text-[#5C6460]">Rejected Candidates</p>
            <p className="mt-1 font-sans text-2xl font-bold lining-nums tabular-nums text-red-700">{stats.rejected}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-bold">
              Candidate Applications ({filteredApps.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={appFilter}
                onChange={(e) => setAppFilter(e.target.value)}
                className="rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-xs focus:border-[#1E354D] focus:outline-none"
              >
                <option value="all">All Candidates</option>
                <option value="applied">Applied</option>
                <option value="under_review">Under Review</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="interview_scheduled">Interview Scheduled</option>
                <option value="selected">Selected</option>
                <option value="rejected">Rejected</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const header = ['Candidate', 'Email', 'Phone', 'Experience', 'Skills', 'Applied Date', 'Status'];
                  const rows = filteredApps.map((a) => [
                    a.candidateId?.fullName || '',
                    a.candidateId?.email || '',
                    a.candidateId?.phone || '',
                    `${a.profile?.experienceYears ?? 0} yrs`,
                    (a.profile?.skills ?? []).join('; '),
                    a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '',
                    a.status || '',
                  ]);
                  const csv = [header, ...rows]
                    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
                    .join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `${(job.title || 'job').replace(/[^a-z0-9]+/gi, '_')}_applications.csv`;
                  link.click();
                  URL.revokeObjectURL(url);
                }}
                className="rounded-xl bg-[#1E354D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#152638]"
              >
                Export CSV
              </button>
            </div>
          </div>
          {filteredApps.length === 0 ? (
            <p className="mt-2 text-xs text-[#5C6460]">No matching applications found.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-[#E2E6E3] text-[#5C6460]">
                  <tr>
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Phone</th>
                    <th className="py-2 pr-3">Exp</th>
                    <th className="py-2 pr-3">Skills</th>
                    <th className="py-2 pr-3">Applied</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApps.map((a) => (
                    <tr key={a._id} className="border-b border-[#E2E6E3]/70">
                      <td className="py-2.5 pr-3 font-semibold">{a.candidateId?.fullName || '—'}</td>
                      <td className="py-2.5 pr-3">{a.candidateId?.email || '—'}</td>
                      <td className="py-2.5 pr-3">{a.candidateId?.phone || '—'}</td>
                      <td className="py-2.5 pr-3">{a.profile?.experienceYears ?? 0} yrs</td>
                      <td className="py-2.5 pr-3">{(a.profile?.skills ?? []).join(', ') || '—'}</td>
                      <td className="py-2.5 pr-3">{a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '—'}</td>
                      <td className="py-2.5 capitalize">{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">
          {hotOnly ? 'Hot Jobs Management' : 'Job Management'}
        </h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Review submitted jobs, approve, reject, pause, or close listings across categories and locations.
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

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Hot Job Promotion Packages</h2>
          <form onSubmit={handleCreatePackage} className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Package Name (e.g. 7-Day Boost)" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <input required type="number" min={1} placeholder="Duration (Days)" value={pkgForm.durationDays} onChange={(e) => setPkgForm({ ...pkgForm, durationDays: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <input required type="number" min={1} placeholder="Price (INR)" value={pkgForm.priceINR} onChange={(e) => setPkgForm({ ...pkgForm, priceINR: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#152638]">+ Add Package</button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                  <th className="px-3 py-2">Package</th>
                  <th className="px-3 py-2">Duration</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => (
                  <tr key={p._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-2 font-medium">{p.name}</td>
                    <td className="px-3 py-2 text-xs">{p.durationDays} Days</td>
                    <td className="px-3 py-2 text-xs font-semibold">₹{p.priceINR}</td>
                    <td className="px-3 py-2 text-xs">{p.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-2 text-xs space-x-2">
                      <button type="button" onClick={() => handleEditPackage(p)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Edit</button>
                      <button type="button" onClick={() => handleTogglePackage(p)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => handleDeletePackage(p)} className="rounded-lg border border-red-200 px-2.5 py-1 text-red-600 hover:bg-red-50">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job title..."
            className="flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          />
          {!hotOnly && (
            <select
              value={jobTypeFilter}
              onChange={(e) => setJobTypeFilter(e.target.value as 'all' | 'normal' | 'hot')}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-sm"
            >
              <option value="all">All Jobs</option>
              <option value="normal">Normal Jobs</option>
              <option value="hot">Hot Jobs</option>
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="published">Published</option>
            <option value="paused">Paused</option>
            <option value="rejected">Rejected</option>
            <option value="closed">Closed</option>
          </select>
          <button
            onClick={loadJobs}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#1E354D]"
          >
            Search
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs font-semibold uppercase text-[#5C6460]">
                <th className="px-3 py-3">Title</th>
                <th className="px-3 py-3">Company</th>
                <th className="px-3 py-3">Category / Location</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#5C6460]">
                    Loading jobs...
                  </td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#5C6460]">
                    No jobs found.
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr
                    key={j._id}
                    onClick={() => openJobDetail(j._id)}
                    className="cursor-pointer border-b border-[#E2E6E3] transition last:border-0 hover:bg-[#F7F8F6]"
                  >
                    <td className="px-3 py-3 font-medium">
                      {j.title}{' '}
                      {j.classification === 'hot' && (
                        <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          HOT
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">{j.companyId?.name || '—'}</td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">
                      {j.category} • {j.location}
                    </td>
                    <td className="px-3 py-3 text-xs capitalize">{j.status.replace('_', ' ')}</td>
                    <td className="px-3 py-3 space-x-2 text-xs">
                      {j.classification !== 'hot' && (
                        <button
                          onClick={() => handleDecision(j._id, 'approve')}
                          className="rounded-lg border border-[#1E354D] px-2.5 py-1 text-[#1E354D]"
                        >
                          Approve/Publish
                        </button>
                      )}
                      <button
                        onClick={() => handleDecision(j._id, 'pause')}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1"
                      >
                        Pause
                      </button>
                      <button
                        onClick={() => handleDecision(j._id, 'close')}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1"
                      >
                        Close
                      </button>
                      <button
                        onClick={() => handleDecision(j._id, 'reject')}
                        className="rounded-lg border border-red-300 px-2.5 py-1 text-red-700"
                      >
                        Reject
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
