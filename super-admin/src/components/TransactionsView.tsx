import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, X } from 'lucide-react';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { adminApi } from '../lib/api';

type UserTypeFilter = 'all' | 'candidate' | 'company_owner' | 'employer_hr';
type StatusFilter = 'all' | 'paid' | 'created' | 'failed' | 'refunded';

interface TransactionRecord {
  _id: string;
  invoiceNumber?: string;
  purpose: string;
  transactionType?: 'job_posting' | 'hot_job_upgrade' | 'subscription' | 'other' | string;
  jobId?: string;
  originalPaymentId?: string;
  originalJobAmountINR?: number;
  hotJobFullPriceINR?: number;
  upgradeAmountINR?: number;
  serviceType?: string;
  amountINR: number;
  currency?: string;
  status: 'created' | 'paid' | 'failed' | 'refunded' | string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  userType?: string;
  userTypeLabel?: string;
  planCode?: string | null;
  planName?: string | null;
  billingCycle?: string | null;
  validityDays?: number | null;
  subscriptionEndsAt?: string | null;
  buyerName?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  companyName?: string | null;
  userId?: { fullName?: string; email?: string; phone?: string; role?: string } | string;
  companyId?: { name?: string } | string;
  purchasedAt?: string;
  paidAt?: string;
  createdAt?: string;
}

const CANDIDATE_PURPOSES = new Set(['candidate_premium', 'career_service']);

function getUserType(tx: TransactionRecord): string {
  if (tx.userType) return tx.userType;
  if (tx.userId && typeof tx.userId === 'object' && tx.userId.role) return tx.userId.role;
  return CANDIDATE_PURPOSES.has(String(tx.purpose || '')) ? 'candidate' : 'company_owner';
}

