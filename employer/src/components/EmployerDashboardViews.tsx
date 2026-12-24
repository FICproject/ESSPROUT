import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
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
            <span className="font-semibold capitalize text-[#2C4364]">
              {overview?.company?.verificationStatus?.replace('_', ' ') || 'pending'}
            </span>
            {' • '}Pending Invoices: {formatINR(overview?.pendingInvoicesINR ?? 0)}
          </p>
        </div>
        <Link
          to="/employer/job-postings"
          className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
        >
          Manage Jobs
        </Link>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <p className="text-xs font-medium text-[#5C6460]">{s.label}</p>
            <p className="mt-2 font-sans text-2xl font-bold text-[#151515]">{s.value}</p>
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

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold">Company Branches &amp; Recruitment Progress</h2>
          <Link to="/employer/hr-management" className="text-xs font-semibold text-[#2C4364] hover:underline">
            Manage Branches &amp; HR Managers →
          </Link>
        </div>
        {!overview?.branches || overview.branches.length === 0 ? (
          <p className="mt-2 text-xs text-[#5C6460]">
            No branches configured yet. Add branches and assign HR Managers in HR Management.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6E3] text-[#5C6460] uppercase">
                  <th className="px-3 py-2">Branch</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Location</th>
                  <th className="px-3 py-2">Assigned HR Manager</th>
                  <th className="px-3 py-2">Vacancies</th>
                  <th className="px-3 py-2">Published</th>
                  <th className="px-3 py-2">Applications</th>
                </tr>
              </thead>
              <tbody>
                {overview.branches.map((b: any) => (
                  <tr key={b._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-2 font-semibold text-[#151515]">{b.name}</td>
                    <td className="px-3 py-2 font-mono">{b.code}</td>
                    <td className="px-3 py-2 text-[#5C6460]">{b.location}</td>
                    <td className="px-3 py-2">
                      {b.hrManager ? (
                        <span>{b.hrManager.fullName} ({b.hrManager.email})</span>
                      ) : (
                        <span className="text-amber-700">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-medium">{b.totalVacancies ?? 0}</td>
                    <td className="px-3 py-2 text-[#2C4364] font-medium">{b.publishedVacancies ?? 0}</td>
                    <td className="px-3 py-2 font-medium">{b.totalApplications ?? 0}</td>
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
          <span className="rounded-full bg-[#EAEFF5] px-3 py-1 text-xs font-semibold capitalize text-[#1F3048]">
            {company?.verificationStatus?.replace('_', ' ') || 'pending'}
          </span>
        </div>
        {company?.verificationReason && (
          <p className="mt-2 text-xs text-amber-800">Admin Note: {company.verificationReason}</p>
        )}
        {error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        {feedback && <div className="mt-3 rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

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
              <button type="submit" className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white">
                Save Company Details
              </button>
              {company && ['docs_requested', 'rejected'].includes(company.verificationStatus) && (
                <button type="button" onClick={handleSubmitVerification} className="rounded-xl border border-[#2C4364] px-5 py-2 text-xs font-semibold text-[#2C4364]">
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

export function HrManagementView({ isCompanyOwner = true }: { isCompanyOwner?: boolean }) {
  const [users, setUsers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [branchForm, setBranchForm] = useState({ name: '', code: '', location: '', address: '' });
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'employer_hr' as 'employer_hr' | 'recruitment_manager',
    branchId: '',
  });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const load = () => {
    Promise.all([
      employerApi.get('/companies/hr-accounts'),
      employerApi.get('/companies/branches'),
    ])
      .then(([uRes, bRes]) => {
        setUsers(uRes.data?.data ?? []);
        setBranches(bRes.data?.data ?? []);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load branch & HR data.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await employerApi.post('/companies/branches', branchForm);
      setFeedback(`Branch "${branchForm.name}" created.`);
      setBranchForm({ name: '', code: '', location: '', address: '' });
      setShowBranchForm(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create branch.');
    }
  };

  const [editingBranch, setEditingBranch] = useState<any | null>(null);
  const [editBranchForm, setEditBranchForm] = useState({ name: '', code: '', location: '' });

  useEffect(() => {
    if (!feedback && !error) return;
    const timer = setTimeout(() => {
      setFeedback('');
      setError('');
    }, 5000);
    return () => clearTimeout(timer);
  }, [feedback, error]);

  const handleAssignManager = async (branchId: string, hrManagerId: string) => {
    if (!hrManagerId) return;
    setError('');
    setFeedback('');
    try {
      await employerApi.patch(`/companies/branches/${branchId}/assign-manager`, { hrManagerId });
      setFeedback('Branch HR Manager assigned.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to assign HR Manager.');
    }
  };

  const handleToggleBranchStatus = async (branch: any) => {
    setError('');
    setFeedback('');
    try {
      const nextActive = branch.isActive === false;
      await employerApi.patch(`/companies/branches/${branch._id}`, { isActive: nextActive });
      setFeedback(`Branch "${branch.name}" ${nextActive ? 'activated' : 'suspended'}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update branch status.');
    }
  };

  const handleDeleteBranch = async (branch: any) => {
    if (!window.confirm(`Delete branch "${branch.name}" (${branch.code})?`)) return;
    setError('');
    setFeedback('');
    try {
      await employerApi.delete(`/companies/branches/${branch._id}`);
      setFeedback(`Branch "${branch.name}" deleted.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to delete branch.');
    }
  };

  const handleSaveEditBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    setError('');
    setFeedback('');
    try {
      await employerApi.patch(`/companies/branches/${editingBranch._id}`, editBranchForm);
      setFeedback(`Branch "${editBranchForm.name}" updated.`);
      setEditingBranch(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update branch.');
    }
  };

  const handleAddHr = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const payload: any = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
      };
      if (form.branchId) {
        if (form.role === 'recruitment_manager') {
          payload.assignedBranchIds = [form.branchId];
        } else {
          payload.branchId = form.branchId;
        }
      }
      await employerApi.post('/companies/hr-accounts', payload);
      setFeedback(`Added ${form.role === 'recruitment_manager' ? 'Branch HR Manager' : 'HR Employee'} ${form.email}.`);
      setForm({ fullName: '', email: '', phone: '', password: '', role: 'employer_hr', branchId: '' });
      setShowAddForm(false);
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

  const hrManagers = users.filter((u) => u.role === 'recruitment_manager');

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold">Branch &amp; HR User Management</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            {isCompanyOwner
              ? 'Create company branches, assign a dedicated HR Manager to each branch, and manage branch HR employees.'
              : 'Add and manage HR employees for your assigned branch.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isCompanyOwner && (
            <button
              type="button"
              onClick={() => setShowBranchForm(true)}
              className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
            >
              + Add Branch
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
          >
            {showAddForm ? 'Close' : '+ Add HR'}
          </button>
        </div>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

      {isCompanyOwner && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
          <h2 className="font-serif text-lg font-bold">Company Branches</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                <th className="px-3 py-2">Branch</th>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Location</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Assigned HR Manager</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-xs text-[#5C6460]">No branches created yet.</td>
                </tr>
              ) : (
                branches.map((b) => (
                  <tr key={b._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-2 font-medium">{b.name}</td>
                    <td className="px-3 py-2 font-mono text-xs">{b.code}</td>
                    <td className="px-3 py-2 text-xs text-[#5C6460]">{b.location}</td>
                    <td className="px-3 py-2 text-xs">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          b.isActive === false
                            ? 'bg-red-50 text-red-700'
                            : 'bg-[#EAEFF5] text-[#1F3048]'
                        }`}
                      >
                        {b.isActive === false ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      <select
                        value={b.hrManagerId?._id ?? b.hrManagerId ?? ''}
                        onChange={(e) => handleAssignManager(b._id, e.target.value)}
                        className="rounded-lg border border-[#E2E6E3] px-2 py-1 text-xs"
                      >
                        <option value="">Select HR Manager...</option>
                        {hrManagers.map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.fullName} ({m.email})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBranch(b);
                            setEditBranchForm({
                              name: b.name || '',
                              code: b.code || '',
                              location: b.location || '',
                            });
                          }}
                          className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 text-[11px] font-semibold text-[#151515] hover:border-[#2C4364] hover:text-[#2C4364]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBranchStatus(b)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            b.isActive === false
                              ? 'border-[#2C4364]/40 text-[#1F3048] hover:bg-[#EAEFF5]'
                              : 'border-amber-300 text-amber-800 hover:bg-amber-50'
                          }`}
                        >
                          {b.isActive === false ? 'Activate' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBranch(b)}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {editingBranch && isCompanyOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#151515]">Edit Branch</h2>
              <button
                type="button"
                onClick={() => setEditingBranch(null)}
                className="text-xs font-semibold text-[#5C6460]"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleSaveEditBranch} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Branch Name</label>
                <input
                  type="text"
                  required
                  value={editBranchForm.name}
                  onChange={(e) => setEditBranchForm((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#2C4364] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Branch Code</label>
                <input
                  type="text"
                  required
                  value={editBranchForm.code}
                  onChange={(e) => setEditBranchForm((p) => ({ ...p, code: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#2C4364] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Location</label>
                <input
                  type="text"
                  required
                  value={editBranchForm.location}
                  onChange={(e) => setEditBranchForm((p) => ({ ...p, location: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#2C4364] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold text-[#5C6460]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBranchForm && isCompanyOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#151515]">Add Company Branch</h2>
              <button
                type="button"
                onClick={() => setShowBranchForm(false)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateBranch} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required placeholder="Branch Name (e.g. Bengaluru HQ)" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input required placeholder="Code (e.g. BLR-01)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input required placeholder="City / Location" value={branchForm.location} onChange={(e) => setBranchForm({ ...branchForm, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input placeholder="Address (optional)" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBranchForm(false)}
                  className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold text-[#5C6460]"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
                  Add Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#151515]">
                {isCompanyOwner ? 'Add HR / Branch Manager' : 'Add HR Employee'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddHr} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Phone (+91)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <div className="relative">
          <input required type={showPassword ? 'text' : 'password'} minLength={8} placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 pr-10 text-sm" />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {isCompanyOwner ? (
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as any })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs">
            <option value="employer_hr">HR Employee</option>
            <option value="recruitment_manager">Branch HR Manager</option>
          </select>
        ) : (
          <input readOnly value="HR Employee" className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] px-3 py-2 text-xs text-[#5C6460]" />
        )}
        <div className="flex gap-2">
          <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-2 py-2 text-xs">
            <option value="">Assign Branch...</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold text-[#5C6460]"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
              Add HR
            </button>
          </div>
        </form>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Assigned Branch(es)</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {(isCompanyOwner
              ? users
              : users.filter((u) => u.role !== 'recruitment_manager')
            ).map((u) => (
              <tr key={u._id} className="border-b border-[#E2E6E3] last:border-0">
                <td className="px-3 py-2 font-medium">{u.fullName}</td>
                <td className="px-3 py-2 text-xs text-[#5C6460]">{u.email}</td>
                <td className="px-3 py-2 text-xs">
                  {u.role === 'recruitment_manager' ? 'Branch HR Manager' : 'HR Employee'}
                </td>
                <td className="px-3 py-2 text-xs text-[#5C6460]">
                  {u.assignedBranchIds?.length
                    ? u.assignedBranchIds.map((b: any) => b.name || b).join(', ')
                    : u.branchId?.name || 'Unassigned'}
                </td>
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
