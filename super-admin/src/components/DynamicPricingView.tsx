import React, { useEffect, useState } from 'react';
import { formatINR } from '@essprout/utils';
import { adminApi } from '../lib/api';

type CategoryKey = 'all' | 'job_posting' | 'candidate_access' | 'hot_vacancy' | 'combo' | 'candidate';

const CATEGORY_LABELS: Record<string, string> = {
  all: 'All Plans',
  job_posting: 'Job Posting Plans',
  candidate_access: 'Candidate Access Plans',
  hot_vacancy: 'Hot Job Plans',
  combo: 'Combo Plans',
  candidate: 'Candidate Plans',
};

const EMPTY_FORM = {
  name: '',
  code: '',
  category: 'job_posting' as 'job_posting' | 'candidate_access' | 'hot_vacancy' | 'combo' | 'candidate',
  shortDescription: '',
  displayOrder: 0,
  isFeatured: false,
  isPopular: false,
  basePriceINR: 999,
  gstApplicable: true,
  gstPercent: 18,
  validityDays: 30,
  renewalAvailable: true,
  jobCredits: 0,
  candidateViews: 0,
  hotJobCredits: 0,
  candidateSearchPermission: false,
  resumeDownloadPermission: false,
  candidateContactAccess: false,
  advancedSearchFilters: false,
  priorityVisibility: false,
  leadExtractionEnabled: false,
  leadCredits: 0,
  featuresText: '',
  status: 'draft' as 'draft' | 'published' | 'inactive' | 'archived',
  availableForPurchase: true,
  displayOnPricingPage: true,
};

