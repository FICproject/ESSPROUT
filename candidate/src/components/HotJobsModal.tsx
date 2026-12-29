import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, MapPin, Briefcase, Flame, IndianRupee, Building2, Search } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';

interface HotJobsModalProps {
  jobs: JobSummary[];
  loading: boolean;
  error: string | null;
  onCancel: () => void;
  onViewAll: () => void;
}

export function HotJobsModal({
  jobs,
  loading,
  error,
  onCancel,
  onViewAll,
}: HotJobsModalProps) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const displayJobs = jobs.slice(0, 3);
  const locationOptions = Array.from(new Set(jobs.map((j) => j.location).filter(Boolean)));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ classification: 'hot' });
    if (q.trim()) params.set('q', q.trim());
    if (location) params.set('location', location);
    onCancel();
    navigate(`/jobs?${params.toString()}`);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-[fadeIn_0.25s_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hot-jobs-modal-title"
    >
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      <div className="relative max-h-[90svh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-4 shadow-[0_24px_70px_rgba(15,38,42,0.22)] sm:rounded-3xl sm:p-8 animate-[slideUp_0.3s_ease-out]">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close Hot Jobs popup"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E6E3] text-[#5C6460] transition hover:border-[#079B55] hover:text-[#151515]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-8">
          <h2
            id="hot-jobs-modal-title"
            className="font-serif text-2xl font-bold text-[#151515] sm:text-3xl"
          >
            🔥 Hot Jobs For You
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6460]">
            Explore trending job opportunities and find your next career move.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="mt-4 flex flex-col gap-2 rounded-2xl border border-[#E2E6E3] bg-white p-2 shadow-sm sm:flex-row sm:items-center sm:rounded-full"
        >
          <div className="flex flex-1 items-center gap-2 px-3 py-1.5">
            <Search className="h-4 w-4 shrink-0 text-[#5C6460]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Job title, skills, or keyword"
              className="w-full text-sm text-[#151515] placeholder:text-[#5C6460] focus:outline-none"
            />
          </div>
          <div className="hidden h-6 w-px bg-[#E2E6E3] sm:block" />
          <div className="flex items-center gap-2 px-3 py-1.5 sm:w-44">
            <MapPin className="h-4 w-4 shrink-0 text-[#5C6460]" />
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-transparent text-sm text-[#151515] focus:outline-none"
            >
              <option value="">All Locations</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#079B55] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
          >
            Search Jobs
          </button>
        </form>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-4"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-xs text-red-700">
              {error}
            </div>
          ) : displayJobs.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-6 text-center text-sm text-[#5C6460]">
              No hot jobs are currently published. Click &ldquo;View All&rdquo; to browse all
              openings.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {displayJobs.map((job) => {
                const companyObj =
                  typeof job.companyId === 'object' && job.companyId !== null
                    ? job.companyId
                    : null;
                const companyName = companyObj?.name || job.companyName || 'Verified Employer';
                const logoUrl = companyObj?.logoUrl;
                const salaryLabel =
                  job.salaryMin && job.salaryMax
                    ? `${formatINR(job.salaryMin)} – ${formatINR(job.salaryMax)}`
                    : job.salaryMin
                    ? `From ${formatINR(job.salaryMin)}`
                    : 'Competitive CTC';

                return (
                  <div
                    key={job._id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 transition hover:-translate-y-0.5 hover:border-[#079B55] hover:bg-white hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-white">
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt={companyName}
                              className="h-full w-full object-contain p-1"
                            />
                          ) : (
                            <Building2 className="h-5 w-5 text-[#079B55]" />
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#FFD1A6] bg-[#FFF4E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#FF6A00]">
                          <Flame className="h-3 w-3" />
                          {job.isFeatured ? 'Featured' : 'Trending'}
                        </span>
                      </div>

                      <h3 className="mt-3 line-clamp-2 text-sm font-bold text-[#151515]">
                        {job.title}
                      </h3>
                      <p className="mt-0.5 truncate text-xs font-medium text-[#5C6460]">
                        {companyName}
                      </p>
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-[#E2E6E3] pt-3 text-[11px] text-[#5C6460]">
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#079B55]" />
                        {job.location}
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <IndianRupee className="h-3.5 w-3.5 shrink-0 text-[#079B55]" />
                        {salaryLabel}
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#079B55]" />
                        {job.jobType}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#079B55] bg-white px-5 py-2.5 text-xs font-semibold text-[#079B55] transition hover:bg-[#E6F5ED]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onViewAll}
            className="rounded-xl bg-[#079B55] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
          >
            View All
          </button>
        </div>
      </div>
    </div>
  );
}
