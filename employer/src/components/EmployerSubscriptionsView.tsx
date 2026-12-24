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
        theme: { color: '#3C1053' },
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Subscriptions &amp; Invoices</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          View your active subscription, remaining credits, payment history, and purchase employer plans.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#3C1053]/30 bg-[#F2EBF6] px-4 py-3 text-sm text-[#2A0B3B]">
          {statusMsg}
        </div>
      )}

      {subscriptions.length > 0 && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Active Subscriptions</h2>
          <div className="mt-3 space-y-2 text-xs">
            {subscriptions.map((s: any) => (
              <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6E3] pb-2">
                <span className="font-semibold">{s.planSnapshot?.name || s.planCode}</span>
                <span>Status: {s.status}</span>
                <span>Expires: {s.endsAt ? new Date(s.endsAt).toLocaleDateString() : '—'}</span>
                <span>
                  Credits — Job: {s.credits?.jobTotal ?? 0} | Views: {s.credits?.candidateViewTotal ?? 0} | Leads: {s.credits?.leadTotal ?? 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && <p className="text-sm text-[#5C6460]">Loading subscriptions...</p>}

      {!loading && subscriptions.length === 0 && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 text-sm text-[#5C6460]">
          No active subscriptions yet. Plans are managed by Essprout Admin.
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <h2 className="font-serif text-lg font-bold">Payment &amp; Invoice History ({payments.length})</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-xs text-[#5C6460]">No payments recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-2 text-xs">
            {payments.map((p: any) => (
              <div key={p._id} className="flex flex-wrap justify-between gap-2 border-b border-[#E2E6E3] pb-2">
                <span>{p.invoiceNumber || p.razorpayOrderId}</span>
                <span>{formatINR(p.amountINR ?? 0)}</span>
                <span className="capitalize">{p.status}</span>
                <span>{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
