import React, { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';

export function RecruitmentCrmView() {
  const [tab, setTab] = useState<'clients' | 'requests' | 'vacancies' | 'submissions'>('clients');
  const [clients, setClients] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [clientForm, setClientForm] = useState({
    companyName: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    location: '',
    feePercentage: 8.33,
  });

  const loadAll = () => {
    setLoading(true);
    setError('');
    Promise.all([
      adminApi.get('/recruitment/clients'),
      adminApi.get('/recruitment/requests'),
      adminApi.get('/recruitment/requirements'),
      adminApi.get('/recruitment/submissions'),
    ])
      .then(([c, r, v, s]) => {
        setClients(c.data?.data ?? []);
        setRequests(r.data?.data ?? []);
        setVacancies(v.data?.data ?? []);
        setSubmissions(s.data?.data ?? []);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load recruitment CRM data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.post('/recruitment/clients', clientForm);
      setFeedback(`Client "${clientForm.companyName}" created.`);
      setClientForm({
        companyName: '',
        contactName: '',
        contactEmail: '',
        contactPhone: '',
        location: '',
        feePercentage: 8.33,
      });
      loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create client.');
    }
  };

  const addAgreement = async (clientId: string) => {
    const title = window.prompt('Agreement title (e.g., MSA 2026):');
    if (!title) return;
    try {
      await adminApi.post(`/recruitment/clients/${clientId}/agreements`, { title, feePercentage: 8.33 });
      setFeedback('Agreement added and activated.');
      loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not add agreement.');
    }
  };

  const updateRequestStatus = async (
    requestId: string,
    status: 'active' | 'on_hold' | 'fulfilled' | 'cancelled'
  ) => {
    try {
      await adminApi.patch(`/recruitment/requests/${requestId}/status`, { status });
      setFeedback(`Request updated to ${status}.`);
      loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update request status.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Client CRM &amp; Managed Recruitment</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Manage client records, agreements, managed recruitment requests, vacancies, and candidate submissions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'clients', label: `Clients (${clients.length})` },
          { key: 'requests', label: `Requests (${requests.length})` },
          { key: 'vacancies', label: `Vacancies (${vacancies.length})` },
          { key: 'submissions', label: `Submissions (${submissions.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.key ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-xs text-[#056B3C]">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-8 text-center text-sm text-[#5C6460]">
          Loading recruitment CRM...
        </div>
      ) : tab === 'clients' ? (
        <div className="space-y-6">
          <form onSubmit={handleCreateClient} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3">
            <input
              required
              placeholder="Client Company Name"
              value={clientForm.companyName}
              onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Contact Name"
              value={clientForm.contactName}
              onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Contact Email"
              value={clientForm.contactEmail}
              onChange={(e) => setClientForm({ ...clientForm, contactEmail: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Contact Phone"
              value={clientForm.contactPhone}
              onChange={(e) => setClientForm({ ...clientForm, contactPhone: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Location"
              value={clientForm.location}
              onChange={(e) => setClientForm({ ...clientForm, location: e.target.value })}
              className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-xl bg-[#079B55] px-4 py-2 text-sm font-semibold text-white">
              + Add Client
            </button>
          </form>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                  <th className="px-3 py-2">Company</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">Account Owner</th>
                  <th className="px-3 py-2">Agreement</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-2 font-medium">{c.companyName}</td>
                    <td className="px-3 py-2 text-xs text-[#5C6460]">
                      {c.contactName} ({c.contactEmail})
                    </td>
                    <td className="px-3 py-2 text-xs">{c.accountOwnerId?.fullName || 'Unassigned'}</td>
                    <td className="px-3 py-2 text-xs capitalize">
                      {c.agreementStatus} ({c.feePercentage ?? 8.33}%)
                    </td>
                    <td className="px-3 py-2 text-xs">
                      <button
                        onClick={() => addAgreement(c._id)}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 hover:border-[#079B55]"
                      >
                        + Agreement
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'requests' ? (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs uppercase text-[#5C6460]">
                <th className="px-3 py-2">Job Title</th>
                <th className="px-3 py-2">Employer</th>
                <th className="px-3 py-2">Headcount</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r._id} className="border-b border-[#E2E6E3] last:border-0">
                  <td className="px-3 py-2 font-medium">{r.jobTitle}</td>
                  <td className="px-3 py-2 text-xs text-[#5C6460]">{r.companyId?.name || '—'}</td>
                  <td className="px-3 py-2 text-xs">{r.headcount}</td>
                  <td className="px-3 py-2 text-xs capitalize">{r.status.replace('_', ' ')}</td>
                  <td className="px-3 py-2 space-x-2 text-xs">
                    <button onClick={() => updateRequestStatus(r._id, 'active')} className="rounded-lg border border-[#079B55] px-2 py-1 text-[#079B55]">
                      Activate
                    </button>
                    <button onClick={() => updateRequestStatus(r._id, 'on_hold')} className="rounded-lg border border-[#E2E6E3] px-2 py-1">
                      Hold
                    </button>
                    <button onClick={() => updateRequestStatus(r._id, 'fulfilled')} className="rounded-lg border border-[#E2E6E3] px-2 py-1">
                      Fulfil
                    </button>
                    <button onClick={() => updateRequestStatus(r._id, 'cancelled')} className="rounded-lg border border-red-300 px-2 py-1 text-red-700">
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'vacancies' ? (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-sm">
          {vacancies.map((v) => (
            <div key={v._id} className="flex justify-between border-b border-[#E2E6E3] pb-2 last:border-0">
              <div>
                <p className="font-semibold">{v.title}</p>
                <p className="text-xs text-[#5C6460]">
                  {v.clientId?.companyName || 'Client'} • {v.location} • Recruiter: {v.assignedRecruiterId?.fullName || 'Unassigned'}
                </p>
              </div>
              <span className="text-xs font-semibold capitalize">{v.status}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-sm">
          {submissions.map((s) => (
            <div key={s._id} className="flex justify-between border-b border-[#E2E6E3] pb-2 last:border-0">
              <div>
                <p className="font-semibold">{s.candidateId?.fullName || 'Candidate'}</p>
                <p className="text-xs text-[#5C6460]">{s.requirementId?.title || 'Vacancy'}</p>
              </div>
              <span className="rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#056B3C]">
                {s.stage}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
