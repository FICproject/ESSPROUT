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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [packages, setPackages] = useState<any[]>([]);
  const [pkgForm, setPkgForm] = useState({ name: '', durationDays: 7, priceINR: 499 });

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

  const loadJobs = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    if (search) params.q = search;
    if (statusFilter) params.status = statusFilter;
    if (hotOnly) params.classification = 'hot';

    adminApi
      .get('/admin/jobs', { params })
      .then((res) => setJobs(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load jobs.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJobs();
  }, [statusFilter, hotOnly]);

  const handleDecision = async (jobId: string, action: 'approve' | 'reject' | 'pause' | 'close') => {
    const reason =
      action === 'reject' ? window.prompt('Enter rejection / change request reason:') || 'Rejected by Admin' : undefined;
    try {
      await adminApi.patch(`/jobs/${jobId}/decision`, { action, reason });
      setFeedback(`Job ${action}d successfully.`);
      loadJobs();
    } catch (err: any) {
      setError(err?.response?.data?.message || `Could not ${action} job.`);
    }
  };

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
        <div className="rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] px-4 py-3 text-xs text-[#7A0C16]">
          {feedback}
        </div>
      )}

      {hotOnly && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Hot Job Promotion Packages</h2>
          <form onSubmit={handleCreatePackage} className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Package Name (e.g. 7-Day Boost)" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <input required type="number" min={1} placeholder="Duration (Days)" value={pkgForm.durationDays} onChange={(e) => setPkgForm({ ...pkgForm, durationDays: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <input required type="number" min={1} placeholder="Price (INR)" value={pkgForm.priceINR} onChange={(e) => setPkgForm({ ...pkgForm, priceINR: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-[#A6101E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7A0C16]">+ Add Package</button>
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job title..."
            className="flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          />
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
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#A6101E]"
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
                  <tr key={j._id} className="border-b border-[#E2E6E3] last:border-0">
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
                          className="rounded-lg border border-[#A6101E] px-2.5 py-1 text-[#A6101E]"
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
