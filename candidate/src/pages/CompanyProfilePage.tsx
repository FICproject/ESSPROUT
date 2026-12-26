import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Building2, CheckCircle2, Globe, MapPin, Search } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';
import JobApplicationModal from '../components/JobApplicationModal';

interface PublicCompany {
  _id?: string;
  id?: string;
  name: string;
  logoUrl?: string;
  industry?: string;
  businessType?: string;
  location?: string;
  city?: string;
  state?: string;
  size?: string;
  yearOfEstablishment?: number;
  website?: string;
  description?: string;
  aboutCompany?: string;
  openRolesCount?: number;
}

export default function CompanyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const user = getStoredUser();
  const [company, setCompany] = useState<PublicCompany | null>(null);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [q, setQ] = useState('');
  const [locFilter, setLocFilter] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobSummary | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      candidateApi.get('/companies/public'),
      candidateApi.get('/jobs', { params: { companyId: id, limit: 50 } }),
    ])
      .then(([cRes, jRes]) => {
        const list: PublicCompany[] = cRes.data?.data ?? [];
        const match = list.find((c) => c._id === id || c.id === id) || null;
        setCompany(match);
        setJobs(jRes.data?.data ?? []);
      })
      .catch(() => {
        setCompany(null);
        setJobs([]);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const filteredJobs = jobs.filter((job) => {
    const matchQ =
      !q.trim() ||
      job.title.toLowerCase().includes(q.trim().toLowerCase()) ||
      (job.skills ?? []).some((s) => s.toLowerCase().includes(q.trim().toLowerCase()));
    const matchLoc =
      !locFilter.trim() ||
      (job.location || '').toLowerCase().includes(locFilter.trim().toLowerCase());
    return matchQ && matchLoc;
  });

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
            <Link to="/companies" className="font-semibold text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">Hot Jobs</Link>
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

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#079B55] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Companies
        </Link>

        {loading ? (
          <div className="mt-6 h-48 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6" />
        ) : !company ? (
          <div className="mt-6 rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
            <Building2 className="mx-auto h-10 w-10 text-[#5C6460]/50" />
            <h1 className="mt-3 text-lg font-semibold">Company not found</h1>
            <Link
              to="/companies"
              className="mt-4 inline-block rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white"
            >
              Browse Companies
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            <section className="rounded-3xl border border-[#E2E6E3] bg-white p-7 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6]">
                    {company.logoUrl ? (
                      <img src={company.logoUrl} alt={company.name} className="h-full w-full object-contain p-1.5" />
                    ) : (
                      <Building2 className="h-9 w-9 text-[#079B55]" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-serif text-3xl font-bold text-[#151515]">{company.name}</h1>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#056B3C]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified Employer
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#5C6460]">
                      {company.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#079B55]" /> {company.location}
                        </span>
                      )}
                      {company.industry && <span>• {company.industry}</span>}
                      {company.businessType && <span>• {company.businessType}</span>}
                    </div>
                    {company.website && (
                      <a
                        href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#079B55] hover:underline"
                      >
                        <Globe className="h-3.5 w-3.5" /> {company.website}
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowing((prev) => !prev)}
                  className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                    following
                      ? 'border border-[#079B55] bg-[#E6F5ED] text-[#056B3C]'
                      : 'bg-[#079B55] text-white hover:bg-[#056B3C]'
                  }`}
                >
                  {following ? 'Following ✓' : '+ Follow Company'}
                </button>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 lg:col-span-8">
                <h2 className="font-serif text-xl font-bold">About {company.name}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
                  {company.aboutCompany ||
                    company.description ||
                    `${company.name} is a verified employer actively hiring talent across India on ESSPROUT.`}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 lg:col-span-4">
                <h2 className="font-serif text-xl font-bold">Company Information</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5C6460]">Industry</span>
                    <span className="font-semibold">{company.industry || 'General'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6460]">Company Type</span>
                    <span className="font-semibold">{company.businessType || 'Verified'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6460]">Company Size</span>
                    <span className="font-semibold">{company.size || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6460]">Founded</span>
                    <span className="font-semibold">{company.yearOfEstablishment || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6460]">Headquarters</span>
                    <span className="font-semibold">{company.city || company.location || 'India'}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">
                    Available Job Vacancies ({filteredJobs.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5C6460]">
                    Active published openings at {company.name}.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="flex items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-1.5">
                    <Search className="h-3.5 w-3.5 text-[#5C6460]" />
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search jobs..."
                      className="text-xs focus:outline-none"
                    />
                  </div>
                  <input
                    value={locFilter}
                    onChange={(e) => setLocFilter(e.target.value)}
                    placeholder="Filter location"
                    className="rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs focus:outline-none"
                  />
                </div>
              </div>

              {feedback && (
                <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-2.5 text-xs font-medium text-[#056B3C]">
                  {feedback}
                </div>
              )}

              {filteredJobs.length === 0 ? (
                <div className="mt-6 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-10 text-center">
                  <Briefcase className="mx-auto h-9 w-9 text-[#5C6460]/50" />
                  <p className="mt-2 text-sm font-semibold">No active vacancies right now</p>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {filteredJobs.map((job) => (
                    <div
                      key={job._id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] p-5 transition hover:border-[#079B55]/50 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-lg font-bold text-[#151515]">{job.title}</h3>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              job.classification === 'hot'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-[#F7F8F6] text-[#5C6460]'
                            }`}
                          >
                            {job.classification === 'hot' ? 'Hot Job' : 'Normal Job'}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-[#5C6460]">
                          <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">{job.location}</span>
                          <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">{job.jobType}</span>
                          <span className="rounded-md bg-[#F7F8F6] px-2.5 py-1">{job.workMode}</span>
                          {job.salaryMin != null && job.salaryMax != null && (
                            <span className="rounded-md bg-[#E6F5ED] px-2.5 py-1 font-medium text-[#056B3C]">
                              {formatINR(job.salaryMin)} – {formatINR(job.salaryMax)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 flex justify-end border-t border-[#E2E6E3] pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setSelectedJob(job);
                          }}
                          className="rounded-lg bg-[#079B55] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
                        >
                          Apply Now
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {selectedJob && (
          <JobApplicationModal
            job={selectedJob}
            onClose={() => setSelectedJob(null)}
            onSubmitted={(_jobId, applicationCode) => {
              setSelectedJob(null);
              setFeedback(`Application submitted! Reference ID: ${applicationCode}`);
            }}
          />
        )}
      </main>
    </div>
  );
}
