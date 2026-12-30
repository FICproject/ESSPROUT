import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, MapPin, Briefcase, Building2, Search, Clock, Calendar } from 'lucide-react';
import { formatDate, formatINR } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';
import JobApplicationModal from '../components/JobApplicationModal';

export default function HotJobsPage() {
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobSummary | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const navigate = useNavigate();
  const user = getStoredUser();

  useEffect(() => {
    setLoading(true);
    candidateApi
      .get('/jobs', {
        params: {
          classification: 'hot',
          limit: 30,
          q: q || undefined,
          location: location || undefined,
          workMode: workMode || undefined,
          salaryMin: salaryMin || undefined,
        },
      })
      .then((res) => setJobs(res.data?.data ?? []))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, [q, location, workMode, salaryMin]);

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="sticky top-0 z-40 border-b border-[#E2E6E3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain"
            />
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
              <ProfileDropdown />
            ) : (
              <Link to="/login" className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]">
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6 rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <div className="flex items-center gap-2">
            <Flame className="h-6 w-6 text-amber-500" />
            <h1 className="font-serif text-3xl font-bold">Hot &amp; Trending Jobs</h1>
          </div>
          <p className="mt-1 text-sm text-[#5C6460]">
            Priority openings from verified employers. Applications are always free.
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="w-full shrink-0 rounded-2xl border border-[#E2E6E3] bg-white p-5 lg:sticky lg:top-20 lg:w-72">
            <div className="flex items-center justify-between border-b border-[#E2E6E3] pb-3">
              <h2 className="text-base font-bold text-[#151515]">All Filters</h2>
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setLocation('');
                  setWorkMode('');
                  setSalaryMin('');
                }}
                className="text-xs font-semibold text-[#079B55] hover:underline"
              >
                Clear All
              </button>
            </div>
            <div className="mt-4 space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#151515]">Search</label>
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-2">
                  <Search className="h-4 w-4 shrink-0 text-[#5C6460]" />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Title or skill"
                    className="w-full text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Work mode</label>
                <div className="mt-2.5 space-y-2 text-xs text-[#151515]">
                  {['On-site', 'Hybrid', 'Remote'].map((mode) => (
                    <label key={mode} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={workMode === mode}
                        onChange={(e) => setWorkMode(e.target.checked ? mode : '')}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#079B55]"
                      />
                      <span>{mode}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bengaluru"
                  className="mt-2 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
                />
              </div>
              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Min Salary (LPA)</label>
                <select
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="">Any Salary</option>
                  <option value="300000">3+ LPA</option>
                  <option value="500000">5+ LPA</option>
                  <option value="800000">8+ LPA</option>
                  <option value="1200000">12+ LPA</option>
                  <option value="1800000">18+ LPA</option>
                </select>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            {feedback && (
              <div className="mb-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-xs font-medium text-[#056B3C]">
                {feedback}
              </div>
            )}
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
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
            <div className="grid gap-4 md:grid-cols-2">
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
                  <div
                    key={job._id}
                    onClick={() => navigate(`/jobs/${job._id}`)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/jobs/${job._id}`);
                      }
                    }}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-5 transition hover:border-[#079B55]/50 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-white">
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
                          <span className="text-sm font-medium text-[#5C6460]">{companyName}</span>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          Hot Job
                        </span>
                      </div>
                      <h2 className="mt-4 text-lg font-bold text-[#151515]">{job.title}</h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C6460]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {job.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {job.jobType}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="h-3.5 w-3.5" /> Exp: {job.experienceMin ?? 0}–{job.experienceMax ?? 0} yrs
                        </span>
                      </div>
                      {job.salaryMin != null && job.salaryMax != null && (
                        <p className="mt-3 text-sm font-bold text-[#079B55]">
                          {formatINR(job.salaryMin)} – {formatINR(job.salaryMax)} / year
                        </p>
                      )}
                      {job.skills && job.skills.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {job.skills.slice(0, 4).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-md bg-[#E6F5ED] px-2.5 py-1 text-[11px] font-medium text-[#056B3C]"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6E3] pt-3.5">
                      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-[#5C6460]">
                        <Calendar className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        Posted {formatDate(job.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFeedback(null);
                          setSelectedJob(job);
                        }}
                        className="shrink-0 whitespace-nowrap rounded-xl border border-[#079B55] bg-white px-4 py-1.5 text-xs font-semibold text-[#079B55] transition hover:bg-[#079B55] hover:text-white"
                      >
                        Apply Now →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
        {selectedJob && (
          <JobApplicationModal
            job={selectedJob}
            onClose={() => setSelectedJob(null)}
            onSubmitted={(_jobId, applicationCode) => {
              setSelectedJob(null);
              setFeedback(`Application submitted for Hot Job! Reference ID: ${applicationCode}`);
            }}
          />
        )}
      </main>
    </div>
  );
}