export function DynamicPricingView({ section = 'all' }: { section?: 'all' | 'plans' | 'subscriptions' }) {
  const [overview, setOverview] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [categoryTab, setCategoryTab] = useState<CategoryKey>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [creditForm, setCreditForm] = useState({
    creditType: 'job' as 'job' | 'candidate_view' | 'hot_job',
    adjustmentType: 'add' as 'add' | 'remove',
    quantity: 1,
    reason: '',
    remarks: '',
  });
  const [extendForm, setExtendForm] = useState({
    newEndsAt: '',
    reason: '',
    remarks: '',
  });

  const loadAll = () => {
    const params = new URLSearchParams();
    if (categoryTab !== 'all') params.set('category', categoryTab);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());

    Promise.allSettled([
      adminApi.get('/admin/pricing/overview'),
      adminApi.get(`/admin/pricing/plans?${params.toString()}`),
      adminApi.get('/admin/pricing/subscriptions'),
    ]).then(([ov, pl, sb]) => {
      if (ov.status === 'fulfilled') setOverview(ov.value.data?.data ?? null);
      if (pl.status === 'fulfilled') setPlans(pl.value.data?.data ?? []);
      if (sb.status === 'fulfilled') setSubscriptions(sb.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    loadAll();
  }, [categoryTab, statusFilter]);

  const gstAmount = form.gstApplicable
    ? Math.round((Number(form.basePriceINR || 0) * Number(form.gstPercent || 0)) / 100)
    : 0;
  const totalAmount = Number(form.basePriceINR || 0) + gstAmount;

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categoryTab === 'all' ? 'job_posting' : categoryTab,
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '',
      code: p.code || '',
      category: p.category || 'job_posting',
      shortDescription: p.shortDescription || '',
      displayOrder: Number(p.displayOrder ?? 0),
      isFeatured: Boolean(p.isFeatured),
      isPopular: Boolean(p.isPopular),
      basePriceINR: Number(p.basePriceINR ?? p.priceMonthlyINR ?? 0),
      gstApplicable: Boolean(p.gstApplicable),
      gstPercent: Number(p.gstPercent ?? 18),
      validityDays: Number(p.validityDays ?? 30),
      renewalAvailable: p.renewalAvailable !== false,
      jobCredits: Number(p.credits?.jobCredits ?? 0),
      candidateViews: Number(p.credits?.candidateViews ?? 0),
      hotJobCredits: Number(p.credits?.hotJobCredits ?? 0),
      candidateSearchPermission: Boolean(p.credits?.candidateSearchPermission),
      resumeDownloadPermission: Boolean(p.credits?.resumeDownloadPermission),
      candidateContactAccess: Boolean(p.credits?.candidateContactAccess),
      advancedSearchFilters: Boolean(p.credits?.advancedSearchFilters),
      priorityVisibility: Boolean(p.credits?.priorityVisibility),
      leadExtractionEnabled: Boolean(p.credits?.leadExtractionEnabled),
      leadCredits: Number(p.credits?.leadCredits ?? 0),
      featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
      status: p.status || (p.isActive ? 'published' : 'inactive'),
      availableForPurchase: p.availableForPurchase !== false,
      displayOnPricingPage: p.displayOnPricingPage !== false,
    });
    setModalOpen(true);
  };

  const savePlan = async (targetStatus: 'draft' | 'published') => {
    setError('');
    setFeedback('');
    const payload = {
      name: form.name.trim(),
      code: form.code.trim() || undefined,
      audience: form.category === 'candidate' ? 'candidate' : 'employer',
      category: form.category,
      shortDescription: form.shortDescription.trim(),
      displayOrder: Number(form.displayOrder || 0),
      isFeatured: form.isFeatured,
      isPopular: form.isPopular,
      basePriceINR: Number(form.basePriceINR || 0),
      gstApplicable: form.gstApplicable,
      gstPercent: Number(form.gstPercent || 0),
      validityDays: Number(form.validityDays || 30),
      renewalAvailable: form.renewalAvailable,
      credits: {
        jobCredits: Number(form.jobCredits || 0),
        candidateViews: Number(form.candidateViews || 0),
        hotJobCredits: Number(form.hotJobCredits || 0),
        candidateSearchPermission: form.candidateSearchPermission,
        resumeDownloadPermission: form.resumeDownloadPermission,
        candidateContactAccess: form.candidateContactAccess,
        advancedSearchFilters: form.advancedSearchFilters,
        priorityVisibility: form.priorityVisibility,
        leadExtractionEnabled: form.leadExtractionEnabled,
        leadCredits: Number(form.leadCredits || 0),
      },
      features: form.featuresText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      status: targetStatus,
      availableForPurchase: targetStatus === 'published' ? form.availableForPurchase : false,
      displayOnPricingPage: targetStatus === 'published' ? form.displayOnPricingPage : false,
    };

    try {
      if (editingId) {
        await adminApi.patch(`/admin/pricing/plans/${editingId}`, payload);
        setFeedback(`Plan "${payload.name}" updated (${targetStatus}).`);
      } else {
        await adminApi.post('/admin/pricing/plans', payload);
        setFeedback(`Plan "${payload.name}" created (${targetStatus}).`);
      }
      setModalOpen(false);
      loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not save plan.');
    }
  };

  const toggleStatus = async (p: any) => {
    const next = p.status === 'published' ? 'inactive' : 'published';
    await adminApi.patch(`/admin/pricing/plans/${p._id}`, { status: next });
    setFeedback(`Plan "${p.name}" marked ${next}.`);
    loadAll();
  };

  const duplicatePlan = async (p: any) => {
    await adminApi.post(`/admin/pricing/plans/${p._id}/duplicate`);
    setFeedback(`Duplicated "${p.name}" as draft.`);
    loadAll();
  };

  const openSubDetail = async (subId: string) => {
    const { data } = await adminApi.get(`/admin/pricing/subscriptions/${subId}`);
    setSelectedSub(data?.data ?? null);
    setExtendForm({
      newEndsAt: data?.data?.endsAt ? new Date(data.data.endsAt).toISOString().slice(0, 10) : '',
      reason: '',
      remarks: '',
    });
  };

  const submitCreditAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;
    await adminApi.post(`/admin/pricing/subscriptions/${selectedSub._id}/adjust-credits`, {
      ...creditForm,
      quantity: Number(creditForm.quantity),
    });
    setFeedback('Credits adjusted successfully.');
    setCreditForm({ creditType: 'job', adjustmentType: 'add', quantity: 1, reason: '', remarks: '' });
    await openSubDetail(selectedSub._id);
    loadAll();
  };

  const submitExtendValidity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;
    await adminApi.post(`/admin/pricing/subscriptions/${selectedSub._id}/extend-validity`, extendForm);
    setFeedback('Subscription validity extended.');
    await openSubDetail(selectedSub._id);
    loadAll();
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#E2E6E3] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#151515]">
            Dynamic Pricing &amp; Subscription Management
          </h2>
          <p className="mt-1 text-xs text-[#5C6460]">
            Manage employer plans, GST, validity, credits, and subscriptions. Published plans sync live to the Employer Pricing Page.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#152638]"
        >
          + Add New Plan
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#1E354D]/30 bg-[#FFF4DC] p-3 text-xs text-[#152638]">{feedback}</div>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3.5">
          <p className="text-[11px] text-[#5C6460]">Total / Active / Inactive Plans</p>
          <p className="mt-1 font-sans text-xl font-semibold tabular-nums">
            {overview?.totalPlans ?? 0} / <span className="text-[#152638]">{overview?.activePlans ?? 0}</span> / {overview?.inactivePlans ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3.5">
          <p className="text-[11px] text-[#5C6460]">Total Plans Purchased</p>
          <p className="mt-1 font-sans text-xl font-semibold tabular-nums">{overview?.totalPurchases ?? 0}</p>
        </div>
        <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3.5">
          <p className="text-[11px] text-[#5C6460]">Active / Expired Subscriptions</p>
          <p className="mt-1 font-sans text-xl font-semibold tabular-nums">
            <span className="text-[#152638]">{overview?.activeSubscriptions ?? 0}</span> / {overview?.expiredSubscriptions ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3.5">
          <p className="text-[11px] text-[#5C6460]">Total Subscription Revenue</p>
          <p className="mt-1 font-sans text-xl font-semibold tabular-nums text-[#152638]">
            {formatINR(overview?.totalRevenueINR ?? 0)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E6E3] pb-3">
        {(['all', 'job_posting', 'candidate_access', 'hot_vacancy', 'combo', 'candidate'] as CategoryKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategoryTab(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              categoryTab === key
                ? 'bg-[#1E354D] text-white'
                : 'border border-[#E2E6E3] bg-white text-[#5C6460] hover:text-[#151515]'
            }`}
          >
            {CATEGORY_LABELS[key]}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <input
            placeholder="Search plans..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadAll()}
            className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {section !== 'subscriptions' && (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#E2E6E3] text-[#5C6460]">
            <tr>
              <th className="py-2 pr-3">Plan Name</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Base Price</th>
              <th className="py-2 pr-3">GST</th>
              <th className="py-2 pr-3">Total Price</th>
              <th className="py-2 pr-3">Validity</th>
              <th className="py-2 pr-3">Credits (J / C / H)</th>
              <th className="py-2 pr-3">Purchases</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p._id} className="border-b border-[#E2E6E3]/70">
                <td className="py-2.5 pr-3 font-semibold text-[#151515]">{p.name}</td>
                <td className="py-2.5 pr-3 text-[#5C6460]">{CATEGORY_LABELS[p.category] || p.category}</td>
                <td className="py-2.5 pr-3">{formatINR(p.basePriceINR ?? p.priceMonthlyINR ?? 0)}</td>
                <td className="py-2.5 pr-3">
                  {p.gstApplicable
                    ? `${p.gstPercent ?? 0}% (${formatINR(p.gstAmountINR ?? 0)})`
                    : '—'}
                </td>
                <td className="py-2.5 pr-3 font-semibold text-[#152638]">
                  {formatINR(p.totalPriceINR ?? p.priceMonthlyINR ?? 0)}
                </td>
                <td className="py-2.5 pr-3">{p.validityDays ?? 30}d</td>
                <td className="py-2.5 pr-3">
                  {p.credits?.jobCredits ?? 0} / {p.credits?.candidateViews ?? 0} / {p.credits?.hotJobCredits ?? 0}
                </td>
                <td className="py-2.5 pr-3">{p.purchaseCount ?? 0}</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      (p.status || (p.isActive ? 'published' : 'inactive')) === 'published'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-gray-200 bg-gray-100 text-gray-600'
                    }`}
                  >
                    {p.status || (p.isActive ? 'published' : 'inactive')}
                  </span>
                </td>
                <td className="py-2.5">
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(p)} className="rounded border border-[#1E354D] px-2 py-0.5 text-[#1E354D]">
                      Edit
                    </button>
                    <button onClick={() => duplicatePlan(p)} className="rounded border border-[#E2E6E3] px-2 py-0.5">
                      Copy
                    </button>
                    <button onClick={() => toggleStatus(p)} className="rounded border border-[#E2E6E3] px-2 py-0.5">
                      {(p.status || (p.isActive ? 'published' : 'inactive')) === 'published' ? 'Deactivate' : 'Publish'}
                    </button>
                    <button
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Delete plan "${p.name}"? This will remove it from Admin and prevent new purchases.`
                          )
                        ) {
                          return;
                        }
                        try {
                          await adminApi.delete(`/admin/plans/${p._id}`);
                          loadAll();
                        } catch (err: any) {
                          window.alert(
                            err?.response?.data?.message || 'Failed to delete plan.'
                          );
                        }
                      }}
                      className="rounded border border-red-200 px-2 py-0.5 text-red-600 hover:bg-red-50"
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
      )}

      {section !== 'plans' && (
      <div className="pt-4">
        <h3 className="font-serif text-lg font-bold">Employer Subscriptions ({subscriptions.length})</h3>
        {subscriptions.length === 0 ? (
          <p className="mt-2 text-xs text-[#5C6460]">No subscriptions recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-[#E2E6E3] text-[#5C6460]">
                <tr>
                  <th className="py-2 pr-3">Company / User</th>
                  <th className="py-2 pr-3">Plan Name</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Amount Paid</th>
                  <th className="py-2 pr-3">GST</th>
                  <th className="py-2 pr-3">Total Amount</th>
                  <th className="py-2 pr-3">Purchase Date</th>
                  <th className="py-2 pr-3">Expiry Date</th>
                  <th className="py-2 pr-3">Credits (J/C/H)</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.map((s) => {
                  const snap = s.planSnapshot || {};
                  const credits = s.credits || {};
                  const baseAmt = snap.basePriceINR ?? snap.totalPriceINR ?? 0;
                  const gstAmt = snap.gstAmountINR ?? 0;
                  const totalAmt = snap.totalPriceINR ?? baseAmt + gstAmt;
                  return (
                    <tr key={s._id} className="border-b border-[#E2E6E3]/70">
                      <td className="py-2 pr-3 font-medium">{s.companyId?.name || s.userId?.fullName || '—'}</td>
                      <td className="py-2 pr-3">{snap.name || s.planCode}</td>
                      <td className="py-2 pr-3 capitalize">{(snap.category || s.category || '—').replace(/_/g, ' ')}</td>
                      <td className="py-2 pr-3">{formatINR(baseAmt)}</td>
                      <td className="py-2 pr-3">{formatINR(gstAmt)}</td>
                      <td className="py-2 pr-3 font-semibold">{formatINR(totalAmt)}</td>
                      <td className="py-2 pr-3">{s.startsAt || s.createdAt ? new Date(s.startsAt || s.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                      <td className="py-2 pr-3">{s.endsAt ? new Date(s.endsAt).toLocaleDateString('en-IN') : '—'}</td>
                      <td className="py-2 pr-3">
                        {(credits.jobTotal ?? 0)} / {(credits.candidateViewTotal ?? 0)} / {(credits.hotJobTotal ?? 0)}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                            s.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : s.status === 'expired'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2">
                        <button onClick={() => openSubDetail(s._id)} className="rounded border border-[#1E354D] px-2.5 py-0.5 text-[#1E354D] hover:bg-[#F7F8F6]">
                          View / Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-serif text-xl font-bold">{editingId ? 'Edit Plan' : 'Add New Plan'}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="plan-name" className="block text-xs font-medium text-[#5C6460]">
                  Plan Name
                </label>
                <input
                  id="plan-name"
                  placeholder="Plan Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-category" className="block text-xs font-medium text-[#5C6460]">
                  Plan Category
                </label>
                <select
                  id="plan-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as any })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                >
                  <option value="job_posting">Job Posting Plans</option>
                  <option value="candidate_access">Candidate Access Plans</option>
                  <option value="hot_vacancy">Hot Job Plans</option>
                  <option value="combo">Combo Plans</option>
                  <option value="candidate">Candidate Plans</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="plan-short-desc" className="block text-xs font-medium text-[#5C6460]">
                  Short Description
                </label>
                <input
                  id="plan-short-desc"
                  placeholder="Short Description"
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-base-price" className="block text-xs font-medium text-[#5C6460]">
                  Base Price (₹)
                </label>
                <input
                  id="plan-base-price"
                  type="number"
                  min={0}
                  placeholder="Base Price (₹)"
                  value={form.basePriceINR}
                  onChange={(e) => setForm({ ...form, basePriceINR: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-validity" className="block text-xs font-medium text-[#5C6460]">
                  Validity
                </label>
                <select
                  id="plan-validity"
                  value={form.validityDays}
                  onChange={(e) => setForm({ ...form, validityDays: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                >
                  {[15, 30, 60, 90, 180, 365].map((d) => (
                    <option key={d} value={d}>{d} Days</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.gstApplicable}
                  onChange={(e) => setForm({ ...form, gstApplicable: e.target.checked })}
                />
                GST Applicable ({form.gstPercent}%)
              </label>
              <div className="space-y-1">
                <label htmlFor="plan-gst-percent" className="block text-xs font-medium text-[#5C6460]">
                  GST (%)
                </label>
                <input
                  id="plan-gst-percent"
                  type="number"
                  min={0}
                  max={100}
                  placeholder="GST %"
                  value={form.gstPercent}
                  onChange={(e) => setForm({ ...form, gstPercent: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="rounded-xl border border-[#1E354D]/30 bg-[#FFF4DC] p-3 text-xs sm:col-span-2">
                Live Preview: Base {formatINR(form.basePriceINR)} + GST {formatINR(gstAmount)} ={' '}
                <strong className="text-[#152638]">{formatINR(totalAmount)}</strong>
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-job-credits" className="block text-xs font-medium text-[#5C6460]">
                  Job Credits
                </label>
                <input
                  id="plan-job-credits"
                  type="number"
                  min={0}
                  placeholder="Job Credits"
                  value={form.jobCredits}
                  onChange={(e) => setForm({ ...form, jobCredits: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-candidate-views" className="block text-xs font-medium text-[#5C6460]">
                  Candidate View Credits
                </label>
                <input
                  id="plan-candidate-views"
                  type="number"
                  min={0}
                  placeholder="Candidate View Credits"
                  value={form.candidateViews}
                  onChange={(e) => setForm({ ...form, candidateViews: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-hot-job-credits" className="block text-xs font-medium text-[#5C6460]">
                  Hot Job Credits
                </label>
                <input
                  id="plan-hot-job-credits"
                  type="number"
                  min={0}
                  placeholder="Hot Job Credits"
                  value={form.hotJobCredits}
                  onChange={(e) => setForm({ ...form, hotJobCredits: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="plan-display-order" className="block text-xs font-medium text-[#5C6460]">
                  Display Order
                </label>
                <input
                  id="plan-display-order"
                  type="number"
                  min={0}
                  placeholder="Display Order"
                  value={form.displayOrder}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.leadExtractionEnabled}
                  onChange={(e) => setForm({ ...form, leadExtractionEnabled: e.target.checked })}
                />
                Enable Lead Extraction Access
              </label>
              <div className="space-y-1">
                <label htmlFor="plan-lead-credits" className="block text-xs font-medium text-[#5C6460]">
                  Lead Credits Allowed
                </label>
                <input
                  id="plan-lead-credits"
                  type="number"
                  min={0}
                  placeholder="Lead Credits Allowed"
                  value={form.leadCredits}
                  onChange={(e) => setForm({ ...form, leadCredits: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="plan-features" className="block text-xs font-medium text-[#5C6460]">
                  Plan Features (one per line)
                </label>
                <textarea
                  id="plan-features"
                  rows={4}
                  placeholder="Plan features (one per line)"
                  value={form.featuresText}
                  onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setModalOpen(false)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs">
                Cancel
              </button>
              <button onClick={() => savePlan('draft')} className="rounded-xl border border-[#1E354D] px-4 py-2 text-xs font-semibold text-[#1E354D]">
                Save as Draft
              </button>
              <button onClick={() => savePlan('published')} className="rounded-xl bg-[#1E354D] px-4 py-2 text-xs font-semibold text-white">
                Publish Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#151515]">Subscription Details</h3>
                <p className="mt-1 text-xs text-[#5C6460]">
                  {selectedSub.companyId?.name || selectedSub.userId?.fullName || '—'} • {selectedSub.planSnapshot?.name || selectedSub.planCode || '—'}
                </p>
              </div>
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                  selectedSub.status === 'active'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : selectedSub.status === 'expired' || selectedSub.status === 'cancelled'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-gray-200 bg-gray-100 text-gray-600'
                }`}
              >
                {selectedSub.status || 'active'}
              </span>
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs sm:grid-cols-2">
              <div className="space-y-1.5">
                <p><span className="font-semibold text-[#151515]">Company / Employer:</span> <span className="text-[#5C6460]">{selectedSub.companyId?.name || selectedSub.userId?.fullName || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Email:</span> <span className="text-[#5C6460]">{selectedSub.companyId?.email || selectedSub.userId?.email || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Plan:</span> <span className="text-[#5C6460]">{selectedSub.planSnapshot?.name || selectedSub.planCode || '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Category:</span> <span className="text-[#5C6460]">{CATEGORY_LABELS[selectedSub.planSnapshot?.category] || selectedSub.planSnapshot?.category || '—'}</span></p>
              </div>
              <div className="space-y-1.5">
                <p><span className="font-semibold text-[#151515]">Amount Paid:</span> <span className="text-[#5C6460]">{formatINR(selectedSub.planSnapshot?.totalPriceINR ?? selectedSub.amountINR ?? 0)}</span></p>
                <p><span className="font-semibold text-[#151515]">Start Date:</span> <span className="text-[#5C6460]">{selectedSub.startsAt ? new Date(selectedSub.startsAt).toLocaleDateString('en-IN') : '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Expiry Date:</span> <span className="text-[#5C6460]">{selectedSub.endsAt ? new Date(selectedSub.endsAt).toLocaleDateString('en-IN') : '—'}</span></p>
                <p><span className="font-semibold text-[#151515]">Validity:</span> <span className="text-[#5C6460]">{selectedSub.planSnapshot?.validityDays ?? 30} days</span></p>
              </div>
              {(selectedSub.paymentId || selectedSub.razorpayPaymentId || selectedSub.razorpayOrderId) && (
                <div className="border-t border-[#E2E6E3] pt-2 sm:col-span-2 space-y-1">
                  {(selectedSub.razorpayPaymentId || selectedSub.paymentId) && (
                    <p><span className="font-semibold text-[#151515]">Payment ID:</span> <span className="font-mono text-[#5C6460]">{selectedSub.razorpayPaymentId || selectedSub.paymentId}</span></p>
                  )}
                  {selectedSub.razorpayOrderId && (
                    <p><span className="font-semibold text-[#151515]">Order ID:</span> <span className="font-mono text-[#5C6460]">{selectedSub.razorpayOrderId}</span></p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-[#E2E6E3] bg-white p-3 text-xs">
              <div>
                <p className="text-[#5C6460]">Job Credits</p>
                <p className="font-semibold text-[#151515]">{selectedSub.credits?.jobUsed ?? 0} / {selectedSub.credits?.jobTotal ?? 0}</p>
              </div>
              <div>
                <p className="text-[#5C6460]">Candidate Views</p>
                <p className="font-semibold text-[#151515]">{selectedSub.credits?.candidateViewUsed ?? 0} / {selectedSub.credits?.candidateViewTotal ?? 0}</p>
              </div>
              <div>
                <p className="text-[#5C6460]">Hot Job Credits</p>
                <p className="font-semibold text-[#151515]">{selectedSub.credits?.hotJobUsed ?? 0} / {selectedSub.credits?.hotJobTotal ?? 0}</p>
              </div>
            </div>

            <form onSubmit={submitCreditAdjust} className="mt-4 space-y-2 border-t pt-4">
              <h4 className="text-xs font-bold">Adjust Credits</h4>
              <div className="grid grid-cols-3 gap-2">
                <select value={creditForm.creditType} onChange={(e) => setCreditForm({ ...creditForm, creditType: e.target.value as any })} className="rounded-lg border px-2 py-1.5 text-xs">
                  <option value="job">Job Credits</option>
                  <option value="candidate_view">Candidate Views</option>
                  <option value="hot_job">Hot Job Credits</option>
                </select>
                <select value={creditForm.adjustmentType} onChange={(e) => setCreditForm({ ...creditForm, adjustmentType: e.target.value as any })} className="rounded-lg border px-2 py-1.5 text-xs">
                  <option value="add">Add</option>
                  <option value="remove">Remove</option>
                </select>
                <input type="number" min={1} value={creditForm.quantity} onChange={(e) => setCreditForm({ ...creditForm, quantity: Number(e.target.value) })} className="rounded-lg border px-2 py-1.5 text-xs" />
              </div>
              <input required placeholder="Reason" value={creditForm.reason} onChange={(e) => setCreditForm({ ...creditForm, reason: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-[#1E354D] px-3 py-1.5 text-xs font-semibold text-white">Apply Adjustment</button>
            </form>

            <form onSubmit={submitExtendValidity} className="mt-4 space-y-2 border-t pt-4">
              <h4 className="text-xs font-bold">Extend Validity</h4>
              <input required type="date" value={extendForm.newEndsAt} onChange={(e) => setExtendForm({ ...extendForm, newEndsAt: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs" />
              <input required placeholder="Reason" value={extendForm.reason} onChange={(e) => setExtendForm({ ...extendForm, reason: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-[#1E354D] px-3 py-1.5 text-xs font-semibold text-white">Update Expiry</button>
            </form>

            <div className="mt-5 flex justify-end">
              <button onClick={() => setSelectedSub(null)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
