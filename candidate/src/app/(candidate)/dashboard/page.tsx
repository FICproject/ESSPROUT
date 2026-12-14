import React from 'react';

export default function CandidateDashboardPage() {
  return (
    <div className="min-h-screen bg-[#F7F8F6] p-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-serif text-3xl font-bold text-[#151515]">Candidate Dashboard</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Manage your profile, resume, saved jobs, applications, and 3-month free trial.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {['Profile Completion', 'Applied Jobs', 'Saved Jobs', 'Upcoming Interviews'].map((card) => (
            <div key={card} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <p className="text-xs font-medium text-[#5C6460]">{card}</p>
              <p className="mt-2 text-2xl font-bold text-[#151515]">—</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
