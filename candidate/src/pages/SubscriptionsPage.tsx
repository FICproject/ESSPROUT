import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatINR } from '@essprout/utils';
import { candidateApi, clearSession, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';
import { openRazorpayCheckout } from '../lib/razorpay';

interface CatalogItem {
  code?: string;
  type?: string;
  title: string;
  priceINR: number;
  description: string;
  inclusions?: string[];
  deliveryDays?: number;
}

export default function SubscriptionsPage() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [orders, setOrders] = useState<Array<{ _id: string; serviceType: string; priceINR: number; status: string; receiptNumber?: string; paymentId?: string }>>([]);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleLogout = () => {
    clearSession();
    setMenuOpen(false);
    navigate('/login');
  };

  useEffect(() => {
    Promise.all([
      candidateApi.get('/payments/career-services/catalog'),
      user ? candidateApi.get('/payments/me').catch(() => null) : Promise.resolve(null),
    ])
      .then(([catRes, meRes]) => {
        setCatalog(catRes.data?.data ?? []);
        setOrders(meRes?.data?.data?.serviceOrders ?? []);
      })
      .catch(() => setError('Unable to load career services catalog.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleOrder(
    purpose: 'candidate_premium' | 'career_service',
    amountINR: number,
    serviceType?: string
  ) {
    setStatusMsg(null);
    if (!user) {
      setStatusMsg('Please sign in first to purchase optional career services.');
      return;
    }
    if (purpose === 'career_service' && !termsAccepted) {
      setStatusMsg('Please accept the Career Services terms before checkout.');
      return;
    }
    try {
      const { data: cfgRes } = await candidateApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setStatusMsg('Razorpay is not configured yet in backend/.env.');
        return;
      }

      const idempotencyKey = `${user.id}-${purpose}-${serviceType || 'prem'}-${Date.now()}`;
      const serviceItem =
        purpose === 'career_service'
          ? catalog.find((c) => (c.code || c.type || c.title) === serviceType)
          : undefined;
      const rzpOrderRes = await candidateApi.post('/payments/razorpay/order', {
        amountINR,
        purpose,
        planCode: purpose === 'candidate_premium' ? 'candidate_premium' : serviceType,
        planName:
          purpose === 'candidate_premium'
            ? 'Candidate Premium'
            : serviceItem?.title || serviceType,
        billingCycle: purpose === 'candidate_premium' ? 'monthly' : 'one_time',
        validityDays: purpose === 'candidate_premium' ? 30 : undefined,
        serviceType,
        termsAccepted,
        idempotencyKey,
        receipt: idempotencyKey.slice(0, 40),
        notes: { purpose, serviceType: serviceType || '' },
      });

      const rzpOrder = rzpOrderRes?.data?.data;
      if (!rzpOrder?.id) {
        setStatusMsg('Could not create Razorpay order.');
        return;
      }

      await openRazorpayCheckout({
        keyId,
        orderId: rzpOrder.id,
        amountPaise: rzpOrder.amount || Math.round(amountINR * 100),
        description:
          purpose === 'candidate_premium'
            ? 'ESSPROUT Candidate Premium'
            : `Career Service: ${serviceItem?.title || serviceType || 'Service'}`,
        prefill: {
          name: user.fullName,
          email: user.email,
        },
        onSuccess: async (resp) => {
          try {
            await candidateApi.post('/payments/verify', {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setStatusMsg(`Payment successful! ID: ${resp.razorpay_payment_id}`);
            const meRes = await candidateApi.get('/payments/me').catch(() => null);
            setOrders(meRes?.data?.data?.serviceOrders ?? []);
          } catch {
            setStatusMsg(
              `Payment received (${resp.razorpay_payment_id}), but verification failed. Please contact support.`
            );
          }
        },
        onDismiss: () => {
          setStatusMsg('Payment cancelled.');
        },
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        'Could not initiate payment order.';
      setStatusMsg(msg);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="sticky top-0 z-40 border-b border-[#E2E6E3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain"
            />
            <span className="text-lg font-bold tracking-tight">ESSPROUT</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#151515] md:flex">
            {!user && <Link to="/" className="hover:text-[#079B55]">Home</Link>}
            <Link to="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link to="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="font-semibold text-[#079B55]">Premium</Link>
            <Link to="/about" className="hover:text-[#079B55]">About Us</Link>
          </nav>
          <div className="flex items-center gap-4 text-sm">
            {user ? (
              <ProfileDropdown />
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
          Optional Career Boosters
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold">
          Candidate Premium &amp; Career Services
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5C6460]">
          Job registration, search, and applications on ESSPROUT are always 100% free. These
          optional services help accelerate your preparation and profile visibility.
        </p>

        {statusMsg && (
          <div className="mt-5 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {statusMsg}
          </div>
        )}

        <div className="mt-8 rounded-2xl border border-[#079B55]/30 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-semibold uppercase text-[#079B55]">
                3-Month Free Trial Included on Signup
              </span>
              <h2 className="mt-1 font-serif text-2xl font-bold">Candidate Premium</h2>
              <p className="mt-1 text-sm text-[#5C6460]">
                Priority profile visibility, instant job alerts, and application insights.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-2xl font-bold">{formatINR(299)} / month</p>
              <button
                type="button"
                onClick={() => handleOrder('candidate_premium', 299)}
                className="mt-2 rounded-lg bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
              >
                Upgrade to Premium
              </button>
            </div>
          </div>
        </div>

        <h2 className="mt-10 font-serif text-2xl font-bold">Optional Career Services</h2>
        <label className="mt-2 flex items-center gap-2 text-xs text-[#5C6460]">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
          />
          I accept the Career Services Terms &amp; Refund Policy (job applications remain 100% free).
        </label>
        {loading ? (
          <p className="mt-4 text-sm text-[#5C6460]">Loading career services...</p>
        ) : error ? (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        ) : catalog.length === 0 ? (
          <p className="mt-4 text-sm text-[#5C6460]">No career services available right now.</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {catalog.map((item) => {
              const serviceKey = item.code || item.type || item.title;
              return (
                <div
                  key={serviceKey}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{item.title}</h3>
                      {item.deliveryDays && (
                        <span className="rounded-full bg-[#F7F8F6] px-2.5 py-0.5 text-[11px] text-[#5C6460]">
                          {item.deliveryDays} days delivery
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-[#5C6460]">{item.description}</p>
                    {item.inclusions && item.inclusions.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[#5C6460]">
                        {item.inclusions.map((inc) => (
                          <li key={inc}>{inc}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#E2E6E3] pt-4">
                    <span className="text-lg font-bold text-[#056B3C]">
                      {formatINR(item.priceINR)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOrder('career_service', item.priceINR, serviceKey)}
                      className="rounded-lg border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                    >
                      Book Service
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {orders.length > 0 && (
          <div className="mt-10 rounded-2xl border border-[#E2E6E3] bg-white p-6">
            <h2 className="font-serif text-xl font-bold">My Career Service Orders</h2>
            <div className="mt-3 space-y-2 text-xs">
              {orders.map((o) => (
                <div key={o._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3">
                  <span>{o.serviceType} {o.receiptNumber ? `(${o.receiptNumber})` : ''}</span>
                  <span className="font-semibold">{formatINR(o.priceINR)} • {o.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
