import React from 'react';
import { Briefcase, Building2, ArrowRight } from 'lucide-react';

interface RoleSelectionModalProps {
  onSelectJobSeeker: () => void;
  onSelectEmployer: () => void;
}

export function RoleSelectionModal({
  onSelectJobSeeker,
  onSelectEmployer,
}: RoleSelectionModalProps) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-modal-title"
    >
      <div className="w-full max-w-2xl rounded-3xl border border-[#E2E6E3] bg-white p-6 shadow-[0_24px_70px_rgba(15,38,42,0.22)] sm:p-10">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#079B55] text-base font-bold text-white">
            E
          </div>
          <h2
            id="role-modal-title"
            className="mt-4 font-serif text-2xl font-bold text-[#151515] sm:text-3xl"
          >
            Welcome to ESSPROUT
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6460] sm:text-base">
            How would you like to get started?
          </p>
        </div>

        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          {/* Option 1: Job Seeker */}
          <div className="group flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#079B55] hover:shadow-lg">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55] transition-colors group-hover:bg-[#079B55] group-hover:text-white">
                <Briefcase className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-serif text-lg font-bold text-[#151515]">
                I&apos;m Looking for a Job
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5C6460]">
                Discover opportunities, explore companies, and find your dream job.
              </p>
            </div>
            <button
              type="button"
              onClick={onSelectJobSeeker}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#079B55] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
            >
              Continue as Job Seeker
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Option 2: Employer */}
          <div className="group flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#079B55] hover:shadow-lg">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55] transition-colors group-hover:bg-[#079B55] group-hover:text-white">
                <Building2 className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-serif text-lg font-bold text-[#151515]">
                I&apos;m Hiring
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5C6460]">
                Find talented candidates and post job opportunities for your company.
              </p>
            </div>
            <button
              type="button"
              onClick={onSelectEmployer}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#079B55] bg-white px-4 py-2.5 text-xs font-semibold text-[#079B55] transition hover:bg-[#079B55] hover:text-white"
            >
              Continue as Employer
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
