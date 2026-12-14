import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

function EmployerHome() {
  const modules = [
    { name: 'Company Profile', href: '/dashboard/company-profile' },
    { name: 'HR Management', href: '/dashboard/hr-management' },
    { name: 'Job Postings', href: '/dashboard/job-postings' },
    { name: 'Job Approvals (Owner)', href: '/dashboard/job-approvals' },
    { name: 'Candidate Applications', href: '/dashboard/applications' },
    { name: 'Interview Scheduling', href: '/dashboard/interviews' },
    { name: 'Subscriptions & Invoices', href: '/dashboard/subscriptions' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F6] p-8 text-[#151515]">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT Employer Portal
            </span>
            <h1 className="mt-1 font-serif text-3xl font-bold">Company Owner & HR Workspace</h1>
          </div>
          <Link
            to="/dashboard/job-postings"
            className="rounded-lg bg-[#079B55] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
          >
            Post New Job
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link
              key={m.name}
              to={m.href}
              className="rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#079B55]"
            >
              <h2 className="text-base font-semibold text-[#151515]">{m.name}</h2>
              <p className="mt-1 text-xs text-[#5C6460]">Manage {m.name.toLowerCase()} workflows.</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<EmployerHome />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
