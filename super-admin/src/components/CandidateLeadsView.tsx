import React, { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';

interface LeadRow {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  qualification: string;
  skills: string[];
  experienceYears: number;
  category: string;
  location: string;
  source: string;
  resumeName?: string;
  isActive: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
}

export function CandidateLeadsView() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    qualification: 'Graduate',
    skillsText: '',
    experienceYears: 0,
    category: 'IT & Software',
    location: 'Bengaluru',
    source: 'manual' as 'excel' | 'pdf' | 'resume' | 'manual',
    resumeName: '',
  });

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      adminApi.get('/admin/leads', { params: search ? { q: search } : {} }),
      adminApi.get('/admin/leads/analytics').catch(() => null),
    ])
      .then(([leadsRes, analyticsRes]) => {
        setLeads(leadsRes.data?.data ?? []);
        if (analyticsRes?.data?.data) setAnalytics(analyticsRes.data.data);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load candidate leads.'))
      .finally(() => setLoading(false));
  };

  const handleApproval = async (lead: LeadRow, approvalStatus: 'approved' | 'rejected') => {
    const rejectionReason =
      approvalStatus === 'rejected'
        ? window.prompt(`Rejection reason for ${lead.fullName}:`) || 'Rejected by Admin'
        : undefined;
    try {
      await adminApi.patch(`/admin/leads/${lead._id}/approval`, { approvalStatus, rejectionReason });
      setFeedback(`Lead ${lead.fullName} marked as ${approvalStatus}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update approval status.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await adminApi.post('/admin/leads', {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        qualification: form.qualification,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceYears: Number(form.experienceYears) || 0,
        category: form.category,
        location: form.location,
        source: form.source,
        resumeName: form.resumeName || undefined,
      });
      setFeedback(`Added candidate lead ${form.fullName}.`);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        qualification: 'Graduate',
        skillsText: '',
        experienceYears: 0,
        category: 'IT & Software',
        location: 'Bengaluru',
        source: 'manual',
        resumeName: '',
      });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to add candidate lead.');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    const source = ext === 'xlsx' || ext === 'xls' || ext === 'csv' ? 'excel' : ext === 'pdf' ? 'pdf' : 'resume';
    setForm((prev) => ({ ...prev, source, resumeName: file.name }));
    setFeedback(`Attached "${file.name}". Review or enter candidate details below and click Add Lead.`);
  };

  const handleToggle = async (lead: LeadRow) => {
    try {
      await adminApi.patch(`/admin/leads/${lead._id}`, { isActive: !lead.isActive });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update lead.');
    }
  };

  const handleDelete = async (lead: LeadRow) => {
    try {
      await adminApi.delete(`/admin/leads/${lead._id}`);
      setFeedback(`Deleted lead ${lead.fullName}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to delete lead.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Candidate Leads Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Upload candidate leads from Excel, PDF, or resumes and manage access for subscribed employers.
        </p>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-xs text-[#056B3C]">{feedback}</div>}

      {analytics && (
        <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            { label: 'Total', value: analytics.total ?? 0 },
            { label: 'Approved', value: analytics.approved ?? 0 },
            { label: 'Pending', value: analytics.pending ?? 0 },
            { label: 'Rejected', value: analytics.rejected ?? 0 },
            { label: 'Manual', value: analytics.manual ?? 0 },
            { label: 'Excel/CSV', value: analytics.excel ?? 0 },
            { label: 'PDF', value: analytics.pdf ?? 0 },
            { label: 'OCR/Img', value: analytics.ocr ?? 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-[#E2E6E3] bg-white p-3 text-center">
              <p className="text-[11px] font-medium text-[#5C6460]">{item.label}</p>
              <p className="mt-1 font-sans text-lg font-bold text-[#151515]">{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Add / Upload Candidate Lead</h2>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.pdf,.doc,.docx"
            onChange={handleFileSelect}
            className="text-xs text-[#5C6460]"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input placeholder="Skills (comma separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input type="number" min={0} placeholder="Experience (yrs)" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="rounded-xl bg-[#079B55] px-5 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]">
            + Add Lead
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, skill, email, or location..."
            className="flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          />
          <button
            type="button"
            onClick={load}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold hover:bg-[#F7F8F6]"
          >
            Search
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                <th className="px-3 py-2">Candidate</th>
                <th className="px-3 py-2">Qualification</th>
                <th className="px-3 py-2">Skills</th>
                <th className="px-3 py-2">Location</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2">Approval</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-3 py-4 text-xs text-[#5C6460]">Loading leads...</td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan={8} className="px-3 py-4 text-xs text-[#5C6460]">No candidate leads uploaded yet.</td></tr>
              ) : (
                leads.map((l) => (
                  <tr key={l._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-2">
                      <p className="font-medium">{l.fullName}</p>
                      <p className="text-xs text-[#5C6460]">{l.email} • {l.phone}</p>
                    </td>
                    <td className="px-3 py-2 text-xs">{l.qualification} ({l.experienceYears} yrs)</td>
                    <td className="px-3 py-2 text-xs text-[#5C6460]">{(l.skills ?? []).join(', ') || '—'}</td>
                    <td className="px-3 py-2 text-xs">{l.location}</td>
                    <td className="px-3 py-2 text-xs uppercase">{l.source}</td>
                    <td className="px-3 py-2 text-xs capitalize">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          l.approvalStatus === 'approved'
                            ? 'bg-[#E6F5ED] text-[#056B3C]'
                            : l.approvalStatus === 'rejected'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {l.approvalStatus || 'pending'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs">{l.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-2 text-xs space-x-1.5 whitespace-nowrap">
                      {l.approvalStatus !== 'approved' && (
                        <button type="button" onClick={() => handleApproval(l, 'approved')} className="rounded-lg bg-[#079B55] px-2.5 py-1 text-white">
                          Approve
                        </button>
                      )}
                      {l.approvalStatus !== 'rejected' && (
                        <button type="button" onClick={() => handleApproval(l, 'rejected')} className="rounded-lg border border-red-300 px-2.5 py-1 text-red-700">
                          Reject
                        </button>
                      )}
                      <button type="button" onClick={() => handleToggle(l)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">
                        {l.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => handleDelete(l)} className="rounded-lg border border-red-300 px-2.5 py-1 text-red-700">
                        Delete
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
