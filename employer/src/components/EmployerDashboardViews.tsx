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
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '',
    legalName: '',
    displayName: '',
    email: '',
    phone: '',
    website: '',
    industry: '',
    description: '',
    country: 'India',
    state: '',
    district: '',
    city: '',
    areaStreet: '',
    pinCode: '',
    address: '',
    location: '',
    businessType: '',
    yearOfEstablishment: '',
    size: '',
    totalEmployees: '',
    businessCategory: '',
    linkedinUrl: '',
    socialLinks: '',
    pan: '',
    cinOrLlpin: '',
    gstin: '',
    tan: '',
    contactPersonName: '',
    contactPersonDesignation: '',
    contactPersonEmail: '',
    contactPersonPhone: '',
    contactPersonAltPhone: '',
    aboutCompany: '',
    mission: '',
    vision: '',
    benefits: '',
    workplaceType: 'Office',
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
            legalName: c.legalName || c.name || '',
            displayName: c.displayName || c.name || '',
            email: c.email || '',
            phone: c.phone || '',
            website: c.website || '',
            industry: c.industry || '',
            description: c.description || '',
            country: c.country || 'India',
            state: c.state || '',
            district: c.district || '',
            city: c.city || c.location || '',
            areaStreet: c.areaStreet || '',
            pinCode: c.pinCode || '',
            address: c.address || '',
            location: c.location || '',
            businessType: c.businessType || '',
            yearOfEstablishment: c.yearOfEstablishment ? String(c.yearOfEstablishment) : '',
            size: c.size || '',
            totalEmployees: c.totalEmployees ? String(c.totalEmployees) : '',
            businessCategory: c.businessCategory || '',
            linkedinUrl: c.linkedinUrl || '',
            socialLinks: c.socialLinks || '',
            pan: c.pan || '',
            cinOrLlpin: c.cinOrLlpin || '',
            gstin: c.gstin || '',
            tan: c.tan || '',
            contactPersonName: c.contactPersonName || '',
            contactPersonDesignation: c.contactPersonDesignation || '',
            contactPersonEmail: c.contactPersonEmail || '',
            contactPersonPhone: c.contactPersonPhone || '',
            contactPersonAltPhone: c.contactPersonAltPhone || '',
            aboutCompany: c.aboutCompany || '',
            mission: c.mission || '',
            vision: c.vision || '',
            benefits: c.benefits || '',
            workplaceType: c.workplaceType || 'Office',
          });
        }
        setDocs(dRes.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const mandatoryChecks = [
    form.legalName,
    form.displayName,
    form.email,
    form.phone,
    form.industry,
    form.description,
    form.country,
    form.state,
    form.district,
    form.city,
    form.areaStreet,
    form.pinCode,
    form.address,
    form.businessType,
    form.yearOfEstablishment,
    form.size,
    form.pan,
    form.contactPersonName,
    form.contactPersonDesignation,
    form.contactPersonEmail,
    form.contactPersonPhone,
  ];
  const filledCount = mandatoryChecks.filter((v) => String(v || '').trim().length > 0).length;
  const completionPct = Math.round((filledCount / mandatoryChecks.length) * 100);
  const isProfileLocked = !isOwner || company?.profileStatus === 'completed';

  const savePayload = async (nextStep?: number, submit = false) => {
    setError('');
    setFeedback('');
    const payload = {
      ...form,
      name: form.displayName || form.name || form.legalName,
      location: form.city || form.location || 'India',
      yearOfEstablishment: form.yearOfEstablishment ? Number(form.yearOfEstablishment) : undefined,
      totalEmployees: form.totalEmployees ? Number(form.totalEmployees) : undefined,
      profileCompletionPercent: completionPct,
      profileStatus: completionPct === 100 ? 'completed' : 'incomplete',
    };
    try {
      if (company) {
        await employerApi.put('/companies/me', payload);
      } else {
        await employerApi.post('/companies', payload);
      }
      setFeedback(
        submit
          ? completionPct === 100
            ? 'Company profile completed! Job Posting is now unlocked.'
            : 'Saved as draft. Complete all mandatory (*) fields to reach 100%.'
          : 'Progress saved.'
      );
      if (nextStep) setStep(nextStep);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save company profile.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePayload(undefined, true);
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
          <div>
            <h1 className="font-serif text-2xl font-bold">Company Profile Setup</h1>
            <p className="mt-0.5 text-xs text-[#5C6460]">
              {company?.profileStatus === 'completed'
                ? 'Company Profile Submitted & Locked — Job Posting is unlocked.'
                : completionPct === 100
                  ? 'All mandatory fields complete — click Submit Profile to lock and unlock Job Posting.'
                  : 'Please complete your company profile to unlock job posting.'}
            </p>
          </div>
          <span className="rounded-full bg-[#EAEFF5] px-3 py-1 text-xs font-semibold text-[#1F3048]">
            {completionPct}% Complete
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EAEFF5]">
          <div
            className="h-full rounded-full bg-[#2C4364] transition-all"
            style={{ width: `${completionPct}%` }}
          />
        </div>
        {company?.profileStatus === 'completed' && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            Your company profile has been submitted and is locked for editing. All submitted details are visible to the Super Admin.
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            [1, '1. Basic Info'],
            [2, '2. Address'],
            [3, '3. Business'],
            [4, '4. Legal'],
            [5, '5. Contact'],
            [6, '6. Branding'],
          ].map(([num, label]) => (
            <button
              key={num}
              type="button"
              onClick={() => setStep(Number(num))}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                step === num
                  ? 'bg-[#2C4364] text-white'
                  : 'border border-[#E2E6E3] bg-white text-[#5C6460] hover:text-[#151515]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {company?.verificationReason && (
          <p className="mt-2 text-xs text-amber-800">Admin Note: {company.verificationReason}</p>
        )}
        {error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        {feedback && <div className="mt-3 rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

        <form onSubmit={handleSave} className="mt-5 grid gap-3 sm:grid-cols-2">
          {step === 1 && (
            <>
              <input disabled={!isOwner} placeholder="Company Legal Name *" value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Company Display Name *" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} type="email" placeholder="Official Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Contact Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <select disabled={!isOwner} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                <option value="">Select Industry Type *</option>
                {['IT & Software', 'Healthcare', 'Banking & Finance', 'Education', 'Manufacturing', 'Retail & E-commerce', 'Construction', 'Telecommunications', 'Hospitality', 'Other'].map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
              <input disabled={!isOwner} placeholder="Company Website (optional)" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <textarea disabled={!isOwner} rows={3} placeholder="Company Description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
            </>
          )}
          {step === 2 && (
            <>
              <input disabled={!isOwner} placeholder="Country *" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="District *" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Area / Street *" value={form.areaStreet} onChange={(e) => setForm({ ...form, areaStreet: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Pincode *" value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <textarea disabled={!isOwner} rows={2} placeholder="Full Company Address *" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
            </>
          )}
          {step === 3 && (
            <>
              <select disabled={!isOwner} value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                <option value="">Company Type *</option>
                {['Private Limited', 'Public Limited', 'LLP', 'Partnership', 'Proprietorship', 'Startup', 'Other'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                disabled={!isOwner}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Year of Establishment *"
                value={form.yearOfEstablishment}
                onChange={(e) => setForm({ ...form, yearOfEstablishment: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
              />
              <select disabled={!isOwner} value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                <option value="">Company Size *</option>
                {['1–10 Employees', '11–50 Employees', '51–200 Employees', '201–500 Employees', '500+ Employees'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input disabled={!isOwner} type="number" placeholder="Total Employees (optional)" value={form.totalEmployees} onChange={(e) => setForm({ ...form, totalEmployees: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Business Category (optional)" value={form.businessCategory} onChange={(e) => setForm({ ...form, businessCategory: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="LinkedIn Company URL (optional)" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="Other Social Links (optional)" value={form.socialLinks} onChange={(e) => setForm({ ...form, socialLinks: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
            </>
          )}
          {step === 4 && (
            <>
              <input disabled={!isOwner} placeholder="PAN Number *" value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="CIN Number (optional)" value={form.cinOrLlpin} onChange={(e) => setForm({ ...form, cinOrLlpin: e.target.value.toUpperCase() })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} maxLength={15} pattern="[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]" title="Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)" placeholder="GST Number (optional)" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <input disabled={!isOwner} placeholder="TAN Number (optional)" value={form.tan} onChange={(e) => setForm({ ...form, tan: e.target.value.toUpperCase() })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              <p className="text-xs text-[#5C6460] sm:col-span-2">
                Upload Company Registration Certificate (*) and GST Certificate below in <strong>Verification Documents</strong>.
              </p>
            </>
          )}
          {step === 5 && (
            <>
              <input disabled={isProfileLocked} placeholder="Contact Person Name *" value={form.contactPersonName} onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <input disabled={isProfileLocked} placeholder="Designation *" value={form.contactPersonDesignation} onChange={(e) => setForm({ ...form, contactPersonDesignation: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <input disabled={isProfileLocked} type="email" placeholder="Official Email *" value={form.contactPersonEmail} onChange={(e) => setForm({ ...form, contactPersonEmail: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <input disabled={isProfileLocked} placeholder="Contact Phone Number *" value={form.contactPersonPhone} onChange={(e) => setForm({ ...form, contactPersonPhone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <input disabled={isProfileLocked} placeholder="Alternate Contact Number (optional)" value={form.contactPersonAltPhone} onChange={(e) => setForm({ ...form, contactPersonAltPhone: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2 disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
            </>
          )}
          {step === 6 && (
            <>
              <select disabled={isProfileLocked} value={form.workplaceType} onChange={(e) => setForm({ ...form, workplaceType: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2 disabled:bg-[#F7F8F6] disabled:text-[#5C6460]">
                <option value="Office">Office</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
              </select>
              <textarea disabled={isProfileLocked} rows={2} placeholder="About Company (optional)" value={form.aboutCompany} onChange={(e) => setForm({ ...form, aboutCompany: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2 disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <textarea disabled={isProfileLocked} rows={2} placeholder="Company Mission (optional)" value={form.mission} onChange={(e) => setForm({ ...form, mission: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <textarea disabled={isProfileLocked} rows={2} placeholder="Company Vision (optional)" value={form.vision} onChange={(e) => setForm({ ...form, vision: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
              <textarea disabled={isProfileLocked} rows={2} placeholder="Company Benefits (optional)" value={form.benefits} onChange={(e) => setForm({ ...form, benefits: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2 disabled:bg-[#F7F8F6] disabled:text-[#5C6460]" />
            </>
          )}
          {!isProfileLocked ? (
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex gap-2">
                {step > 1 && (
                  <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold">
                    Previous
                  </button>
                )}
                <button type="button" onClick={() => savePayload()} className="rounded-xl border border-[#2C4364] px-4 py-2 text-xs font-semibold text-[#2C4364]">
                  Save as Draft
                </button>
              </div>
              <div className="flex gap-2">
                {step < 6 ? (
                  <button type="button" onClick={() => savePayload(step + 1)} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white">
                    Save &amp; Continue
                  </button>
                ) : (
                  <button type="submit" className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white">
                    Submit Profile
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-2">
              {step > 1 ? (
                <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold">
                  Previous
                </button>
              ) : (
                <span />
              )}
              {step < 6 && (
                <button type="button" onClick={() => setStep(step + 1)} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white">
                  Next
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
  const emptyBranchForm = {
    name: '',
    code: '',
    location: '',
    address: '',
    aadhaarNumber: '',
    aadhaarDocUrl: '',
    panNumber: '',
    panDocUrl: '',
    incorporationDocUrl: '',
    gstNumber: '',
    cinNumber: '',
  };
  const [branchForm, setBranchForm] = useState(emptyBranchForm);
  const [branchModalError, setBranchModalError] = useState('');

  const handleBranchFileUpload = (
    field: 'aadhaarDocUrl' | 'panDocUrl' | 'incorporationDocUrl',
    file?: File
  ) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setBranchModalError('Document size must be 5 MB or smaller.');
      return;
    }
    setBranchModalError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBranchForm((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.onerror = () => setBranchModalError('Failed to read selected file.');
    reader.readAsDataURL(file);
  };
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

  const handleCreateBranch = async (
    e: React.FormEvent | null,
    approvalStatus: 'draft' | 'pending_approval' = 'pending_approval'
  ) => {
    if (e) e.preventDefault();
    setError('');
    setBranchModalError('');
    setFeedback('');
    try {
      await employerApi.post('/companies/branches', { ...branchForm, approvalStatus });
      setFeedback(
        approvalStatus === 'draft'
          ? `Branch "${branchForm.name}" saved as draft.`
          : `Branch "${branchForm.name}" submitted for Admin approval.`
      );
      setBranchForm(emptyBranchForm);
      setShowBranchForm(false);
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to create branch.';
      setBranchModalError(msg);
      setError(msg);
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

  const [editingHrUser, setEditingHrUser] = useState<any>(null);
  const [editHrForm, setEditHrForm] = useState({ fullName: '', role: 'employer_hr', branchId: '' });

  const openEditHr = (u: any) => {
    const currentBranchId =
      u.assignedBranchIds?.[0]?._id ||
      u.assignedBranchIds?.[0] ||
      u.branchId?._id ||
      u.branchId ||
      '';
    setEditHrForm({
      fullName: u.fullName || '',
      role: u.role === 'recruitment_manager' ? 'recruitment_manager' : 'employer_hr',
      branchId: typeof currentBranchId === 'string' ? currentBranchId : '',
    });
    setEditingHrUser(u);
  };

  const handleUpdateHr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHrUser) return;
    setError('');
    setFeedback('');
    try {
      await employerApi.patch(`/companies/hr-accounts/${editingHrUser._id}`, {
        fullName: editHrForm.fullName.trim(),
        role: editHrForm.role,
        branchId: editHrForm.branchId || null,
      });
      setFeedback(`Updated ${editHrForm.fullName.trim() || editingHrUser.email}.`);
      setEditingHrUser(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update HR user.');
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

  const handleDeleteHr = async (u: any) => {
    if (!window.confirm(`Delete user ${u.email}? This action cannot be undone.`)) return;
    try {
      await employerApi.delete(`/companies/hr-accounts/${u._id}`);
      setFeedback(`Deleted user ${u.email}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to delete user.');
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
                          b.approvalStatus === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : b.approvalStatus === 'rejected'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : b.approvalStatus === 'resubmission_required'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {(b.approvalStatus || 'pending_approval').replace(/_/g, ' ')}
                      </span>
                      {b.rejectionReason && (
                        <p className="mt-1 text-[10px] text-red-600">{b.rejectionReason}</p>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {b.approvalStatus && b.approvalStatus !== 'approved' ? (
                        <div>
                          <select
                            disabled
                            value=""
                            className="cursor-not-allowed rounded-lg border border-[#E2E6E3] bg-[#F7F8F6] px-2 py-1 text-xs text-[#5C6460] opacity-70"
                          >
                            <option value="">Select HR Manager...</option>
                          </select>
                          <p className="mt-1 text-[10px] text-[#5C6460]">
                            HR Manager assignment is available only after Admin approval of this branch.
                          </p>
                        </div>
                      ) : (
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
                      )}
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
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E6E3] pb-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#151515]">Add Company Branch</h2>
                <p className="mt-0.5 text-xs text-[#5C6460]">
                  Complete KYC details and upload required documents for Admin verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBranchForm(false)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => handleCreateBranch(e, 'pending_approval')}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Branch Name *</label>
                <input required placeholder="e.g. Bengaluru HQ" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Branch Code *</label>
                <input required placeholder="e.g. BLR-01" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">City / Location *</label>
                <input required placeholder="e.g. Bengaluru" value={branchForm.location} onChange={(e) => setBranchForm({ ...branchForm, location: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Owner&apos;s Aadhaar Number *</label>
                <input required maxLength={12} inputMode="numeric" placeholder="12-digit Aadhaar Number" value={branchForm.aadhaarNumber} onChange={(e) => setBranchForm({ ...branchForm, aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Company PAN Number *</label>
                <input required maxLength={10} pattern="[A-Z]{5}[0-9]{4}[A-Z]" title="Enter a valid 10-character PAN (e.g. ABCDE1234F)" placeholder="e.g. ABCDE1234F" value={branchForm.panNumber} onChange={(e) => setBranchForm({ ...branchForm, panNumber: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">GST Number *</label>
                <input required maxLength={15} pattern="[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]" title="Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)" placeholder="e.g. 29ABCDE1234F1Z5" value={branchForm.gstNumber} onChange={(e) => setBranchForm({ ...branchForm, gstNumber: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Corporate Identification Number (CIN) *</label>
                <input required maxLength={21} placeholder="21-character CIN" value={branchForm.cinNumber} onChange={(e) => setBranchForm({ ...branchForm, cinNumber: e.target.value.toUpperCase().slice(0, 21) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Complete Branch Address *</label>
                <textarea required rows={2} placeholder="Full street address, area, city, state, PIN code" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Owner&apos;s Aadhaar Document *</label>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => handleBranchFileUpload('aadhaarDocUrl', e.target.files?.[0])} className="w-full rounded-xl border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                {branchForm.aadhaarDocUrl && <p className="mt-1 text-[11px] font-medium text-emerald-700">✓ Document attached</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Company PAN Document *</label>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => handleBranchFileUpload('panDocUrl', e.target.files?.[0])} className="w-full rounded-xl border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                {branchForm.panDocUrl && <p className="mt-1 text-[11px] font-medium text-emerald-700">✓ Document attached</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#151515]">Certificate of Incorporation Document *</label>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => handleBranchFileUpload('incorporationDocUrl', e.target.files?.[0])} className="w-full rounded-xl border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                {branchForm.incorporationDocUrl && <p className="mt-1 text-[11px] font-medium text-emerald-700">✓ Document attached</p>}
              </div>
              {branchModalError && (
                <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {branchModalError}
                </div>
              )}
              <div className="sm:col-span-2 flex flex-wrap justify-end gap-2 border-t border-[#E2E6E3] pt-3">
                <button
                  type="button"
                  onClick={() => setShowBranchForm(false)}
                  className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold text-[#5C6460]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateBranch(null, 'draft')}
                  className="rounded-xl border border-[#2C4364] px-4 py-2 text-xs font-semibold text-[#2C4364]"
                >
                  Save as Draft
                </button>
                <button type="submit" className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
                  Submit for Approval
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
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value.toLowerCase() })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required type="tel" inputMode="numeric" maxLength={10} placeholder="Phone (+91)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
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
        {isCompanyOwner && (
          <div className="flex gap-2">
            <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-2 py-2 text-xs">
              <option value="">Assign Branch...</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}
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
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditHr(u)}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1 hover:bg-[#F7F8F6]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1 hover:bg-[#F7F8F6]"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHr(u)}
                      className="rounded-lg border border-red-200 px-3 py-1 text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingHrUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setEditingHrUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-lg font-bold text-[#151515]">Edit HR User</h3>
            <p className="mt-0.5 text-xs text-[#5C6460]">{editingHrUser.email}</p>
            <form onSubmit={handleUpdateHr} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Full Name</label>
                <input
                  type="text"
                  required
                  value={editHrForm.fullName}
                  onChange={(e) => setEditHrForm({ ...editHrForm, fullName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                />
              </div>
              {isCompanyOwner && (
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">Role</label>
                  <select
                    value={editHrForm.role}
                    onChange={(e) => setEditHrForm({ ...editHrForm, role: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm"
                  >
                    <option value="employer_hr">HR Employee</option>
                    <option value="recruitment_manager">Branch HR Manager</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Assigned Branch</label>
                <select
                  value={editHrForm.branchId}
                  onChange={(e) => setEditHrForm({ ...editHrForm, branchId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingHrUser(null)}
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
    </div>
  );
}
