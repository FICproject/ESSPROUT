import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

function InternalHRHome() {
  const sections = [
    { name: 'Recruitment Pipeline', desc: 'New Candidate → Contacted → Counselling → Screening → Offer → Joined' },
    { name: 'Counselling Queue', desc: 'Session history, notes, and follow-up scheduling' },
    { name: 'Screening & Verification', desc: 'Qualification, experience, and skills review' },
    { name: 'Client CRM & Managed Recruitment', desc: 'Client agreements, openings, and submissions' },
    { name: 'HRMS & Attendance', desc: 'Employees, branches, leaves, tasks, and targets' },
    { name: 'Placement & Offers', desc: 'Offer tracking and joining confirmation' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F6] p-8 text-[#151515]">
      <div className="mx-auto max-w-6xl">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
          ESSPROUT Internal Operations
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold">Unified Internal HR & Recruitment Portal</h1>
        <p className="mt-2 text-sm text-[#5C6460]">
          Role-based workspace for HR Head, Recruitment Manager, Recruiters, Counsellors, Screening, and HRMS.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <Link
              key={s.name}
              to="/dashboard/overview"
              className="rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#079B55]"
            >
              <h2 className="text-base font-semibold text-[#151515]">{s.name}</h2>
              <p className="mt-1.5 text-xs text-[#5C6460]">{s.desc}</p>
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
        <Route path="*" element={<InternalHRHome />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
