import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../lib/api';

interface CandidateRow {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  isVerified?: boolean;
  isActive?: boolean;
  jobType?: string;
  classification?: string;
  createdAt?: string;
}

export function CandidatesManagementView() {
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [search, setSearch] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState<'all' | 'normal' | 'hot'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    const candidateClassification = (c.classification || c.jobType || 'normal').toLowerCase();
    const matchesJobType =
      jobTypeFilter === 'all' ||
      (jobTypeFilter === 'hot' && candidateClassification === 'hot') ||
      (jobTypeFilter === 'normal' && candidateClassification !== 'hot');
    return matchesSearch && matchesStatus && matchesJobType;
  });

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
              className="w-full rounded-xl border border-[#E2E6E3] py-2 pl-10 pr-3.5 text-sm focus:border-[#A6101E] focus:outline-none"
            />
          </div>
          <select
            value={jobTypeFilter}
            onChange={(e) => setJobTypeFilter(e.target.value as 'all' | 'normal' | 'hot')}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-sm focus:border-[#A6101E] focus:outline-none"
          >
            <option value="all">All Jobs</option>
            <option value="normal">Normal Job</option>
            <option value="hot">Hot Job</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-sm focus:border-[#A6101E] focus:outline-none"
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
                <th className="py-3 pr-4">Verified</th>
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
                  <tr key={c._id} className="hover:bg-[#F7F8F6]/60">
                    <td className="py-3 pr-4 font-semibold text-[#151515]">{c.fullName}</td>
                    <td className="py-3 pr-4 text-[#5C6460]">{c.email}</td>
                    <td className="py-3 pr-4 text-[#5C6460]">{c.phone || '—'}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.isVerified
                            ? 'bg-[#FBECEE] text-[#7A0C16]'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {c.isVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.isActive !== false
                            ? 'bg-[#FBECEE] text-[#7A0C16]'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {c.isActive !== false ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStatus(c)}
                        className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-xs font-semibold text-[#151515] hover:border-[#A6101E] hover:text-[#A6101E]"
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
