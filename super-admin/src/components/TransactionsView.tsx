import React, { useEffect, useState } from 'react';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { adminApi } from '../lib/api';

type FilterType = 'all' | 'candidate' | 'employer';

const CANDIDATE_PURPOSES = new Set(['candidate_premium', 'career_service']);

export function TransactionsView() {
  const [payments, setPayments] = useState<any[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    adminApi
      .get('/admin/payments')
      .then((res) => setPayments(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load transactions.'))
      .finally(() => setLoading(false));
  }, []);

  const isCandidate = (p: any) => CANDIDATE_PURPOSES.has(String(p.purpose || ''));

  const candidatePayments = payments.filter(isCandidate);
  const employerPayments = payments.filter((p) => !isCandidate(p));

  const visible =
    filter === 'candidate'
      ? candidatePayments
      : filter === 'employer'
      ? employerPayments
      : payments;

  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0);
  const candidatePaid = candidatePayments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0);
  const employerPaid = employerPayments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Transactions</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          All candidate payments, company owner subscription payments, and transaction history.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Total Transactions</p>
          <p className="mt-1 font-serif text-2xl font-bold">{payments.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Total Collected</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#A6101E]">{formatINR(totalPaid)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Candidate Payments ({candidatePayments.length})</p>
          <p className="mt-1 font-serif text-2xl font-bold">{formatINR(candidatePaid)}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Company Owner Payments ({employerPayments.length})</p>
          <p className="mt-1 font-serif text-2xl font-bold">{formatINR(employerPaid)}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E6E3] pb-3">
          {(
            [
              ['all', `All (${payments.length})`],
              ['candidate', `Candidate Payments (${candidatePayments.length})`],
              ['employer', `Company Owner Payments (${employerPayments.length})`],
            ] as Array<[FilterType, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-[#A6101E] text-white'
                  : 'border border-[#E2E6E3] bg-white text-[#5C6460] hover:text-[#151515]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-[#5C6460]">Loading transactions...</p>
        ) : visible.length === 0 ? (
          <p className="mt-4 text-xs text-[#5C6460]">No transactions found.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E2E6E3] text-[#5C6460]">
                <tr>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Purpose</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Razorpay Order / Payment</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p._id} className="border-b border-[#E2E6E3]/70">
                    <td className="py-2.5 pr-3 font-medium">{p.invoiceNumber || '—'}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isCandidate(p)
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-[#FBECEE] text-[#7A0C16]'
                        }`}
                      >
                        {isCandidate(p) ? 'Candidate' : 'Company Owner'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 capitalize">
                      {String(p.purpose || '').replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">{formatINR(p.amountINR ?? 0)}</td>
                    <td className="py-2.5 pr-3 capitalize">{p.status}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#5C6460]">
                      {p.razorpayPaymentId || p.razorpayOrderId || '—'}
                    </td>
                    <td className="py-2.5 text-[#5C6460]">
                      {p.createdAt ? formatDateTimeIST(p.createdAt) : '—'}
                    </td>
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
