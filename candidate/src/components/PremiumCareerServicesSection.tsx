import React, { useEffect, useState } from 'react';
import { formatINR } from '@essprout/utils';
import { candidateApi, getStoredUser } from '../lib/api';

interface CatalogItem {
  code?: string;
  type?: string;
  title: string;
  priceINR: number;
  description: string;
  inclusions?: string[];
  deliveryDays?: number;
}

export function PremiumCareerServicesSection() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [orders, setOrders] = useState<
    Array<{ _id: string; serviceType: string; priceINR: number; status: string; receiptNumber?: string }>
  >([]);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const user = getStoredUser();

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
      const idempotencyKey = `${user.id}-${purpose}-${serviceType || 'prem'}-${Date.now()}`;
      const { data: orderRes } = await candidateApi.post('/payments/create-order', {
        purpose,
        amountINR,
        serviceType,
        termsAccepted,
        idempotencyKey,
      });
      const orderId = orderRes?.data?.razorpayOrderId;
      if (orderId) {
        setStatusMsg(
          `Order ${orderId} created for ${formatINR(amountINR)}. Complete Razorpay checkout to activate.`
        );
      }
    } catch {
      setStatusMsg('Could not initiate payment order.');
    }
  }

  return (
    <section id="premium-section" className="scroll-mt-20 bg-white py-20">
      <div className="mx-auto max-w-6xl px-6">
        <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
          Optional Career Boosters
        </span>
        <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
          Candidate Premium &amp; Career Services
        </h2>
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
              <h3 className="mt-1 font-serif text-2xl font-bold text-[#151515]">Candidate Premium</h3>
              <p className="mt-1 text-sm text-[#5C6460]">
                Priority profile visibility, instant job alerts, and application insights.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-2xl font-bold text-[#151515]">{formatINR(299)} / month</p>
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

        <h3 className="mt-10 font-serif text-2xl font-bold text-[#151515]">Optional Career Services</h3>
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
                      <h4 className="text-lg font-semibold text-[#151515]">{item.title}</h4>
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
            <h3 className="font-serif text-xl font-bold text-[#151515]">My Career Service Orders</h3>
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
      </div>
    </section>
  );
}
