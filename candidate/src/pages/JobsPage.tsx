import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, MapPin, Bookmark, Briefcase, CheckCircle2, Share2 } from 'lucide-react';
import { JOB_CATEGORIES, JOB_TYPES } from '@essprout/constants';
import { formatINR, formatDate } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';

export default function JobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [jobType, setJobType] = useState(searchParams.get('jobType') || '');
  const [salaryMin, setSalaryMin] = useState(searchParams.get('salaryMin') || '');
  const [classification, setClassification] = useState(searchParams.get('classification') || '');
  const [selectedJob, setSelectedJob] = useState<JobSummary | null>(null);
  const [applyConsent, setApplyConsent] = useState(true);
  const [coverNote, setCoverNote] = useState('');

  const user = getStoredUser();

  async function loadJobs() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await candidateApi.get('/jobs', {
        params: {
          q: q || undefined,
          location: location || undefined,
          category: category || undefined,
          jobType: jobType || undefined,
          salaryMin: salaryMin || undefined,
          classification: classification || undefined,
        },
      });
      setJobs(Array.isArray(data?.data) ? data.data : []);
    } catch {
      setError('Unable to load jobs right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setClassification(searchParams.get('classification') || '');
  }, [searchParams]);

  useEffect(() => {
    candidateApi
      .get('/jobs/locations')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setLocations(res.data.data);
        }
      })
      .catch(() => {});

    if (user?.role === 'candidate') {
      candidateApi
        .get('/candidates/me/saved-jobs')
        .then((res) => {
          const list = (res.data?.data ?? []) as Array<{ _id: string }>;
          setSavedIds(new Set(list.map((j) => j._id)));
        })
        .catch(() => {});
      candidateApi
        .get('/applications/me')
        .then((res) => {
          const list = (res.data?.data ?? []) as Array<{ jobId?: { _id?: string } | string }>;
          setAppliedIds(
            new Set(
              list
                .map((a) => (typeof a.jobId === 'string' ? a.jobId : a.jobId?._id))
                .filter(Boolean) as string[]
            )
          );
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    setClassification(searchParams.get('classification') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadJobs();
    }, 250);
    return () => clearTimeout(timer);
  }, [q, salaryMin, category, jobType, classification, location]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (location) next.set('location', location);
    if (category) next.set('category', category);
    if (jobType) next.set('jobType', jobType);
    if (classification) next.set('classification', classification);
    setSearchParams(next);
    loadJobs();
  }

  async function handleApply(jobId: string, consent = true, note?: string) {
    setFeedback(null);
    if (!user) {
      setFeedback('Please sign in as a candidate to apply (always 100% free).');
      return;
    }
    try {
      const { data } = await candidateApi.post('/applications', {
        jobId,
        applicationConsent: consent,
        coverNote: note || undefined,
      });
      if (data.success) {
        setAppliedIds((prev) => new Set(prev).add(jobId));
        setSelectedJob(null);
        setCoverNote('');
        setFeedback('Application submitted successfully for free! Track it in your dashboard.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not submit application.';
      setFeedback(msg);
    }
  }

  function handleShare(jobId: string, title: string) {
    const url = `${window.location.origin}/jobs?q=${encodeURIComponent(title)}&jobId=${jobId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setFeedback(`Shareable link copied for "${title}".`);
  }

  async function toggleSave(jobId: string) {
    if (!user) {
      setFeedback('Please sign in to save jobs.');
      return;
    }
    const isSaved = savedIds.has(jobId);
    try {
      if (isSaved) {
        await candidateApi.delete(`/candidates/me/saved-jobs/${jobId}`);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
      } else {
        await candidateApi.post(`/candidates/me/saved-jobs/${jobId}`);
        setSavedIds((prev) => new Set(prev).add(jobId));
      }
    } catch {
      setFeedback('Could not update saved jobs.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="border-b border-[#E2E6E3] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-base font-bold text-white">
              E
            </span>
            <span className="text-lg font-bold">ESSPROUT</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#151515] md:flex">
            <Link to="/" className="hover:text-[#079B55]">
              Home
            </Link>
            <Link to="/jobs" className="hover:text-[#079B55]">
              Find Jobs
            </Link>
            <Link to="/companies" className="hover:text-[#079B55]">
              Companies
            </Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">
              Hot Jobs
            </Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">
              Premium
            </Link>
            <Link to="/#about" className="hover:text-[#079B55]">
              About Us
            </Link>
          </nav>
          <div className="flex items-center gap-4 text-sm">
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-[#079B55] px-4 py-2 font-semibold text-white hover:bg-[#056B3C]"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <h1 className="font-serif text-3xl font-bold">Explore Verified Jobs</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Candidate registration, search, and applications are always free.
          </p>

          <form onSubmit={handleSearch} className="mt-5 grid w-full min-w-0 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            <div className="flex items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-2">
              <Search className="h-4 w-4 text-[#5C6460]" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Title or skill"
                className="w-full text-sm focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-2">
              <MapPin className="h-4 w-4 text-[#5C6460]" />
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-transparent text-sm focus:outline-none"
              >
                <option value="">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">All Categories</option>
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">All Job Types</option>
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">All Jobs</option>
              <option value="hot">Hot Jobs</option>
              <option value="normal">Normal Jobs</option>
            </select>
            <select
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">Min Salary (LPA)</option>
              <option value="300000">3+ LPA</option>
              <option value="500000">5+ LPA</option>
              <option value="800000">8+ LPA</option>
              <option value="1200000">12+ LPA</option>
              <option value="1800000">18+ LPA</option>
              <option value="2500000">25+ LPA</option>
            </select>
          </form>
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {feedback}
          </div>
        )}

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              {error}
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
              <Briefcase className="mx-auto h-10 w-10 text-[#5C6460]/50" />
              <h2 className="mt-3 text-base font-semibold">No matching published jobs found</h2>
              <p className="mt-1 text-xs text-[#5C6460]">
                Try clearing filters or searching a different Indian city.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {jobs.map((job) => {
                const companyName =
                  typeof job.companyId === 'object' && job.companyId?.name
                    ? job.companyId.name
                    : job.companyName || 'Verified Employer';
                const rawBranch = (job as unknown as { branchId?: { name?: string; location?: string } }).branchId;
                const branchLabel = rawBranch && typeof rawBranch === 'object' && rawBranch.name ? rawBranch.name : null;
                const isApplied = appliedIds.has(job._id);
                const isSaved = savedIds.has(job._id);

                return (
                  <div
                    key={job._id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-medium text-[#5C6460]">
                            {companyName}
                            {branchLabel ? ` • ${branchLabel}` : ''}
                          </span>
                          <h2 className="mt-0.5 text-lg font-semibold text-[#151515]">
                            {job.title}
                          </h2>
                        </div>
                        <div className="flex items-center gap-2">
                          {job.classification === 'hot' && (
                            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                              Hot Job
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleSave(job._id)}
                            title={isSaved ? 'Remove bookmark' : 'Save job'}
                            className={`rounded-lg border p-1.5 ${
                              isSaved
                                ? 'border-[#079B55] bg-[#E6F5ED] text-[#079B55]'
                                : 'border-[#E2E6E3] text-[#5C6460]'
                            }`}
                          >
                            <Bookmark className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 text-xs text-[#5C6460]">
                        {job.location} • {job.jobType} • {job.workMode} • Exp:{' '}
                        {job.experienceMin ?? 0}–{job.experienceMax ?? 5} yrs
                      </p>
                      {(job.salaryMin || job.salaryMax) && (
                        <p className="mt-1 text-xs font-semibold text-[#056B3C]">
                          {job.salaryMin ? formatINR(job.salaryMin) : ''}
                          {job.salaryMin && job.salaryMax ? ' – ' : ''}
                          {job.salaryMax ? formatINR(job.salaryMax) : ''} / year
                        </p>
                      )}
                      {job.skills && job.skills.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {job.skills.slice(0, 5).map((s) => (
                            <span
                              key={s}
                              className="rounded-md bg-[#F7F8F6] px-2 py-0.5 text-[11px] text-[#5C6460]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#E2E6E3] pt-4">
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#5C6460]">
                          Posted {formatDate(job.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleShare(job._id, job.title)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6460] hover:text-[#079B55]"
                        >
                          <Share2 className="h-3 w-3" /> Share
                        </button>
                      </div>
                      {isApplied ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F5ED] px-3 py-1.5 text-xs font-semibold text-[#056B3C]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Applied
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="rounded-lg bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
                        >
                          View &amp; Apply Free
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#E2E6E3] bg-white p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-serif text-xl font-bold">{selectedJob.title}</h2>
                  <p className="text-xs text-[#5C6460]">
                    {selectedJob.location} • {selectedJob.jobType} • {selectedJob.workMode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="text-xs font-semibold text-[#5C6460]"
                >
                  Close
                </button>
              </div>
              <p className="mt-4 text-sm text-[#151515]">
                {selectedJob.description || 'Verified opening on ESSPROUT.'}
              </p>
              <textarea
                rows={3}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Optional cover note to the hiring team..."
                className="mt-4 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
              />
              <label className="mt-3 flex items-center gap-2 text-xs text-[#5C6460]">
                <input
                  type="checkbox"
                  checked={applyConsent}
                  onChange={(e) => setApplyConsent(e.target.checked)}
                />
                I consent to share my profile and resume with this employer for this application.
              </label>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="rounded-lg border border-[#E2E6E3] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleApply(selectedJob._id, applyConsent, coverNote)}
                  className="rounded-lg bg-[#079B55] px-5 py-2 text-xs font-semibold text-white"
                >
                  Submit Free Application
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
