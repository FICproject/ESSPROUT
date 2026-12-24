import React, { useEffect, useState } from 'react';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { API_URL, adminApi } from '../lib/api';
import { DynamicPricingView } from './DynamicPricingView';

export function HrmsView() {
  const [branches, setBranches] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([
      adminApi.get('/hrms/branches'),
      adminApi.get('/hrms/employees'),
      adminApi.get('/hrms/leaves'),
      adminApi.get('/hrms/tasks'),
    ])
      .then(([b, e, l, t]) => {
        setBranches(b.data?.data ?? []);
        setEmployees(e.data?.data ?? []);
        setLeaves(l.data?.data ?? []);
        setTasks(t.data?.data ?? []);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load HRMS data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const decideLeave = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await adminApi.patch(`/hrms/leaves/${id}/decision`, { status, reason: `${status} by Admin` });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update leave.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">HRMS Oversight</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Internal branches, employees, leave approvals, and operational tasks.
        </p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {loading ? (
        <p className="text-sm text-[#5C6460]">Loading HRMS...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <h2 className="font-serif text-lg font-bold">Branches ({branches.length}) &amp; Employees ({employees.length})</h2>
            <div className="mt-3 space-y-2 text-xs">
              {employees.slice(0, 10).map((e) => (
                <div key={e._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>{e.userId?.fullName || e.employeeCode} — {e.designation}</span>
                  <span className="text-[#5C6460]">{e.branchId?.name || e.department}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
            <h2 className="font-serif text-lg font-bold">Leave Requests ({leaves.length}) &amp; Tasks ({tasks.length})</h2>
            <div className="mt-3 space-y-2 text-xs">
              {leaves.slice(0, 8).map((l) => (
                <div key={l._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>{l.userId?.fullName || 'Employee'} ({l.leaveType}, {l.daysCount}d) — {l.status}</span>
                  {l.status === 'pending' && (
                    <div className="space-x-1">
                      <button onClick={() => decideLeave(l._id, 'approved')} className="rounded border border-[#A6101E] px-2 py-0.5 text-[#A6101E]">
                        Approve
                      </button>
                      <button onClick={() => decideLeave(l._id, 'rejected')} className="rounded border border-red-300 px-2 py-0.5 text-red-700">
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function FinanceView() {
  const [summary, setSummary] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [svcForm, setSvcForm] = useState({ code: '', title: '', description: '', priceINR: 999 });
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    code: '',
    name: '',
    audience: 'employer' as 'employer' | 'candidate',
    priceMonthlyINR: 999,
    priceYearlyINR: 9999,
    featuresText: '',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.allSettled([
      adminApi.get('/payments/finance/reconciliation'),
      adminApi.get('/admin/plans'),
      adminApi.get('/admin/payments'),
      adminApi.get('/payments/invoices'),
      adminApi.get('/payments/refunds'),
      adminApi.get('/payments/career-services/catalog?includeInactive=true'),
      adminApi.get('/payments/career-services/orders'),
    ]).then(([rec, p, pay, inv, ref, srv, ord]) => {
      if (rec.status === 'fulfilled') setSummary(rec.value.data?.data ?? null);
      if (p.status === 'fulfilled') setPlans(p.value.data?.data ?? []);
      if (pay.status === 'fulfilled') setPayments(pay.value.data?.data ?? []);
      if (inv.status === 'fulfilled') setInvoices(inv.value.data?.data ?? []);
      if (ref.status === 'fulfilled') setRefunds(ref.value.data?.data ?? []);
      if (srv.status === 'fulfilled') setServices(srv.value.data?.data ?? []);
      if (ord.status === 'fulfilled') setOrders(ord.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const togglePlan = async (plan: any) => {
    await adminApi.patch(`/admin/plans/${plan._id}`, { isActive: !plan.isActive });
    load();
  };

  const deletePlan = async (plan: any) => {
    if (!window.confirm(`Delete plan "${plan.name}"?`)) return;
    setError('');
    try {
      await adminApi.delete(`/admin/plans/${plan._id}`);
      setFeedback(`Plan "${plan.name}" deleted.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not delete plan.');
    }
  };

  const startEditPlan = (plan: any) => {
    setEditingPlanId(plan._id);
    setPlanForm({
      code: plan.code || '',
      name: plan.name || '',
      audience: plan.audience || 'employer',
      priceMonthlyINR: Number(plan.priceMonthlyINR ?? 0),
      priceYearlyINR: Number(plan.priceYearlyINR ?? 0),
      featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
    });
  };

  const resetPlanForm = () => {
    setEditingPlanId(null);
    setPlanForm({
      code: '',
      name: '',
      audience: 'employer',
      priceMonthlyINR: 999,
      priceYearlyINR: 9999,
      featuresText: '',
    });
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const features = planForm.featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const payload = {
      code: planForm.code.trim(),
      name: planForm.name.trim(),
      audience: planForm.audience,
      priceMonthlyINR: Number(planForm.priceMonthlyINR),
      priceYearlyINR: Number(planForm.priceYearlyINR),
      features,
    };
    try {
      if (editingPlanId) {
        await adminApi.patch(`/admin/plans/${editingPlanId}`, payload);
        setFeedback(`Plan "${payload.name}" updated.`);
      } else {
        await adminApi.post('/admin/plans', payload);
        setFeedback(`Plan "${payload.name}" created.`);
      }
      resetPlanForm();
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not save subscription plan.');
    }
  };

  const createService = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.post('/payments/career-services/catalog', {
        ...svcForm,
        priceINR: Number(svcForm.priceINR),
      });
      setFeedback(`Service "${svcForm.title}" created.`);
      setSvcForm({ code: '', title: '', description: '', priceINR: 999 });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create career service.');
    }
  };

  const toggleService = async (svc: any) => {
    if (!svc._id) return;
    await adminApi.patch(`/payments/career-services/catalog/${svc._id}`, { isActive: !svc.isActive });
    load();
  };

  const reconcileInvoice = async (inv: any) => {
    await adminApi.patch(`/payments/invoices/${inv._id}/status`, {
      status: 'Paid',
      paidINR: inv.totalINR,
      reconciliationStatus: 'reconciled',
      reason: 'Reconciled by Finance',
    });
    setFeedback(`Invoice ${inv.invoiceNumber} marked Paid & Reconciled.`);
    load();
  };

  const decideRefund = async (refundId: string, status: 'approved' | 'rejected') => {
    await adminApi.patch(`/payments/refunds/${refundId}/decision`, {
      status,
      decisionReason: `${status} by Finance`,
    });
    setFeedback(`Refund ${status}.`);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Finance, Plans &amp; Career Services</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Employer commercial invoicing, collections &amp; reconciliation separated from optional Candidate Career Services.
        </p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] p-3 text-xs text-[#7A0C16]">{feedback}</div>}

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Employer Invoiced</p>
          <p className="mt-1 font-serif text-xl font-bold">{formatINR(summary?.employerInvoicedINR ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Collected</p>
          <p className="mt-1 font-serif text-xl font-bold text-[#7A0C16]">{formatINR(summary?.employerCollectedINR ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Outstanding</p>
          <p className="mt-1 font-serif text-xl font-bold text-amber-700">{formatINR(summary?.employerOutstandingINR ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Overdue Invoices</p>
          <p className="mt-1 font-serif text-xl font-bold">{summary?.overdueInvoicesCount ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Career Service Rev</p>
          <p className="mt-1 font-serif text-xl font-bold">{formatINR(summary?.candidateServicesRevenueINR ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Refunds</p>
          <p className="mt-1 font-serif text-xl font-bold">{formatINR(summary?.refundedINR ?? 0)}</p>
        </div>
      </div>

      <DynamicPricingView />

      <form onSubmit={createService} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-5">
        <input required placeholder="Code (e.g. cv_plus)" value={svcForm.code} onChange={(e) => setSvcForm({ ...svcForm, code: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
        <input required placeholder="Service Title" value={svcForm.title} onChange={(e) => setSvcForm({ ...svcForm, title: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
        <input required placeholder="Description" value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs sm:col-span-2" />
        <div className="flex gap-2">
          <input required type="number" min={1} value={svcForm.priceINR} onChange={(e) => setSvcForm({ ...svcForm, priceINR: Number(e.target.value) })} className="w-24 rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
          <button type="submit" className="flex-1 rounded-xl bg-[#A6101E] px-3 py-2 text-xs font-semibold text-white">+ Add Service</button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Employer Invoices ({invoices.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {invoices.slice(0, 8).map((inv) => (
              <div key={inv._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{inv.invoiceNumber} • {formatINR(inv.totalINR)} ({inv.status})</span>
                {inv.reconciliationStatus !== 'reconciled' && (
                  <button onClick={() => reconcileInvoice(inv)} className="rounded border border-[#A6101E] px-2 py-0.5 text-[#A6101E]">
                    Mark Paid &amp; Reconcile
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Refund Requests ({refunds.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {refunds.slice(0, 8).map((r) => (
              <div key={r._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{formatINR(r.amountINR)} — {r.reason} ({r.status})</span>
                {r.status === 'requested' && (
                  <div className="space-x-1">
                    <button onClick={() => decideRefund(r._id, 'approved')} className="rounded border border-[#A6101E] px-2 py-0.5 text-[#A6101E]">Approve</button>
                    <button onClick={() => decideRefund(r._id, 'rejected')} className="rounded border border-red-300 px-2 py-0.5 text-red-700">Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Career Services ({services.length}) &amp; Orders ({orders.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {services.map((s: any, idx: number) => (
              <div key={s._id || idx} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>{s.title || s.name || s.serviceType} — {formatINR(s.priceINR ?? 0)}</span>
                {s._id && (
                  <button onClick={() => toggleService(s)} className="rounded border px-2 py-0.5">
                    {s.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 lg:col-span-2">
          <h2 className="font-serif text-lg font-bold">Subscription Plans ({plans.length}) &amp; Payments ({payments.length})</h2>
          <p className="mt-1 text-xs text-[#5C6460]">
            Set plan pricing and features here. Active plans sync live to the public Plan Selection page.
          </p>

          <form onSubmit={savePlan} className="mt-4 grid gap-3 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              placeholder="Code (e.g. employer_job_posting)"
              value={planForm.code}
              onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Plan Name"
              value={planForm.name}
              onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
            />
            <select
              value={planForm.audience}
              onChange={(e) => setPlanForm({ ...planForm, audience: e.target.value as 'employer' | 'candidate' })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
            >
              <option value="employer">Employer</option>
              <option value="candidate">Candidate</option>
            </select>
            <input
              required
              type="number"
              min={0}
              placeholder="Monthly ₹"
              value={planForm.priceMonthlyINR}
              onChange={(e) => setPlanForm({ ...planForm, priceMonthlyINR: Number(e.target.value) })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Yearly ₹"
              value={planForm.priceYearlyINR}
              onChange={(e) => setPlanForm({ ...planForm, priceYearlyINR: Number(e.target.value) })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              placeholder="Plan features (one per line)"
              value={planForm.featuresText}
              onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-xs sm:col-span-2 lg:col-span-4"
            />
            <div className="flex flex-col justify-end gap-2">
              <button type="submit" className="rounded-xl bg-[#A6101E] px-3 py-2 text-xs font-semibold text-white">
                {editingPlanId ? 'Update Plan' : '+ Add Plan'}
              </button>
              {editingPlanId && (
                <button type="button" onClick={resetPlanForm} className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-1.5 text-xs">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="mt-4 space-y-2 text-xs">
            {plans.map((p) => (
              <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6E3] pb-2">
                <div>
                  <span className="font-semibold text-[#151515]">{p.name}</span>{' '}
                  <span className="text-[#5C6460]">({p.code} • {p.audience}) — {formatINR(p.priceMonthlyINR)}/mo • {formatINR(p.priceYearlyINR)}/yr</span>
                  {Array.isArray(p.features) && p.features.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-[#5C6460]">{p.features.length} feature(s)</p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => startEditPlan(p)} className="rounded border border-[#A6101E] px-2 py-0.5 text-[#A6101E]">
                    Edit
                  </button>
                  <button onClick={() => togglePlan(p)} className="rounded border border-[#E2E6E3] px-2 py-0.5">
                    {p.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => deletePlan(p)}
                    className="rounded border border-red-200 px-2 py-0.5 text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationsView() {
  const [logs, setLogs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [audience, setAudience] = useState<'all' | 'candidates' | 'employers' | 'internal_hr'>('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = () => {
    Promise.allSettled([
      adminApi.get('/notifications/templates'),
      adminApi.get('/notifications/delivery-logs'),
    ]).then(([t, l]) => {
      if (t.status === 'fulfilled') setTemplates(t.value.data?.data ?? []);
      if (l.status === 'fulfilled') setLogs(l.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data } = await adminApi.post('/notifications/broadcast', { audience, title, message });
    setFeedback(data?.message || 'Broadcast sent.');
    setTitle('');
    setMessage('');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Notifications</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Send platform notifications and inspect delivery logs &amp; templates.</p>
      </div>
      {feedback && <div className="rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] p-3 text-xs text-[#7A0C16]">{feedback}</div>}
      <form onSubmit={sendBroadcast} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <h2 className="font-serif text-lg font-bold">Send Broadcast Notification</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={audience} onChange={(e) => setAudience(e.target.value as any)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
            <option value="all">All Active Users</option>
            <option value="candidates">Candidates</option>
            <option value="employers">Employers</option>
            <option value="internal_hr">Internal HR</option>
          </select>
          <input required placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
        </div>
        <textarea required rows={2} placeholder="Message..." value={message} onChange={(e) => setMessage(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#A6101E] px-4 py-2 text-xs font-semibold text-white">Send Broadcast</button>
      </form>
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <h2 className="font-serif text-lg font-bold">Templates ({templates.length}) &amp; Delivery Logs ({logs.length})</h2>
        <div className="mt-3 space-y-2 text-xs">
          {logs.slice(0, 10).map((l) => (
            <div key={l._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
              <span>{l.eventKey} ({l.channel})</span>
              <span className="text-[#5C6460]">{l.status} • {formatDateTimeIST(l.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReportsView() {
  const modules = [
    'marketplace',
    'employer',
    'recruitment_funnel',
    'hr_performance',
    'client_service',
    'hrms',
    'finance',
    'career_services',
  ];
  const [selected, setSelected] = useState('marketplace');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [location, setLocation] = useState('');
  const [report, setReport] = useState<{ definition?: string; metrics?: Record<string, any> } | null>(null);

  const load = () => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (location) params.location = location;
    adminApi
      .get(`/reports/${selected}`, { params })
      .then((res) => setReport(res.data?.data ?? null))
      .catch(() => setReport(null));
  };

  useEffect(() => {
    load();
  }, [selected]);

  const metrics = report?.metrics ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Reports &amp; Analytics</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Live aggregated metrics across all 8 platform reporting modules.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {modules.map((m) => (
          <button
            key={m}
            onClick={() => setSelected(m)}
            className={`rounded-xl px-3 py-2 text-xs font-semibold capitalize ${
              selected === m ? 'bg-[#A6101E] text-white' : 'border border-[#E2E6E3] bg-white'
            }`}
          >
            {m.replace('_', ' ')}
          </button>
        ))}
      </div>
      <div className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-4 sm:grid-cols-4">
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
        <input placeholder="Location filter" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs" />
        <button onClick={load} className="rounded-xl bg-[#A6101E] px-4 py-2 text-xs font-semibold text-white">Apply Filters</button>
      </div>
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-bold capitalize">{selected.replace('_', ' ')} Report</h2>
            {report?.definition && <p className="mt-0.5 text-xs text-[#5C6460]">{report.definition}</p>}
          </div>
          <a
            href={`${API_URL}/reports/${selected}/export`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-[#A6101E] px-3 py-1.5 text-xs font-semibold text-[#A6101E]"
          >
            Export CSV
          </a>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {Object.entries(metrics).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-[#E2E6E3] p-4">
              <p className="text-xs text-[#5C6460]">{k}</p>
              <p className="mt-1 text-xl font-bold">{String(v)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsView() {
  const [configs, setConfigs] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [form, setForm] = useState({ category: 'job_category', key: '', label: '' });

  const load = () => {
    Promise.allSettled([
      adminApi.get('/master-data/configs'),
      adminApi.get('/locations'),
      adminApi.get('/master-data/roles'),
    ]).then(([c, l, r]) => {
      if (c.status === 'fulfilled') {
        const d = c.value.data?.data;
        setConfigs(Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : []);
      }
      if (l.status === 'fulfilled') {
        const d = l.value.data?.data;
        setLocations(Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : []);
      }
      if (r.status === 'fulfilled') {
        const d = r.value.data?.data;
        setRoles(Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : []);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const addConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminApi.post('/master-data/configs', form);
    setForm({ category: 'job_category', key: '', label: '' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Settings &amp; Master Data</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Manage job categories, skills, industries, locations, and role permissions.</p>
      </div>
      <form onSubmit={addConfig} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-4">
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
          <option value="job_category">Job Category</option>
          <option value="industry">Industry</option>
          <option value="skill">Skill</option>
          <option value="leave_type">Leave Type</option>
          <option value="platform_setting">Platform Setting</option>
        </select>
        <input required placeholder="Key (e.g. cloud_ops)" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <input required placeholder="Label (e.g. Cloud Ops)" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#A6101E] px-4 py-2 text-sm font-semibold text-white">+ Add Config</button>
      </form>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Master Configs ({configs.length})</h2>
          <div className="mt-3 max-h-72 overflow-y-auto space-y-1.5 text-xs">
            {configs.map((c) => (
              <div key={c._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                <span>{c.label} ({c.category})</span>
                <span className="text-[#5C6460]">{c.key}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Locations ({locations.length}) &amp; Roles ({roles.length})</h2>
          <div className="mt-3 max-h-72 overflow-y-auto space-y-1.5 text-xs">
            {roles.map((r) => (
              <div key={r._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                <span className="font-semibold">{r.name}</span>
                <span className="text-[#5C6460]">{r.permissions?.length ?? 0} permissions</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuditLogsView() {
  const [logs, setLogs] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const load = () => {
    adminApi
      .get('/admin/audit-logs', { params: { q, page, limit: 25 } })
      .then((res) => setLogs(res.data?.data ?? []))
      .catch(() => setLogs([]));
  };

  useEffect(() => {
    load();
  }, [page]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Audit Logs</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Immutable security &amp; operational activity history.</p>
      </div>
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex gap-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search action or target..." className="flex-1 rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <button onClick={load} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm">Search</button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E6E3] uppercase text-[#5C6460]">
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Target</th>
                <th className="px-3 py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id} className="border-b border-[#E2E6E3] last:border-0">
                  <td className="px-3 py-2 font-semibold">{l.action}</td>
                  <td className="px-3 py-2">{l.actorId?.email || 'System'}</td>
                  <td className="px-3 py-2">{l.targetType} ({l.targetId})</td>
                  <td className="px-3 py-2 text-[#5C6460]">{formatDateTimeIST(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex justify-between text-xs text-[#5C6460]">
          <span>Page {page}</span>
          <div className="space-x-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded border px-3 py-1 disabled:opacity-50">Prev</button>
            <button onClick={() => setPage((p) => p + 1)} className="rounded border px-3 py-1">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
