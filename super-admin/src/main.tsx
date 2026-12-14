import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';

function SuperAdminHome() {
  const sidebarModules = [
    'Dashboard',
    'Company Onboarding',
    'Plans & Pricing',
    'People Management',
    'Job Management',
    'Hot Jobs Management',
    'Amount Handling',
    'Subscription Management',
    'Reports & Analytics',
    'Audit Logs',
    'Settings',
  ];

  const metrics = [
    'Total Companies',
    'Total Candidates',
    'Total HRs',
    'Total Jobs',
    'Hot Jobs',
    'Active Subscriptions',
    'Monthly Revenue',
    'Yearly Revenue',
  ];

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="hidden w-64 border-r border-[#E2E6E3] bg-white p-6 md:block">
        <div className="text-lg font-bold text-[#079B55]">ESSPROUT Admin</div>
        <nav className="mt-6 space-y-1.5">
          {sidebarModules.map((item) => (
            <div
              key={item}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#5C6460] hover:bg-[#F7F8F6] hover:text-[#151515]"
            >
              {item}
            </div>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-8">
        <h1 className="font-serif text-3xl font-bold">Super Admin Overview</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Real-time platform metrics, company approvals, plans, and revenue analytics.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <div key={m} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <p className="text-xs font-medium text-[#5C6460]">{m}</p>
              <p className="mt-2 text-2xl font-bold text-[#151515]">—</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<SuperAdminHome />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
