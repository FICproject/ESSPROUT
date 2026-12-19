import React, { useEffect, useState } from 'react';
import { formatDateTimeIST } from '@essprout/utils';
import { adminApi } from '../lib/api';

interface CompanyRow {
  _id: string;
  name: string;
  email: string;
  industry: string;
  location: string;
  verificationStatus: string;
  ownerId?: { fullName: string; email: string };
  createdAt: string;
}

export function EmployersView() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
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
        <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-xs text-[#056B3C]">
          {feedback}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex items-center gap-3">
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
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#079B55]"
          >
            Refresh
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs font-semibold uppercase text-[#5C6460]">
                <th className="px-3 py-3">Company</th>
                <th className="px-3 py-3">Owner</th>
                <th className="px-3 py-3">Industry / Location</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#5C6460]">
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#5C6460]">
                    No companies found.
                  </td>
                </tr>
              ) : (
                companies.map((c) => (
                  <tr key={c._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-3 font-medium">{c.name}</td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">
                      {c.ownerId?.fullName || '—'} ({c.ownerId?.email || c.email})
                    </td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">
                      {c.industry} • {c.location}
                    </td>
                    <td className="px-3 py-3 text-xs capitalize">{c.verificationStatus.replace('_', ' ')}</td>
                    <td className="px-3 py-3">
                      <button
                        onClick={() => openVerification(c._id)}
                        className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-xs font-medium hover:border-[#079B55] hover:text-[#079B55]"
                      >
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

      {detail?.company && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">
              {detail.company.name} — {detail.company.verificationStatus}
            </h2>
            <button onClick={() => setDetail(null)} className="text-xs text-[#5C6460]">
              Close
            </button>
          </div>
          <p className="text-xs text-[#5C6460]">
            Email: {detail.company.email} • Phone: {detail.company.phone} • Location:{' '}
            {detail.company.location}
          </p>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">Verification Documents</h3>
            {(detail.signedDocuments ?? []).length === 0 ? (
              <p className="mt-1 text-xs text-[#5C6460]">No documents uploaded.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-xs">
                {detail.signedDocuments.map((d: any) => (
                  <li key={d.key}>
                    <a href={d.url} target="_blank" rel="noreferrer" className="text-[#079B55] underline">
                      {d.key}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-[#5C6460]">Authorised Company Users</h3>
            <div className="mt-1 space-y-1 text-xs">
              {(detail.authorisedUsers ?? []).map((u: any) => (
                <div key={u._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                  <span>{u.fullName} ({u.email})</span>
                  <span className="capitalize">{u.role.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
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
                  className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white"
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
                <button
                  onClick={() => handleDecision(detail.company._id, 'rejected')}
                  className="rounded-xl border border-red-300 px-4 py-2 text-xs font-semibold text-red-700"
                >
                  Reject
                </button>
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
