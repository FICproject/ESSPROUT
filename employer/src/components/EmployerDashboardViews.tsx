import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { employerApi } from '../lib/api';

export function EmployerDashboardView() {
  const [overview, setOverview] = useState<any>(null);
  const [billing, setBilling] = useState<{ invoices: any[]; payments: any[] }>({ invoices: [], payments: [] });
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      employerApi.get('/companies/overview'),
      employerApi.get('/payments/me'),
      employerApi.get('/notifications/me'),
    ])
      .then(([ovRes, payRes, notifRes]) => {
        setOverview(ovRes.data?.data ?? null);
        setBilling({
          invoices: payRes.data?.data?.invoices ?? [],
          payments: payRes.data?.data?.payments ?? [],
        });
        setNotifications(notifRes.data?.data?.items ?? []);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load company dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-[#5C6460]">Loading company overview...</p>;
  }

  const stats = [
    { label: 'Total Jobs', value: overview?.totalJobs ?? 0 },
    { label: 'Active Vacancies', value: overview?.activeVacancies ?? 0 },
    { label: 'Total Applicants', value: overview?.totalApplicants ?? 0 },
    { label: 'Shortlisted', value: overview?.shortlistedApplicants ?? 0 },
    { label: 'Rejected', value: overview?.rejectedApplicants ?? 0 },
    { label: 'Upcoming Interviews', value: overview?.upcomingInterviews ?? 0 },
    { label: 'Selected / Joined', value: overview?.selectedAndJoined ?? 0 },
    { label: 'Managed Requests', value: overview?.managedRequestsCount ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#151515]">
            {overview?.company?.name || 'Company Owner & HR Workspace'}
          </h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Verification Status:{' '}
            <span className="font-semibold capitalize text-[#079B55]">
              {overview?.company?.verificationStatus?.replace('_', ' ') || 'pending'}
            </span>
            {' • '}Pending Invoices: {formatINR(overview?.pendingInvoicesINR ?? 0)}
          </p>
        </div>
        <Link
          to="/employer/job-postings"
          className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
        >
          Manage Jobs
        </Link>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{s.label}</p>
            <p className="mt-2 font-serif text-2xl font-bold text-[#151515]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Recent Invoices &amp; Payments</h2>
          {billing.invoices.length === 0 && billing.payments.length === 0 ? (
            <p className="mt-2 text-xs text-[#5C6460]">No invoices or payments yet.</p>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              {billing.invoices.slice(0, 5).map((inv) => (
                <div key={inv._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>Invoice {inv.invoiceNumber}</span>
                  <span>{formatINR(inv.totalINR)} • {inv.status}</span>
                </div>
              ))}
              {billing.payments.slice(0, 5).map((p) => (
                <div key={p._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>Payment ({p.purpose})</span>
                  <span>{formatINR(p.amountINR)} • {p.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Notifications</h2>
          {notifications.length === 0 ? (
            <p className="mt-2 text-xs text-[#5C6460]">No notifications yet.</p>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              {notifications.slice(0, 5).map((n) => (
                <div key={n._id} className="border-b border-[#E2E6E3] pb-1.5 last:border-0">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-[#5C6460]">{n.message} • {formatDateTimeIST(n.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CompanyProfileView({
  isOwner,
  onStatusUpdated,
}: {
  isOwner: boolean;
  onStatusUpdated?: () => void;
}) {
  const [company, setCompany] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    website: '',
    industry: '',
    size: '',
    location: '',
    address: '',
  });
  const [docType, setDocType] = useState<'gst' | 'pan' | 'incorporation' | 'other'>('gst');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([employerApi.get('/companies/me'), employerApi.get('/companies/documents')])
      .then(([cRes, dRes]) => {
        const c = cRes.data?.data;
        if (c) {
          setCompany(c);
          setForm({
            name: c.name || '',
            email: c.email || '',
            phone: c.phone || '',
            website: c.website || '',
            industry: c.industry || '',
            size: c.size || '',
            location: c.location || '',
            address: c.address || '',
          });
        }
        setDocs(dRes.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      if (company) {
        await employerApi.put('/companies/me', form);
      } else {
        await employerApi.post('/companies', form);
      }
      setFeedback('Company profile saved.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save company profile.');
    }
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const { data } = await employerApi.post('/storage/signed-upload', {
        category: 'company_doc',
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size || 1024,
      });
      const s3Key = data?.data?.key;
      if (s3Key) {
        await employerApi.post('/companies/documents', {
          docType,
          fileName: file.name,
          s3Key,
        });
        setFeedback(`Document "${file.name}" attached.`);
        load();
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to attach verification document.');
    }
  };

  const handleSubmitVerification = async () => {
    setError('');
    try {
      await employerApi.post('/companies/me/submit-verification');
      setFeedback('Submitted for Admin verification.');
      load();
      onStatusUpdated?.();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not submit for verification.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-bold">Company Profile &amp; Verification</h1>
          <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold capitalize text-[#056B3C]">
            {company?.verificationStatus?.replace('_', ' ') || 'pending'}
          </span>
        </div>
        {company?.verificationReason && (
          <p className="mt-2 text-xs text-amber-800">Admin Note: {company.verificationReason}</p>
        )}
        {error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        {feedback && <div className="mt-3 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

        <form onSubmit={handleSave} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input required disabled={!isOwner} placeholder="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required disabled={!isOwner} type="email" placeholder="Company Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required disabled={!isOwner} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input disabled={!isOwner} placeholder="Website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required disabled={!isOwner} placeholder="Industry" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input required disabled={!isOwner} placeholder="Location (City)" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input disabled={!isOwner} placeholder="Company Size (e.g. 50-200)" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <input disabled={!isOwner} placeholder="Registered Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          {isOwner && (
            <div className="sm:col-span-2 flex flex-wrap gap-3 pt-2">
              <button type="submit" className="rounded-xl bg-[#079B55] px-5 py-2 text-xs font-semibold text-white">
                Save Company Details
              </button>
              {company && ['docs_requested', 'rejected'].includes(company.verificationStatus) && (
                <button type="button" onClick={handleSubmitVerification} className="rounded-xl border border-[#079B55] px-5 py-2 text-xs font-semibold text-[#079B55]">
                  Resubmit for Admin Verification
                </button>
              )}
            </div>
          )}
        </form>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 space-y-3">
        <h2 className="font-serif text-lg font-bold">Verification Documents</h2>
        <div className="flex flex-wrap items-center gap-3">
          <select value={docType} onChange={(e) => setDocType(e.target.value as any)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs">
            <option value="gst">GST Certificate</option>
            <option value="pan">Company PAN</option>
            <option value="incorporation">Certificate of Incorporation</option>
            <option value="other">Other</option>
          </select>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={handleUploadDoc} className="text-xs text-[#5C6460]" />
        </div>
        <div className="space-y-1.5 text-xs">
          {docs.map((d) => (
            <div key={d._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
              <span>{d.docType.toUpperCase()}: {d.fileName}</span>
              <span className="capitalize text-[#5C6460]">{d.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HrManagementView() {
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = () => {
    employerApi
      .get('/companies/hr-accounts')
      .then((res) => setUsers(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load HR users.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddHr = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await employerApi.post('/companies/hr-accounts', form);
      setFeedback(`Added Employer HR user ${form.email}.`);
      setForm({ fullName: '', email: '', phone: '', password: '' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to add HR user.');
    }
  };

  const toggleStatus = async (u: any) => {
    try {
      await employerApi.patch(`/companies/hr-accounts/${u._id}/status`, { isActive: !u.isActive });
      setFeedback(`User ${u.email} ${u.isActive ? 'deactivated' : 'activated'}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold">Company User Management</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Invite and manage authorised Employer HR users scoped to your company.</p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-3 text-xs text-[#056B3C]">{feedback}</div>}

      <form onSubmit={handleAddHr} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-5">
        <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Phone (+91)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="password" minLength={8} placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">+ Add HR User</button>
      </form>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-b border-[#E2E6E3] last:border-0">
                <td className="px-3 py-2 font-medium">{u.fullName}</td>
                <td className="px-3 py-2 text-xs text-[#5C6460]">{u.email}</td>
                <td className="px-3 py-2 text-xs">Employer HR</td>
                <td className="px-3 py-2 text-xs">{u.isActive ? 'Active' : 'Inactive'}</td>
                <td className="px-3 py-2 text-xs">
                  <button onClick={() => toggleStatus(u)} className="rounded-lg border border-[#E2E6E3] px-3 py-1">
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
