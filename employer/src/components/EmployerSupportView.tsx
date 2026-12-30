import React, { useEffect, useState } from 'react';
import { employerApi } from '../lib/api';

const EMPLOYER_CATEGORIES = [
  { value: 'other', label: 'Company Registration' },
  { value: 'other', label: 'Company Verification' },
  { value: 'other', label: 'Branch Management' },
  { value: 'profile', label: 'HR Management' },
  { value: 'application', label: 'Job Posting' },
  { value: 'application', label: 'Hot Jobs' },
  { value: 'application', label: 'Candidate Applications' },
  { value: 'other', label: 'Lead Management' },
  { value: 'billing', label: 'Subscription and Payments' },
  { value: 'billing', label: 'Refunds' },
  { value: 'profile', label: 'Login and Account Issues' },
  { value: 'technical', label: 'Technical Issues' },
  { value: 'other', label: 'Other' },
];

const STATUS_BADGE: Record<string, string> = {
  open: 'bg-blue-50 text-blue-700 border border-blue-200',
  in_progress: 'bg-amber-50 text-amber-800 border border-amber-200',
  awaiting_user_response: 'bg-purple-50 text-purple-700 border border-purple-200',
  resolved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  closed: 'bg-gray-100 text-gray-600',
  reopened: 'bg-orange-50 text-orange-700 border border-orange-200',
};

export function EmployerSupportView() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [form, setForm] = useState({
    subject: '',
    categoryLabel: 'Technical Issues',
    priority: 'medium',
    message: '',
    attachmentUrl: '',
  });
  const [replyText, setReplyText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    employerApi
      .get('/notifications/support-tickets')
      .then((res) => {
        const list = res.data?.data ?? [];
        setTickets(list);
        if (selectedTicket) {
          const updated = list.find((t: any) => t._id === selectedTicket._id);
          if (updated) setSelectedTicket(updated);
        }
      })
      .catch(() => setTickets([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleFileUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, attachmentUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const cat =
      EMPLOYER_CATEGORIES.find((c) => c.label === form.categoryLabel)?.value || 'other';
    try {
      await employerApi.post('/notifications/support-tickets', {
        subject: `[${form.categoryLabel}] ${form.subject.trim()}`,
        category: cat,
        priority: form.priority,
        message: form.message.trim(),
        attachmentUrl: form.attachmentUrl || undefined,
      });
      setFeedback('Support ticket submitted. Admin will review and respond shortly.');
      setForm({
        subject: '',
        categoryLabel: 'Technical Issues',
        priority: 'medium',
        message: '',
        attachmentUrl: '',
      });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit support ticket.');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setError('');
    try {
      await employerApi.post(`/notifications/support-tickets/${selectedTicket._id}/reply`, {
        message: replyText.trim(),
      });
      setReplyText('');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to send reply.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#151515]">Support</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Raise a support ticket and communicate directly with ESSPROUT Admin.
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

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
        <h2 className="font-serif text-lg font-bold text-[#151515]">Raise Support Ticket</h2>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#151515]">Subject *</label>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Brief summary of your issue"
              className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#151515]">
              Issue Category *
            </label>
            <select
              value={form.categoryLabel}
              onChange={(e) => setForm({ ...form, categoryLabel: e.target.value })}
              className="w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm"
            >
              {EMPLOYER_CATEGORIES.map((c) => (
                <option key={c.label} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#151515]">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#151515]">
              Issue Description *
            </label>
            <textarea
              required
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Describe the issue in detail..."
              className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#151515]">
              Optional Attachment (PDF/JPG/PNG, max 5 MB)
            </label>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-xs"
            />
            {form.attachmentUrl && (
              <p className="mt-1 text-[11px] font-medium text-emerald-700">✓ Attachment ready</p>
            )}
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
            >
              Submit Ticket
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
        <h2 className="font-serif text-lg font-bold text-[#151515]">
          My Tickets ({tickets.length})
        </h2>
        {loading ? (
          <p className="mt-3 text-xs text-[#5C6460]">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="mt-3 text-xs text-[#5C6460]">No support tickets raised yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6E3] uppercase text-[#5C6460]">
                  <th className="py-2 pr-3">Ticket ID</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Updated</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="py-2.5 pr-3 font-mono font-semibold">{t.ticketId || t._id.slice(-6)}</td>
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
                    <td className="py-2.5 pr-3 text-[#5C6460]">
                      {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(t)}
                        className="rounded-lg border border-[#2C4364] px-2.5 py-1 text-[11px] font-semibold text-[#2C4364] hover:bg-[#EAEFF5]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E2E6E3] pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#5C6460]">
                  {selectedTicket.ticketId || selectedTicket._id}
                </p>
                <h3 className="font-serif text-lg font-bold text-[#151515]">
                  {selectedTicket.subject}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <div className="my-4 flex-1 space-y-2.5 overflow-y-auto text-xs">
              {(selectedTicket.messages || []).map((m: any, idx: number) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 ${
                    ['admin', 'super_admin'].includes(m.senderRole)
                      ? 'border border-[#2C4364]/20 bg-[#EAEFF5]'
                      : 'border border-[#E2E6E3] bg-[#F7F8F6]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#5C6460]">
                    <span className="uppercase">{m.senderRole}</span>
                    <span>
                      {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[#151515]">{m.message}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleReply} className="flex gap-2 border-t border-[#E2E6E3] pt-3">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
