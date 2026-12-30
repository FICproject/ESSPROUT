import React, { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  rejected: 'Rejected',
  resubmission_required: 'Resubmission Required',
};

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  pending_approval: 'bg-amber-50 text-amber-800 border border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border border-red-200',
  resubmission_required: 'bg-blue-50 text-blue-700 border border-blue-200',
};

function maskAadhaar(val?: string) {
  if (!val) return '—';
  const digits = val.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function BranchVerificationView() {
  const [branches, setBranches] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    adminApi
      .get('/admin/branches', { params: statusFilter ? { status: statusFilter } : undefined })
      .then((res) => setBranches(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load branches.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleDecision = async (
    branchId: string,
    action: 'approve' | 'reject' | 'request_resubmission'
  ) => {
    setError('');
    setFeedback('');
    let reason: string | undefined;
    if (action === 'reject') {
      const r = window.prompt('Enter mandatory rejection reason:');
      if (!r || !r.trim()) return;
      reason = r.trim();
    } else if (action === 'request_resubmission') {
      const r = window.prompt('Enter required corrections / additional documents:');
      if (!r || !r.trim()) return;
      reason = r.trim();
    }
    try {
      await adminApi.patch(`/admin/branches/${branchId}/decision`, { action, reason });
      setFeedback(`Branch updated (${action.replace('_', ' ')}).`);
      setSelected(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update branch status.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#151515]">Branch Verification</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Review employer branch registrations, KYC documents, and approve or request corrections.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="resubmission_required">Resubmission Required</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#E2E6E3] bg-white p-5">
        {loading ? (
          <p className="py-6 text-center text-xs text-[#5C6460]">Loading branch requests...</p>
        ) : branches.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5C6460]">No branch registrations found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                <th className="px-3 py-2.5">Company</th>
                <th className="px-3 py-2.5">Branch</th>
                <th className="px-3 py-2.5">Location</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Aadhaar</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => {
                const st = b.approvalStatus || 'pending_approval';
                return (
                  <tr key={b._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-3 text-xs">
                      <p className="font-semibold text-[#151515]">{b.companyId?.name || '—'}</p>
                      <p className="text-[#5C6460]">{b.companyId?.email || ''}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-semibold text-[#151515]">{b.name}</p>
                      <p className="font-mono text-[#5C6460]">{b.code}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">{b.location}</td>
                    <td className="px-3 py-3 text-xs">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[st] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {STATUS_LABELS[st] || st}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-[#5C6460]">
                      {maskAadhaar(b.aadhaarNumber)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(b)}
                          className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 text-xs font-medium hover:border-[#1E354D]"
                        >
                          Review
                        </button>
                        {st !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleDecision(b._id, 'approve')}
                            className="rounded-lg bg-[#1E354D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#152638]"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E2E6E3] pb-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#151515]">
                  {selected.name} ({selected.code})
                </h2>
                <p className="text-xs text-[#5C6460]">
                  {selected.companyId?.name} • {selected.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#5C6460]">Owner Aadhaar</p>
                <p className="font-mono font-semibold">
                  {selected.aadhaarNumber
                    ? selected.aadhaarNumber.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1-').slice(0, 14)
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[#5C6460]">Company PAN</p>
                <p className="font-mono font-semibold">{selected.panNumber || '—'}</p>
              </div>
              <div>
                <p className="text-[#5C6460]">GST Number</p>
                <p className="font-mono font-semibold">{selected.gstNumber || '—'}</p>
              </div>
              <div>
                <p className="text-[#5C6460]">CIN Number</p>
                <p className="font-mono font-semibold">{selected.cinNumber || '—'}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[#5C6460]">Complete Branch Address</p>
                <p className="font-medium text-[#151515]">{selected.address || '—'}</p>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E2E6E3] pt-4">
              <p className="text-xs font-semibold text-[#151515]">Submitted Documents</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Aadhaar Document', url: selected.aadhaarDocUrl },
                  { label: 'Company PAN Document', url: selected.panDocUrl },
                  { label: 'Certificate of Incorporation', url: selected.incorporationDocUrl },
                ].map((doc) =>
                  doc.url ? (
                    <a
                      key={doc.label}
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="rounded-lg border border-[#1E354D]/30 bg-[#EAEFF5] px-3 py-1.5 text-xs font-semibold text-[#1E354D] hover:bg-[#dce4ee]"
                    >
                      View / Download {doc.label}
                    </a>
                  ) : (
                    <span
                      key={doc.label}
                      className="rounded-lg border border-[#E2E6E3] bg-[#F7F8F6] px-3 py-1.5 text-xs text-[#5C6460]"
                    >
                      {doc.label}: Not uploaded
                    </span>
                  )
                )}
              </div>
            </div>

            {(selected.rejectionReason || selected.resubmissionNotes) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Remarks:</strong> {selected.rejectionReason || selected.resubmissionNotes}
              </div>
            )}

            {Array.isArray(selected.verificationHistory) &&
              selected.verificationHistory.length > 0 && (
                <div className="space-y-2 border-t border-[#E2E6E3] pt-4">
                  <p className="text-xs font-semibold text-[#151515]">Verification History</p>
                  <div className="space-y-1.5 text-xs">
                    {selected.verificationHistory.map((h: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F8F6] px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold capitalize">
                            {h.action.replace('_', ' ')}
                          </span>
                          {h.remarks ? ` — ${h.remarks}` : ''}
                        </div>
                        <span className="text-[11px] text-[#5C6460]">
                          {h.timestamp ? new Date(h.timestamp).toLocaleString('en-IN') : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E6E3] pt-4">
              <button
                type="button"
                onClick={() => handleDecision(selected._id, 'request_resubmission')}
                className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                Request Resubmission
              </button>
              <button
                type="button"
                onClick={() => handleDecision(selected._id, 'reject')}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Reject
              </button>
              {(selected.approvalStatus || selected.verificationStatus) !== 'approved' ? (
                <button
                  type="button"
                  onClick={() => handleDecision(selected._id, 'approve')}
                  className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#152638]"
                >
                  Approve Branch
                </button>
              ) : (
                <span className="inline-flex items-center rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  Approved
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
