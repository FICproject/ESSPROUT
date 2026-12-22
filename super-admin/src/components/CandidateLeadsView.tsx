import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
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

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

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

  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFeedback('');

    const ext = file.name.split('.').pop()?.toLowerCase();
    const source = ext === 'xlsx' || ext === 'xls' || ext === 'csv' ? 'excel' : ext === 'pdf' ? 'pdf' : 'resume';
    setForm((prev) => ({ ...prev, source, resumeName: file.name }));

    if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
      try {
        let rows: Array<Record<string, unknown>> = [];
        if (ext === 'csv') {
          const text = await file.text();
          const wb = XLSX.read(text, { type: 'string' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
        } else {
          const buffer = await file.arrayBuffer();
          const wb = XLSX.read(buffer, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
        }

        if (rows.length === 0) {
          setError(`"${file.name}" does not contain any candidate rows.`);
          e.target.value = '';
          return;
        }

        const getVal = (row: Record<string, unknown>, keys: string[]) => {
          for (const [k, v] of Object.entries(row)) {
            const norm = k.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (keys.includes(norm) && v !== undefined && v !== null && String(v).trim() !== '') {
              return String(v).trim();
            }
          }
          return '';
        };

        let added = 0;
        let skipped = 0;
        let failed = 0;
        let lastError = '';

        for (let idx = 0; idx < rows.length; idx += 1) {
          const row = rows[idx];
          const rawCandidate = getVal(row, ['fullname', 'name', 'candidate', 'candidatename', 'studentname', 'applicantname']);
          let email = getVal(row, ['email', 'emailid', 'emailaddress', 'mail', 'mailid']);
          let phone = getVal(row, ['phone', 'phoneno', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber', 'contact', 'contactno', 'contactnumber', 'whatsapp']);

          // If email/phone are embedded inside Candidate cell, extract them
          if (!email && rawCandidate) {
            const emailMatch = rawCandidate.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
            if (emailMatch) email = emailMatch[0];
          }
          if (!phone && rawCandidate) {
            const phoneMatch = rawCandidate.match(/(\+?\d[\d\s-]{8,14}\d)/);
            if (phoneMatch) phone = phoneMatch[0].replace(/\s+/g, '');
          }

          let fullName = rawCandidate;
          if (fullName) {
            fullName = fullName
              .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
              .replace(/(\+?\d[\d\s-]{8,14}\d)/g, '')
              .replace(/[•|,\-–—]+/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
          }

          if (!fullName) {
            failed += 1;
            if (!lastError) {
              const found = Object.keys(row).filter(Boolean).join(', ');
              lastError = `Missing candidate name. Found columns: ${found}`;
            }
            continue;
          }

          if (!email) {
            const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'candidate';
            email = `${slug}.${idx + 1}@lead.essprout.local`;
          }
          if (!phone || phone.length < 6) {
            phone = '0000000000';
          }

          const skillsRaw = getVal(row, ['skills', 'skill', 'keyskills', 'technicalskills', 'skillset']);
          const expRaw = getVal(row, ['experience', 'experienceyears', 'exp', 'years', 'totalexperience', 'expyrs']);
          const rawSource = getVal(row, ['source']).toLowerCase();
          const source: 'excel' | 'pdf' | 'resume' | 'manual' =
            rawSource === 'pdf' ? 'pdf' : rawSource === 'resume' ? 'resume' : rawSource === 'manual' ? 'manual' : 'excel';

          const payload = {
            fullName,
            email,
            phone,
            qualification: getVal(row, ['qualification', 'education', 'degree', 'highestqualification']) || 'Graduate',
            skills: skillsRaw ? skillsRaw.split(/[;|,]/).map((s) => s.trim()).filter(Boolean) : [],
            experienceYears: Number.parseFloat(expRaw) || 0,
            category: getVal(row, ['category', 'domain', 'department', 'role', 'jobrole']) || 'IT & Software',
            location: getVal(row, ['location', 'city', 'address', 'currentlocation', 'preferredlocation']) || 'Bengaluru',
            source,
            resumeName: file.name,
          };

          try {
            await adminApi.post('/admin/leads', payload);
            added += 1;
          } catch (err: any) {
            if (err?.response?.status === 409) {
              skipped += 1;
            } else {
              failed += 1;
              if (!lastError) {
                lastError = err?.response?.data?.message || err?.message || 'Request failed';
              }
            }
          }
        }

        const parts = [`Uploaded "${file.name}": ${added} added`];
        if (skipped > 0) parts.push(`${skipped} duplicate(s) skipped`);
        if (failed > 0) parts.push(`${failed} invalid/failed`);
        if (added === 0 && lastError) {
          setError(`${parts.join(', ')}. Reason: ${lastError}`);
        } else {
          setFeedback(`${parts.join(', ')}.`);
        }
        load();
      } catch (err: any) {
        setError(err?.message || `Failed to read "${file.name}".`);
      } finally {
        e.target.value = '';
      }
      return;
    }

    setFeedback(`Attached "${file.name}". Automatic bulk import supports .xlsx, .xls, and .csv files — for PDF/DOC resumes, enter candidate details above and click + Add Lead.`);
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
    <div className="min-w-0 max-w-full space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Candidate Leads Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Upload candidate leads from Excel, PDF, or resumes and manage access for subscribed employers.
        </p>
      </div>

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
            className="max-w-full text-xs text-[#5C6460] file:mr-2 file:cursor-pointer file:rounded-lg file:border file:border-[#E2E6E3] file:bg-[#F7F8F6] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#151515] hover:file:bg-[#E6F5ED]"
          />
        </div>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}
        {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-2.5 text-xs text-[#056B3C]">{feedback}</div>}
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

      <div className="min-w-0 max-w-full rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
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
                    <td className="px-3 py-2 text-xs">
                      <span className="uppercase">{l.source}</span>
                      {l.resumeName && <p className="text-[11px] text-[#5C6460] truncate max-w-[140px]" title={l.resumeName}>{l.resumeName}</p>}
                    </td>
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
