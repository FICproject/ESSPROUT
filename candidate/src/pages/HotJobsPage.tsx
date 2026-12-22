import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, MapPin, Briefcase, Building2 } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';

export default function HotJobsPage() {
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const user = getStoredUser();

  useEffect(() => {
    candidateApi
      .get('/jobs', { params: { classification: 'hot', limit: 30 } })
      .then((res) => setJobs(res.data?.data ?? []))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="sticky top-0 z-40 border-b border-[#E2E6E3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-sm font-bold text-white">
              E
            </span>
            <span className="text-lg font-bold tracking-tight">ESSPROUT</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#151515] md:flex">
            {!user && <Link to="/" className="hover:text-[#079B55]">Home</Link>}
            <Link to="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link to="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="font-semibold text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">Premium</Link>
            <Link to="/about" className="hover:text-[#079B55]">About Us</Link>
          </nav>
          <div className="flex items-center gap-4 text-sm">
            {user ? (
              <Link to="/dashboard" className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]">
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]">
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <div className="flex items-center gap-2">
            <Flame className="h-6 w-6 text-amber-500" />
            <h1 className="font-serif text-3xl font-bold">Hot &amp; Trending Jobs</h1>
          </div>
          <p className="mt-1 text-sm text-[#5C6460]">
            Priority openings from verified employers. Applications are always free.
          </p>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
              <Briefcase className="mx-auto h-10 w-10 text-[#5C6460]/50" />
              <h2 className="mt-3 text-base font-semibold">No hot jobs published right now</h2>
              <p className="mt-1 text-xs text-[#5C6460]">Browse all verified openings on Find Jobs.</p>
              <Link
                to="/jobs"
                className="mt-4 inline-block rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
              >
                Explore All Jobs
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => {
                const companyName =
                  typeof job.companyId === 'object' && job.companyId?.name
                    ? job.companyId.name
                    : job.companyName || 'Verified Employer';
                const logoUrl =
                  typeof job.companyId === 'object' && job.companyId !== null
                    ? (job.companyId as { logoUrl?: string }).logoUrl
                    : undefined;
                return (
                  <div key={job._id} className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-white">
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
                          <div>
                            <span className="text-xs font-medium text-[#5C6460]">{companyName}</span>
                            <h2 className="mt-0.5 text-lg font-semibold text-[#151515]">{job.title}</h2>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          Hot Job
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#5C6460]">
                        <span className="flex items-center gap-1 rounded-md bg-[#F7F8F6] px-2.5 py-1">
                          <MapPin className="h-3.5 w-3.5" /> {job.location}
                        </span>
                        <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">{job.jobType}</span>
                        <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">{job.workMode}</span>
                        {job.salaryMin != null && job.salaryMax != null && (
                          <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">
                            {formatINR(job.salaryMin)} – {formatINR(job.salaryMax)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-5 flex justify-end border-t border-[#E2E6E3] pt-4">
                      <Link
                        to="/jobs?classification=hot"
                        className="rounded-lg bg-[#079B55] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
                      >
                        Apply Now
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
