import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Upload,
  CheckCircle2,
  ArrowRight,
  Bookmark,
  Briefcase,
  TrendingUp,
} from 'lucide-react';
import { JOB_CATEGORIES } from '@essprout/constants';
import type { JobSummary } from '@essprout/types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export default function LandingPage() {
  const [locations, setLocations] = useState<string[]>([]);
  const [latestJobs, setLatestJobs] = useState<JobSummary[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/jobs/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLocations(res.data);
      })
      .catch(() => {});

    fetch(`${API_URL}/jobs?limit=6`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLatestJobs(res.data);
      })
      .catch(() => setJobsError('Unable to load live jobs'))
      .finally(() => setJobsLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#151515]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-base font-bold text-white">
              E
            </span>
            <span className="text-xl font-bold tracking-tight text-[#151515]">ESSPROUT</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#5C6460] md:flex">
            <Link to="/" className="text-[#151515] hover:text-[#079B55]">Home</Link>
            <Link to="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link to="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link to="/jobs?classification=hot" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">Premium</Link>
            <Link to="/about" className="hover:text-[#079B55]">About Us</Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-medium text-[#151515] hover:text-[#079B55]">
              Login
            </Link>
            <Link
              to="/register"
              className="rounded-full bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Editorial Hero */}
      <section className="relative overflow-hidden pt-12 pb-20">
        {/* Soft Emerald Glow */}
        <div
          className="pointer-events-none absolute top-44 left-1/2 -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #079B55 0%, transparent 70%)' }}
        />

        <div className="mx-auto max-w-5xl px-6 text-center">
          <p className="text-xs font-semibold tracking-wide text-[#5C6460]">
            India-First Recruitment &amp; Career Ecosystem
          </p>
          <h1 className="mt-4 font-serif text-5xl font-bold leading-[1.1] tracking-tight text-[#151515] sm:text-6xl">
            Find Your <span className="text-[#079B55]">Dream Job.</span>
            <br />
            Build Your Future.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-[#5C6460]">
            A platform where you can discover verified opportunities, track applications, and grow your career without any hassle.
          </p>

          {/* Pill Search Bar */}
          <form
            action="/jobs"
            className="mx-auto mt-9 flex max-w-2xl flex-col items-center gap-2 rounded-full border border-[#E2E6E3] bg-white p-2 shadow-[0_10px_30px_rgba(21,21,21,0.06)] sm:flex-row"
          >
            <div className="flex flex-1 items-center gap-2.5 px-4 py-2">
              <Search className="h-4 w-4 text-[#5C6460]" />
              <input
                type="text"
                name="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Job title, skills, or keyword"
                className="w-full bg-transparent text-sm text-[#151515] placeholder-[#5C6460] focus:outline-none"
              />
            </div>

            <div className="hidden h-6 w-px bg-[#E2E6E3] sm:block" />

            <div className="flex items-center gap-2 px-4 py-2 sm:w-48">
              <MapPin className="h-4 w-4 text-[#5C6460]" />
              <select
                name="location"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full bg-transparent text-sm text-[#151515] focus:outline-none"
              >
                <option value="">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-[#079B55] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C] sm:w-auto"
            >
              Search Jobs
            </button>
          </form>
        </div>

        {/* Centered Dashboard Preview with Floating Cards */}
        <div className="relative mx-auto mt-16 max-w-5xl px-6">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-[0_20px_60px_rgba(21,21,21,0.08)]">
            {/* Browser Top Dots */}
            <div className="mb-5 flex items-center justify-between border-b border-[#E2E6E3] pb-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6E3]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6E3]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6E3]" />
              </div>
              <span className="text-xs text-[#5C6460]">essprout.com/jobs</span>
              <span className="text-xs font-medium text-[#079B55]">Live Portal</span>
            </div>

            <div className="grid gap-6 md:grid-cols-12">
              {/* Left Filter Column */}
              <div className="hidden space-y-3 border-r border-[#E2E6E3] pr-5 md:col-span-3 md:block">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6460]">Job Type</p>
                {['Full-Time', 'Remote', 'Hybrid', 'Internship'].map((t, i) => (
                  <div key={t} className="flex items-center justify-between text-xs text-[#151515]">
                    <span className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded border ${i === 0 ? 'border-[#079B55] bg-[#079B55]' : 'border-[#E2E6E3]'}`} />
                      {t}
                    </span>
                  </div>
                ))}
              </div>

              {/* Center Job List */}
              <div className="space-y-3 md:col-span-9">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#151515]">Showing Live Opportunities</p>
                  <span className="text-xs text-[#5C6460]">Newest First</span>
                </div>
                {jobsLoading ? (
                  <p className="py-6 text-center text-xs text-[#5C6460]">Loading live opportunities...</p>
                ) : jobsError ? (
                  <p className="py-6 text-center text-xs text-red-600">{jobsError}</p>
                ) : latestJobs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#5C6460]">
                    No published jobs available yet. Check back soon!
                  </p>
                ) : (
                  latestJobs.slice(0, 3).map((job) => (
                    <Link
                      key={job._id}
                      to="/jobs"
                      className="flex items-center justify-between rounded-xl border border-[#E2E6E3] bg-[#F7F8F6]/60 p-3.5 transition hover:border-[#079B55]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#151515]">{job.title}</p>
                        <p className="text-xs text-[#5C6460]">
                          {job.location} • {job.jobType}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
                        {job.classification === 'hot' ? 'Hot Job' : 'Apply'}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Floating Left Card: Profile */}
          <div className="mt-6 rounded-2xl border border-[#E2E6E3] bg-white p-4 shadow-[0_14px_34px_rgba(21,21,21,0.10)] lg:absolute lg:-bottom-6 lg:-left-6 lg:mt-0 lg:w-60">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#151515]">Profile</span>
              <span className="text-xs font-semibold text-[#079B55]">85%</span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#F7F8F6]">
              <div className="h-1.5 w-4/5 rounded-full bg-[#079B55]" />
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-[#5C6460]">
              <div className="flex items-center gap-1.5 text-[#151515]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#079B55]" /> Profile Created
              </div>
              <div className="flex items-center gap-1.5 text-[#151515]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#079B55]" /> 3-Month Free Trial
              </div>
            </div>
          </div>

          {/* Floating Right Card: Upload CV */}
          <div className="mt-4 rounded-2xl border border-[#E2E6E3] bg-white p-4 shadow-[0_14px_34px_rgba(21,21,21,0.10)] lg:absolute lg:top-8 lg:-right-6 lg:mt-0 lg:w-56">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F5ED] text-[#079B55]">
                <Upload className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#151515]">Upload Resume</p>
                <p className="text-[11px] text-[#5C6460]">Private S3 Storage</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Section 1: Opportunity */}
      <section className="py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
              Opportunity
            </span>
            <h2 className="mt-4 font-serif text-4xl font-bold leading-tight text-[#151515]">
              Find Your Next Opportunity
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5C6460]">
              Discover verified Direct Recruitment and Managed Recruitment openings tailored to your skills and preferred Indian cities.
            </p>
            <Link
              to="/jobs"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#151515] hover:text-[#079B55]"
            >
              Explore Jobs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="relative lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl bg-[#F7F8F6] p-8">
              <div className="flex h-64 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E6F5ED] to-[#F7F8F6]">
                <Briefcase className="h-16 w-16 text-[#079B55]/40" />
              </div>
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-5 shadow-[0_12px_30px_rgba(21,21,21,0.08)]">
                <div>
                  <p className="text-xs text-[#5C6460]">Candidate Placement</p>
                  <p className="text-sm font-semibold text-[#151515]">Direct &amp; Managed Hiring</p>
                </div>
                <div className="flex items-center gap-1.5 text-[#079B55]">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-lg font-bold">100% Free</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Section 2: Monthly Subscriptions */}
      <section className="bg-[#F7F8F6] py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <div className="rounded-3xl bg-white p-8 shadow-[0_14px_34px_rgba(21,21,21,0.06)]">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
                  3-Month Free Trial
                </span>
                <Bookmark className="h-4 w-4 text-[#5C6460]" />
              </div>
              <h3 className="mt-5 font-serif text-2xl font-bold text-[#151515]">
                Candidate Premium
              </h3>
              <p className="mt-2 text-sm text-[#5C6460]">
                Priority profile visibility, advanced job alerts, and career insights. Job applications always remain free.
              </p>
              <Link
                to="/subscriptions"
                className="mt-6 inline-block rounded-full bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
              >
                View Plans
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#056B3C]">
              Offer
            </span>
            <h2 className="mt-4 font-serif text-4xl font-bold leading-tight text-[#151515]">
              Monthly Subscriptions
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5C6460]">
              Start with a 3-month complimentary trial upon registration. Upgrade anytime to unlock priority visibility and career services.
            </p>
            <Link
              to="/register"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#151515] hover:text-[#079B55]"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Browse Categories */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
              Categories
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
              Browse Job Categories
            </h2>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {JOB_CATEGORIES.map((category) => (
              <Link
                key={category}
                to={`/jobs?category=${encodeURIComponent(category)}`}
                className="flex items-center gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-4 text-sm font-medium text-[#151515] transition hover:border-[#079B55] hover:bg-[#F7F8F6]"
              >
                <Briefcase className="h-4 w-4 text-[#079B55]" />
                {category}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E2E6E3] bg-white py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#079B55] text-sm font-bold text-white">
              E
            </span>
            <span className="font-bold text-[#151515]">ESSPROUT</span>
          </div>
          <p className="text-xs text-[#5C6460]">
            © {new Date().getFullYear()} ESSPROUT. Find Your Dream Job. Build Your Future.
          </p>
        </div>
      </footer>
    </div>
  );
}