function getUserTypeLabel(tx: TransactionRecord): string {
  if (tx.userTypeLabel) return tx.userTypeLabel;
  const role = getUserType(tx);
  if (role === 'candidate') return 'Candidate';
  if (role === 'company_owner') return 'Company Owner';
  if (role === 'employer_hr') return 'Employer HR';
  return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getUserTypeBadgeClass(userType: string): string {
  if (userType === 'candidate') return 'bg-blue-50 text-blue-700 border border-blue-200/70';
  if (userType === 'employer_hr') return 'bg-purple-50 text-purple-700 border border-purple-200/70';
  return 'bg-[#FFF4DC] text-[#152638] border border-[#1E354D]/20';
}

function getStatusBadgeClass(status: string): string {
  if (status === 'paid') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  if (status === 'created') return 'bg-amber-50 text-amber-700 border border-amber-200';
  if (status === 'failed') return 'bg-red-50 text-red-700 border border-red-200';
  if (status === 'refunded') return 'bg-slate-100 text-slate-700 border border-slate-300';
  return 'bg-slate-50 text-slate-700 border border-slate-200';
}

function getStatusLabel(status: string): string {
  if (status === 'created') return 'Pending';
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown';
}

function getBuyerName(tx: TransactionRecord): string {
  if (tx.buyerName) return tx.buyerName;
  if (tx.userId && typeof tx.userId === 'object' && tx.userId.fullName) return tx.userId.fullName;
  return '—';
}

function getBuyerEmail(tx: TransactionRecord): string {
  if (tx.buyerEmail) return tx.buyerEmail;
  if (tx.userId && typeof tx.userId === 'object' && tx.userId.email) return tx.userId.email;
  return '';
}

function getBuyerPhone(tx: TransactionRecord): string {
  if (tx.buyerPhone) return tx.buyerPhone;
  if (tx.userId && typeof tx.userId === 'object' && tx.userId.phone) return tx.userId.phone;
  return '';
}

function getCompanyName(tx: TransactionRecord): string {
  if (tx.companyName) return tx.companyName;
  if (tx.companyId && typeof tx.companyId === 'object' && tx.companyId.name) return tx.companyId.name;
  return '';
}

function formatBillingCycle(cycle?: string | null): string {
  if (!cycle) return '';
  if (cycle === 'one_time') return 'One-time';
  return cycle.charAt(0).toUpperCase() + cycle.slice(1);
}

function csvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export function TransactionsView() {
  const [payments, setPayments] = useState<TransactionRecord[]>([]);
  const [userTypeFilter, setUserTypeFilter] = useState<UserTypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTransactions = useCallback(() => {
    setLoading(true);
    setError('');
    adminApi
      .get('/admin/payments')
      .then((res) => setPayments(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load transactions.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const counts = useMemo(() => {
    const candidate = payments.filter((p) => getUserType(p) === 'candidate');
    const companyOwner = payments.filter((p) => getUserType(p) === 'company_owner');
    const employerHr = payments.filter((p) => getUserType(p) === 'employer_hr');
    const employerAll = payments.filter((p) => getUserType(p) !== 'candidate');
    const paid = payments.filter((p) => p.status === 'paid');
    const pending = payments.filter((p) => p.status === 'created');
    const failed = payments.filter((p) => p.status === 'failed');
    const refunded = payments.filter((p) => p.status === 'refunded');
    const totalCollected = paid.reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0);
    const totalRefunded = refunded.reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0);

    return {
      total: payments.length,
      candidateCount: candidate.length,
      companyOwnerCount: companyOwner.length,
      employerHrCount: employerHr.length,
      employerAllCount: employerAll.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      failedCount: failed.length,
      refundedCount: refunded.length,
      totalCollected,
      totalRefunded,
      netCollected: Math.max(0, totalCollected - totalRefunded),
      candidateCollected: candidate
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0),
      employerCollected: employerAll
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + Number(p.amountINR ?? 0), 0),
    };
  }, [payments]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (userTypeFilter !== 'all' && getUserType(p) !== userTypeFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return [
        p.invoiceNumber,
        getBuyerName(p),
        getBuyerEmail(p),
        getCompanyName(p),
        getUserTypeLabel(p),
        p.planName,
        p.planCode,
        p.purpose,
        p.serviceType,
        p.razorpayOrderId,
        p.razorpayPaymentId,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [payments, userTypeFilter, statusFilter, search]);

  const handleExportCsv = () => {
    const headers = [
      'Invoice',
      'Name',
      'Email',
      'Phone',
      'Company',
      'Member Type',
      'Plan / Service',
      'Plan Code',
      'Billing Cycle',
      'Purpose',
      'Amount (INR)',
      'Status',
      'Razorpay Payment ID',
      'Razorpay Order ID',
      'Date & Time (IST)',
    ];
    const rows = visible.map((p) => [
      p.invoiceNumber || '',
      getBuyerName(p),
      getBuyerEmail(p),
      getBuyerPhone(p),
      getCompanyName(p),
      getUserTypeLabel(p),
      p.planName || String(p.purpose || '').replace(/_/g, ' '),
      p.planCode || '',
      formatBillingCycle(p.billingCycle),
      String(p.purpose || '').replace(/_/g, ' '),
      p.amountINR ?? 0,
      getStatusLabel(p.status),
      p.razorpayPaymentId || '',
      p.razorpayOrderId || '',
      p.purchasedAt || p.createdAt ? formatDateTimeIST(p.purchasedAt || p.createdAt!) : '',
    ]);
    const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `essprout-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#151515]">Transactions</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Track every plan purchase and service payment with member type, plan details, payment
            status, and IST date &amp; time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] hover:bg-[#F7F8F6] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visible.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E354D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#152638] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Total Transactions</p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums">{counts.total}</p>
          <p className="mt-1 text-[11px] text-[#5C6460]">
            {counts.paidCount} paid • {counts.pendingCount} pending
            {counts.failedCount > 0 ? ` • ${counts.failedCount} failed` : ''}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Total Collected (Paid)</p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums text-[#1E354D]">
            {formatINR(counts.totalCollected)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C6460]">Across all plan &amp; service orders</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Total Refunded ({counts.refundedCount})</p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums text-red-700">
            {formatINR(counts.totalRefunded)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C6460]">Confirmed processed refunds</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Net Collected</p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums text-emerald-700">
            {formatINR(counts.netCollected)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C6460]">Collected minus refunded</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">Candidate Payments ({counts.candidateCount})</p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums">
            {formatINR(counts.candidateCollected)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C6460]">Premium plans &amp; career services</p>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
          <p className="text-xs text-[#5C6460]">
            Employer Payments ({counts.employerAllCount})
          </p>
          <p className="mt-1 font-sans text-xl font-semibold lining-nums tabular-nums">
            {formatINR(counts.employerCollected)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C6460]">
            Company Owners ({counts.companyOwnerCount}) &amp; HR ({counts.employerHrCount})
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-[#E2E6E3] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `All (${counts.total})`],
                ['candidate', `Candidate (${counts.candidateCount})`],
                ['company_owner', `Company Owner (${counts.companyOwnerCount})`],
                ['employer_hr', `Employer HR (${counts.employerHrCount})`],
              ] as Array<[UserTypeFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setUserTypeFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  userTypeFilter === key
                    ? 'bg-[#1E354D] text-white'
                    : 'border border-[#E2E6E3] bg-white text-[#5C6460] hover:text-[#151515]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C6460]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, plan, invoice, ID..."
                className="w-full rounded-xl border border-[#E2E6E3] py-1.5 pl-8 pr-3 text-xs focus:border-[#1E354D] focus:outline-none sm:w-56"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-xl border border-[#E2E6E3] bg-white px-3 py-1.5 text-xs font-medium text-[#151515] focus:border-[#1E354D] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="created">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="mt-6 text-center text-xs text-[#5C6460]">Loading transactions...</p>
        ) : visible.length === 0 ? (
          <p className="mt-6 text-center text-xs text-[#5C6460]">
            No matching transactions found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-[#E2E6E3] text-[#5C6460]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Invoice</th>
                  <th className="py-2.5 pr-3 font-semibold">User</th>
                  <th className="py-2.5 pr-3 font-semibold">Member Type</th>
                  <th className="py-2.5 pr-3 font-semibold">Plan Purchased</th>
                  <th className="py-2.5 pr-3 font-semibold">Amount</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 pr-3 font-semibold">Payment / Order ID</th>
                  <th className="py-2.5 font-semibold">Date &amp; Time (IST)</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => {
                  const userType = getUserType(p);
                  const company = getCompanyName(p);
                  const cycle = formatBillingCycle(p.billingCycle);
                  const timestamp = p.purchasedAt || p.paidAt || p.createdAt;
                  return (
                    <tr
                      key={p._id}
                      onClick={() => setSelectedTx(p)}
                      className="cursor-pointer border-b border-[#E2E6E3]/70 transition hover:bg-[#F7F8F6]"
                    >
                      <td className="py-3 pr-3 font-mono text-[11px] font-medium text-[#151515]">
                        {p.invoiceNumber || '—'}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#151515]">{getBuyerName(p)}</p>
                        <p className="text-[11px] text-[#5C6460]">
                          {getBuyerEmail(p) || '—'}
                        </p>
                        {company && (
                          <p className="text-[11px] font-medium text-[#152638]">{company}</p>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getUserTypeBadgeClass(
                            userType
                          )}`}
                        >
                          {getUserTypeLabel(p)}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#151515]">
                          {p.planName || String(p.purpose || '').replace(/_/g, ' ')}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C6460]">
                          <span className="capitalize">
                            {String(p.purpose || '').replace(/_/g, ' ')}
                          </span>
                          {cycle && (
                            <span className="rounded bg-[#F1F3F2] px-1.5 py-0.5 text-[10px] font-medium text-[#151515]">
                              {cycle}
                            </span>
                          )}
                          {p.validityDays && (
                            <span className="text-[10px] text-[#5C6460]">
                              • {p.validityDays}d
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-[#151515]">
                        {formatINR(p.amountINR ?? 0)}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(
                            p.status
                          )}`}
                        >
                          {getStatusLabel(p.status)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 font-mono text-[11px] text-[#5C6460]">
                        {p.razorpayPaymentId && (
                          <div className="text-[#151515]">{p.razorpayPaymentId}</div>
                        )}
                        <div className="text-[10px] text-[#5C6460]">
                          {p.razorpayOrderId || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 text-[#5C6460]">
                        {timestamp ? formatDateTimeIST(timestamp) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E6E3] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E354D]">
                  Transaction Details
                </p>
                <h2 className="mt-0.5 font-serif text-xl font-bold text-[#151515]">
                  {selectedTx.invoiceNumber || 'Invoice'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-lg p-1 text-[#5C6460] hover:bg-[#F7F8F6] hover:text-[#151515]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div>
                <dt className="text-[#5C6460]">Name</dt>
                <dd className="mt-0.5 font-semibold text-[#151515]">{getBuyerName(selectedTx)}</dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Member Type</dt>
                <dd className="mt-0.5">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getUserTypeBadgeClass(
                      getUserType(selectedTx)
                    )}`}
                  >
                    {getUserTypeLabel(selectedTx)}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Email</dt>
                <dd className="mt-0.5 font-medium text-[#151515]">
                  {getBuyerEmail(selectedTx) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Phone</dt>
                <dd className="mt-0.5 font-medium text-[#151515]">
                  {getBuyerPhone(selectedTx) || '—'}
                </dd>
              </div>
              {getCompanyName(selectedTx) && (
                <div className="col-span-2">
                  <dt className="text-[#5C6460]">Company</dt>
                  <dd className="mt-0.5 font-semibold text-[#152638]">
                    {getCompanyName(selectedTx)}
                  </dd>
                </div>
              )}
              <div className="col-span-2 border-t border-[#E2E6E3] pt-3">
                <dt className="text-[#5C6460]">Plan / Service Purchased</dt>
                <dd className="mt-0.5 font-semibold text-[#151515]">
                  {selectedTx.planName || String(selectedTx.purpose || '').replace(/_/g, ' ')}
                  {selectedTx.planCode ? (
                    <span className="ml-2 font-mono text-[11px] font-normal text-[#5C6460]">
                      ({selectedTx.planCode})
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Purpose</dt>
                <dd className="mt-0.5 capitalize font-medium text-[#151515]">
                  {String(selectedTx.purpose || '').replace(/_/g, ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Billing Cycle / Validity</dt>
                <dd className="mt-0.5 font-medium text-[#151515]">
                  {[
                    formatBillingCycle(selectedTx.billingCycle),
                    selectedTx.validityDays ? `${selectedTx.validityDays} Days` : '',
                  ]
                    .filter(Boolean)
                    .join(' • ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Amount</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#1E354D]">
                  {formatINR(selectedTx.amountINR ?? 0)}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Status</dt>
                <dd className="mt-0.5">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(
                      selectedTx.status
                    )}`}
                  >
                    {getStatusLabel(selectedTx.status)}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Razorpay Order ID</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-[#151515]">
                  {selectedTx.razorpayOrderId || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Razorpay Payment ID</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-[#151515]">
                  {selectedTx.razorpayPaymentId || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Order Created (IST)</dt>
                <dd className="mt-0.5 font-medium text-[#151515]">
                  {selectedTx.createdAt ? formatDateTimeIST(selectedTx.createdAt) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6460]">Paid / Completed (IST)</dt>
                <dd className="mt-0.5 font-medium text-[#151515]">
                  {selectedTx.paidAt
                    ? formatDateTimeIST(selectedTx.paidAt)
                    : selectedTx.status === 'paid' && selectedTx.purchasedAt
                    ? formatDateTimeIST(selectedTx.purchasedAt)
                    : '—'}
                </dd>
              </div>
              {selectedTx.subscriptionEndsAt && (
                <div className="col-span-2">
                  <dt className="text-[#5C6460]">Subscription Expires (IST)</dt>
                  <dd className="mt-0.5 font-medium text-[#151515]">
                    {formatDateTimeIST(selectedTx.subscriptionEndsAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
