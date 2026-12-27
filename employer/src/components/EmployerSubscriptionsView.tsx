import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { employerApi } from '../lib/api';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

const CATEGORIES = [
  { key: 'job_posting', title: 'Job Posting' },
  { key: 'candidate_access', title: 'Candidate Database Access' },
  { key: 'combo', title: 'Combined Packages' },
];

export function EmployerSubscriptionsView({ user }: { user: { id?: string; fullName?: string; email?: string } }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.allSettled([
      employerApi.get('/payments/plans?audience=employer'),
      employerApi.get('/payments/me'),
    ])
      .then(([pRes, meRes]) => {
        if (pRes.status === 'fulfilled') setPlans(pRes.value.data?.data ?? []);
        if (meRes.status === 'fulfilled') {
          setPayments(meRes.value.data?.data?.payments ?? []);
          setSubscriptions(meRes.value.data?.data?.subscriptions ?? []);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleBuy = async (plan: any) => {
    setStatusMsg('');
    const base = Number(plan.basePriceINR ?? plan.priceMonthlyINR ?? 0);
    const gst = plan.gstApplicable ? Number(plan.gstAmountINR ?? Math.round((base * Number(plan.gstPercent ?? 18)) / 100)) : 0;
    const total = Number(plan.totalPriceINR ?? base + gst);

    try {
      const { data: cfgRes } = await employerApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setStatusMsg('Razorpay is not configured yet in backend/.env.');
        return;
      }
      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) {
        setStatusMsg('Could not load Razorpay Checkout.');
        return;
      }

      const { data: orderRes } = await employerApi.post('/payments/razorpay/order', {
        amountINR: total,
        purpose: 'company_subscription',
        planId: plan._id,
        planCode: plan.code,
        planName: plan.name,
        billingCycle: 'monthly',
        validityDays: plan.validityDays ?? 30,
        receipt: `emp_${plan.code}_${Date.now()}`.slice(0, 40),
        notes: { planCode: plan.code, planName: plan.name },
      });
      const order = orderRes?.data;
      if (!order?.id) {
        setStatusMsg('Could not create Razorpay order.');
        return;
      }

      const rzp = new window.Razorpay({
        key: keyId,
        amount: order.amount || Math.round(total * 100),
        currency: 'INR',
        name: 'ESSPROUT',
        description: `${plan.name} (${plan.validityDays ?? 30} Days)`,
        order_id: order.id,
        prefill: { name: user.fullName, email: user.email },
        theme: { color: '#2C4364' },
        handler: async (resp: any) => {
          try {
            await employerApi.post('/payments/verify', {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setStatusMsg(`Payment successful! ID: ${resp.razorpay_payment_id}`);
            load();
          } catch {
            setStatusMsg(`Payment received (${resp.razorpay_payment_id}), pending verification.`);
          }
        },
      });
      rzp.open();
    } catch (err: any) {
      setStatusMsg(err?.response?.data?.message || 'Could not initiate payment.');
    }
  };

  const now = new Date();
  const activeSubscriptions = subscriptions.filter((s: any) => {
    const isNotExpired = !s.endsAt || new Date(s.endsAt) > now;
    return s.status === 'active' && isNotExpired;
  });
  const expiredOrPastSubscriptions = subscriptions.filter((s: any) => {
    const isExpired = s.endsAt && new Date(s.endsAt) <= now;
    return s.status !== 'active' || isExpired;
  });
  const activePlanCodes = new Set(
    activeSubscriptions.map((s: any) => String(s.planCode || s.planSnapshot?.code || '').toLowerCase()).filter(Boolean)
  );
  const activePlanIds = new Set(
    activeSubscriptions.map((s: any) => String(s.planId || '')).filter(Boolean)
  );

  const availablePlans = plans.filter((p) => {
    const code = String(p.code || '').toLowerCase();
    const id = String(p._id || '');
    return !activePlanCodes.has(code) && !activePlanIds.has(id);
  });

  const paidPayments = payments.filter((p: any) =>
    ['paid', 'captured', 'completed', 'success'].includes(String(p.status || '').toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Subscriptions &amp; Invoices</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          View your current active plan, remaining credits, available plans, and purchase history.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] px-4 py-3 text-sm text-[#1F3048]">
          {statusMsg}
        </div>
      )}

      {/* 1. My Current Plan */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-[#151515]">My Current Plan</h2>
          {activeSubscriptions.length > 0 && (
            <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
              {activeSubscriptions.length} Active
            </span>
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 text-sm text-[#5C6460]">
            Loading your current plan...
          </div>
        ) : activeSubscriptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C7D1DC] bg-white p-6 text-sm text-[#5C6460]">
            You do not have an active subscription plan yet. Select a plan from <strong>Available Plans</strong> below to get started.
          </div>
        ) : (
          <div className="grid gap-5">
            {activeSubscriptions.map((s: any) => {
              const matchedPlan = plans.find(
                (p) => p.code === s.planCode || String(p._id) === String(s.planId)
              );
              const snap = s.planSnapshot || {};
              const planName = snap.name || matchedPlan?.name || s.planCode || 'Employer Plan';
              const base = Number(snap.basePriceINR ?? matchedPlan?.basePriceINR ?? matchedPlan?.priceMonthlyINR ?? 0);
              const gstApplicable = Boolean(snap.gstApplicable ?? matchedPlan?.gstApplicable);
              const gstPercent = Number(snap.gstPercent ?? matchedPlan?.gstPercent ?? 18);
              const gstAmount = gstApplicable
                ? Number(snap.gstAmountINR ?? matchedPlan?.gstAmountINR ?? Math.round((base * gstPercent) / 100))
                : 0;
              const total = Number(snap.totalPriceINR ?? matchedPlan?.totalPriceINR ?? base + gstAmount);
              const validityDays = Number(snap.validityDays ?? matchedPlan?.validityDays ?? 30);
              const features: string[] = Array.isArray(snap.features)
                ? snap.features
                : Array.isArray(matchedPlan?.features)
                ? matchedPlan.features
                : [];

              const jobTotal = Number(s.credits?.jobTotal ?? 0);
              const jobUsed = Number(s.credits?.jobUsed ?? 0);
              const jobRemaining = Math.max(0, jobTotal - jobUsed);

              const viewTotal = Number(s.credits?.candidateViewTotal ?? 0);
              const viewUsed = Number(s.credits?.candidateViewUsed ?? 0);
              const viewRemaining = Math.max(0, viewTotal - viewUsed);

              const hotTotal = Number(s.credits?.hotJobTotal ?? s.credits?.leadTotal ?? 0);
              const hotUsed = Number(s.credits?.hotJobUsed ?? s.credits?.leadUsed ?? 0);
              const hotRemaining = Math.max(0, hotTotal - hotUsed);

              return (
                <div
                  key={s._id}
                  className="rounded-2xl border-2 border-[#2C4364] bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-2xl font-bold text-[#151515]">{planName}</h3>
                        <span className="rounded-full bg-[#E6F5ED] px-3 py-0.5 text-xs font-bold text-[#056B3C]">
                          Active
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5C6460]">
                        {snap.shortDescription || matchedPlan?.shortDescription || 'Active company subscription plan.'}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-2xl font-bold text-[#2C4364]">{formatINR(total)}</p>
                      <p className="text-xs text-[#5C6460]">
                        {gstApplicable
                          ? `${formatINR(base)} + ${gstPercent}% GST (${formatINR(gstAmount)})`
                          : `${formatINR(base)} (No GST)`}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-xl bg-[#F7F8F6] p-4 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-[#5C6460]">Purchase Date</p>
                      <p className="mt-0.5 font-semibold text-[#151515]">
                        {s.startsAt || s.createdAt ? new Date(s.startsAt || s.createdAt).toLocaleDateString() : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5C6460]">Expiry Date</p>
                      <p className="mt-0.5 font-semibold text-[#151515]">
                        {s.endsAt ? new Date(s.endsAt).toLocaleDateString() : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5C6460]">Plan Validity</p>
                      <p className="mt-0.5 font-semibold text-[#151515]">{validityDays} Days</p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-[#E2E6E3] bg-[#EAEFF5]/40 p-3 text-center">
                      <p className="text-xl font-bold text-[#2C4364]">{jobRemaining}</p>
                      <p className="text-[11px] font-medium text-[#5C6460]">
                        Remaining Job Credits ({jobUsed}/{jobTotal} used)
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E6E3] bg-[#EAEFF5]/40 p-3 text-center">
                      <p className="text-xl font-bold text-[#2C4364]">{viewRemaining}</p>
                      <p className="text-[11px] font-medium text-[#5C6460]">
                        Remaining Candidate Views ({viewUsed}/{viewTotal} used)
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E6E3] bg-[#EAEFF5]/40 p-3 text-center">
                      <p className="text-xl font-bold text-[#2C4364]">{hotRemaining}</p>
                      <p className="text-[11px] font-medium text-[#5C6460]">
                        Remaining Hot / Lead Credits ({hotUsed}/{hotTotal} used)
                      </p>
                    </div>
                  </div>

                  {features.length > 0 && (
                    <div className="mt-4 border-t border-[#E2E6E3] pt-4">
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#5C6460]">
                        Included Benefits
                      </p>
                      <ul className="grid gap-1.5 sm:grid-cols-2">
                        {features.map((f: string) => (
                          <li key={f} className="flex items-start gap-2 text-xs text-[#151515]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#079B55]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Available Plans */}
      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#151515]">Available Plans</h2>
          <p className="mt-0.5 text-xs text-[#5C6460]">
            Plans you can purchase to expand your hiring capacity. Your active plan is shown above.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-[#5C6460]">Loading plans...</p>
        ) : availablePlans.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 text-sm text-[#5C6460]">
            You already have all available plans active.
          </div>
        ) : (
          <div className="space-y-8">
            {CATEGORIES.map((cat) => {
              const catPlans = availablePlans.filter((p) => (p.category || 'job_posting') === cat.key);
              if (catPlans.length === 0) return null;
              return (
                <div key={cat.key}>
                  <h3 className="mb-4 font-serif text-lg font-bold text-[#151515]">{cat.title}</h3>
                  <div className="grid gap-5 md:grid-cols-2">
                    {catPlans.map((plan) => {
                      const base = Number(plan.basePriceINR ?? plan.priceMonthlyINR ?? 0);
                      const gst = plan.gstApplicable
                        ? Number(plan.gstAmountINR ?? Math.round((base * Number(plan.gstPercent ?? 18)) / 100))
                        : 0;
                      const total = Number(plan.totalPriceINR ?? base + gst);
                      const badge =
                        cat.key === 'combo'
                          ? 'Save ₹299'
                          : plan.code === 'emp_job_2'
                          ? 'Save ₹499'
                          : plan.code === 'emp_hot_2'
                          ? 'Save ₹399'
                          : null;
                      return (
                        <div key={plan.code} className="relative flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-sm">
                          {badge && (
                            <span className="absolute -top-2.5 right-4 rounded-full bg-[#D8C3A5] px-2.5 py-0.5 text-[10px] font-bold text-[#1F3048]">
                              {badge}
                            </span>
                          )}
                          <div>
                            <h4 className="font-serif text-xl font-bold lining-nums tabular-nums">{plan.name}</h4>
                            <p className="mt-1 text-xs text-[#5C6460]">{plan.shortDescription}</p>
                            <div className="mt-4 border-y border-[#E2E6E3] py-3">
                              <p className="text-2xl font-bold text-[#2C4364]">{formatINR(total)}</p>
                              <p className="text-xs text-[#5C6460]">
                                {plan.gstApplicable
                                  ? `${formatINR(base)} + ${plan.gstPercent ?? 18}% GST (${formatINR(gst)})`
                                  : `${formatINR(base)} (No GST)`}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-[#1F3048]">
                                Validity: {plan.validityDays ?? 30} Days
                              </p>
                            </div>
                            {Array.isArray(plan.features) && plan.features.length > 0 && (
                              <ul className="mt-3 space-y-1.5">
                                {plan.features.map((f: string) => (
                                  <li key={f} className="flex items-start gap-2 text-xs">
                                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2C4364]" />
                                    <span>{f}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBuy(plan)}
                            className="mt-5 w-full rounded-xl bg-[#2C4364] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F3048]"
                          >
                            Buy Now
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Purchase History */}
      <section className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <h2 className="font-serif text-lg font-bold text-[#151515]">
          Purchase History ({expiredOrPastSubscriptions.length + paidPayments.length})
        </h2>
        {expiredOrPastSubscriptions.length === 0 && paidPayments.length === 0 ? (
          <p className="mt-2 text-xs text-[#5C6460]">No previous purchases or expired plans recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6E3] text-[#5C6460]">
                  <th className="py-2 pr-4 font-semibold">Plan / Reference</th>
                  <th className="py-2 pr-4 font-semibold">Transaction ID</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Purchase Date</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6E3]">
                {expiredOrPastSubscriptions.map((s: any) => (
                  <tr key={`sub-${s._id}`}>
                    <td className="py-2.5 pr-4 font-semibold text-[#151515]">
                      {s.planSnapshot?.name || s.planCode || 'Employer Plan'}
                    </td>
                    <td className="py-2.5 pr-4 text-[#5C6460]">{s.paymentId || s.razorpayPaymentId || '—'}</td>
                    <td className="py-2.5 pr-4 font-medium text-[#151515]">
                      {s.planSnapshot?.totalPriceINR != null ? formatINR(s.planSnapshot.totalPriceINR) : '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-[#5C6460]">
                      {s.startsAt || s.createdAt ? new Date(s.startsAt || s.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-amber-700">
                        {s.endsAt && new Date(s.endsAt) <= now ? 'Expired' : s.status || 'Past'}
                      </span>
                    </td>
                  </tr>
                ))}
                {paidPayments.map((p: any) => (
                  <tr key={`pay-${p._id}`}>
                    <td className="py-2.5 pr-4 font-semibold text-[#151515]">
                      {p.notes?.planName || p.planName || p.invoiceNumber || 'Subscription Payment'}
                    </td>
                    <td className="py-2.5 pr-4 text-[#5C6460]">
                      {p.razorpayPaymentId || p.razorpayOrderId || p.invoiceNumber || '—'}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#151515]">{formatINR(p.amountINR ?? 0)}</td>
                    <td className="py-2.5 pr-4 text-[#5C6460]">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                          ['paid', 'captured', 'completed', 'success'].includes(String(p.status || '').toLowerCase())
                            ? 'bg-[#E6F5ED] text-[#056B3C]'
                            : String(p.status || '').toLowerCase() === 'failed'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status || 'pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
