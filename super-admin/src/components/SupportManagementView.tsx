import React, { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';

const STATUS_BADGE: Record<string, string> = {
  open: 'bg-blue-50 text-blue-700 border border-blue-200',
  in_progress: 'bg-amber-50 text-amber-800 border border-amber-200',
  awaiting_user_response: 'bg-purple-50 text-purple-700 border border-purple-200',
  resolved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  closed: 'bg-gray-100 text-gray-600',
  reopened: 'bg-orange-50 text-orange-700 border border-orange-200',
};

export function SupportManagementView() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    if (priorityFilter) params.priority = priorityFilter;
    if (roleFilter) params.role = roleFilter;
    adminApi
      .get('/notifications/support-tickets', { params })
      .then((res) => {
        const list = res.data?.data ?? [];
        setTickets(list);
        if (selected) {
          const updated = list.find((t: any) => t._id === selected._id);
          if (updated) setSelected(updated);
        }
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load tickets.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [statusFilter, priorityFilter, roleFilter]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setError('');
    setFeedback('');
    try {
      await adminApi.post(`/notifications/support-tickets/${selected._id}/reply`, {
        message: replyText.trim(),
        isInternal,
      });
      setReplyText('');
      setIsInternal(false);
      setFeedback(isInternal ? 'Internal note added.' : 'Reply sent to user.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to send reply.');
    }
  };

  const handleUpdateMeta = async (
    ticketId: string,
    patch: { status?: string; priority?: string }
  ) => {
    setError('');
    setFeedback('');
    try {
      await adminApi.patch(`/notifications/support-tickets/${ticketId}/status`, patch);
      setFeedback('Ticket updated.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update ticket.');
    }
  };

  const filtered = tickets.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(t.ticketId || '').toLowerCase().includes(q) ||
      String(t.subject || '').toLowerCase().includes(q) ||
      String(t.userId?.fullName || '').toLowerCase().includes(q) ||
      String(t.userId?.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#151515]">Support Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Review, reply to, and manage support tickets submitted by candidates, employers, and HR users.
        </p>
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

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Ticket ID, subject, name, or email..."
            className="min-w-[220px] flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
          >
            <option value="">All Roles</option>
            <option value="candidate">Candidate</option>
            <option value="company_owner">Company Owner</option>
            <option value="employer_hr">HR Employee</option>
            <option value="recruitment_manager">HR Manager</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="awaiting_user_response">Awaiting User Response</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
            <option value="reopened">Reopened</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <p className="py-6 text-center text-xs text-[#5C6460]">Loading support tickets...</p>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5C6460]">No support tickets found.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6E3] uppercase text-[#5C6460]">
                  <th className="py-2.5 pr-3">Ticket ID</th>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5 pr-3">Subject</th>
                  <th className="py-2.5 pr-3">Priority</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="py-2.5 pr-3 font-mono font-semibold">
                      {t.ticketId || t._id.slice(-6)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#151515]">{t.userId?.fullName || '—'}</p>
                      <p className="text-[11px] text-[#5C6460]">{t.userId?.email || ''}</p>
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-[#5C6460]">
                      {String(t.userRole || t.userId?.role || '—').replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#151515]">{t.subject}</td>
                    <td className="py-2.5 pr-3 capitalize">{t.priority || 'medium'}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          STATUS_BADGE[t.status] || 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {String(t.status || 'open').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(t)}
                        className="rounded-lg bg-[#1E354D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#152638]"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E6E3] pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#5C6460]">
                  {selected.ticketId || selected._id}
                </p>
                <h2 className="font-serif text-lg font-bold text-[#151515]">
                  {selected.subject}
                </h2>
                <p className="text-xs text-[#5C6460]">
                  {selected.userId?.fullName} ({selected.userId?.email}) •{' '}
                  <span className="capitalize">
                    {String(selected.userRole || '').replace(/_/g, ' ')}
                  </span>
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

            <div className="mt-3 flex flex-wrap gap-2">
              <select
                value={selected.status || 'open'}
                onChange={(e) => handleUpdateMeta(selected._id, { status: e.target.value })}
                className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="awaiting_user_response">Awaiting User Response</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="reopened">Reopened</option>
              </select>
              <select
                value={selected.priority || 'medium'}
                onChange={(e) => handleUpdateMeta(selected._id, { priority: e.target.value })}
                className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="low">Priority: Low</option>
                <option value="medium">Priority: Medium</option>
                <option value="high">Priority: High</option>
                <option value="urgent">Priority: Urgent</option>
              </select>
            </div>

            <div className="my-4 flex-1 space-y-2.5 overflow-y-auto text-xs">
              {(selected.messages || []).map((m: any, idx: number) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 ${
                    m.isInternal
                      ? 'border border-amber-200 bg-amber-50'
                      : ['admin', 'super_admin'].includes(m.senderRole)
                        ? 'border border-[#1E354D]/20 bg-[#EAEFF5]'
                        : 'border border-[#E2E6E3] bg-[#F7F8F6]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#5C6460]">
                    <span className="uppercase">
                      {m.senderRole}
                      {m.isInternal ? ' • INTERNAL NOTE' : ''}
                    </span>
                    <span>
                      {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[#151515]">{m.message}</p>
                  {m.attachmentUrl && (
                    <a
                      href={m.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="mt-1.5 inline-block text-[11px] font-semibold text-[#1E354D] underline"
                    >
                      View / Download Attachment
                    </a>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleReply} className="space-y-2 border-t border-[#E2E6E3] pt-3">
              <div className="flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isInternal ? 'Add internal admin note...' : 'Reply to user...'}
                  className="flex-1 rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#152638]"
                >
                  {isInternal ? 'Save Note' : 'Send Reply'}
                </button>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-[#5C6460]">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                />
                Internal note (visible only to Admin)
              </label>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
