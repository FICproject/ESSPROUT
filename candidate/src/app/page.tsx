'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, MapPin, Briefcase, Sparkles, CheckCircle2, ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { JOB_CATEGORIES } from '@essprout/constants';
import type { JobSummary } from '@essprout/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function LandingPage() {
  const [locations, setLocations] = useState<string[]>([]);
  const [hotJobs, setHotJobs] = useState<JobSummary[]>([]);
  const [latestJobs, setLatestJobs] = useState<JobSummary[]>([]);
  const [query, setQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/jobs/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLocations(res.data);
      })
      .catch(() => {});

    fetch(`${API_URL}/jobs?classification=hot&limit=4`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setHotJobs(res.data);
      })
      .catch(() => {});

    fetch(`${API_URL}/jobs?limit=6`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLatestJobs(res.data);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#151515]">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[#E2E6E3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain"
            />
            <span className="text-xl font-bold tracking-tight text-[#151515]">ESSPROUT</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#5C6460] md:flex">
            <Link href="/" className="text-[#151515] hover:text-[#079B55]">Home</Link>
            <Link href="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link href="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link href="/jobs?classification=hot" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link href="/subscriptions" className="hover:text-[#079B55]">Premium</Link>
            <Link href="/about" className="hover:text-[#079B55]">About Us</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-[#151515] hover:bg-[#F7F8F6]"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#079B55] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#056B3C]"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Asymmetric Two-Panel Hero */}
      <section className="relative overflow-hidden bg-white py-16 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#E6F5ED] px-3.5 py-1.5 text-xs font-semibold text-[#056B3C]">
              <Sparkles className="h-3.5 w-3.5" />
              India-First Recruitment & Career Ecosystem
            </div>
            <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-[#151515] sm:text-5xl lg:text-6xl">
              Find Your Dream Job. <br />
              <span className="text-[#079B55]">Build Your Future.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C6460] sm:text-lg">
              Connect with verified Indian employers, explore Hot Jobs, and accelerate your career with
              3 months of complimentary Candidate Premium access.
            </p>

            {/* Search Bar */}
            <form
              action="/jobs"
              className="mt-8 flex flex-col gap-3 rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-3 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5">
                <Search className="h-4 w-4 text-[#5C6460]" />
                <input
                  type="text"
                  name="q"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Job title, skills, or company..."
                  className="w-full bg-transparent text-sm text-[#151515] placeholder-[#5C6460] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 sm:w-52">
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
                className="rounded-xl bg-[#079B55] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
              >
                Search Jobs
              </button>
            </form>
          </div>

          {/* Right Panel: Floating Dashboard Preview */}
          <div className="relative lg:col-span-5">
            <div className="rounded-3xl border border-[#E2E6E3] bg-[#F7F8F6] p-6 shadow-lg">
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
                    Application Status
                  </span>
                  <span className="rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-xs font-medium text-[#056B3C]">
                    Live Tracking
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-[#E2E6E3] p-3">
                    <div>
                      <p className="text-sm font-semibold text-[#151515]">Senior Full-Stack Engineer</p>
                      <p className="text-xs text-[#5C6460]">Bengaluru • Direct Recruitment</p>
                    </div>
                    <span className="rounded-md bg-[#E6F5ED] px-2 py-1 text-xs font-medium text-[#056B3C]">
                      Shortlisted
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#E2E6E3] p-3">
                    <div>
                      <p className="text-sm font-semibold text-[#151515]">Product Designer</p>
                      <p className="text-xs text-[#5C6460]">Mumbai • Managed Recruitment</p>
                    </div>
                    <span className="rounded-md bg-[#F7F8F6] px-2 py-1 text-xs font-medium text-[#151515]">
                      Interview Scheduled
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#056B3C] p-4 text-white">
                <ShieldCheck className="h-8 w-8 shrink-0 text-[#E6F5ED]" />
                <div>
                  <p className="text-sm font-semibold">3-Month Free Trial Included</p>
                  <p className="text-xs text-[#E6F5ED]/90">
                    Candidate registration & job applications are always free.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Hot Jobs */}
      <section className="bg-[#F7F8F6] py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-serif text-3xl font-bold text-[#151515]">Featured Hot Jobs</h2>
              <p className="mt-2 text-sm text-[#5C6460]">
                Priority openings from verified employers across India.
              </p>
            </div>
            <Link href="/jobs?classification=hot" className="inline-flex items-center gap-1 text-sm font-semibold text-[#079B55] hover:text-[#056B3C]">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {hotJobs.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-[#E2E6E3] bg-white p-10 text-center text-sm text-[#5C6460]">
              No Hot Jobs published yet. Connect the backend API to display live openings.
            </div>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {hotJobs.map((job) => (
                <Link
                  key={job._id}
                  href={`/jobs/${job._id}`}
                  className="rounded-2xl border border-[#E2E6E3] bg-white p-5 transition hover:border-[#079B55] hover:shadow-md"
                >
                  <span className="inline-block rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-xs font-semibold text-[#056B3C]">
                    Hot Job
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-[#151515]">{job.title}</h3>
                  <p className="mt-1 text-xs text-[#5C6460]">{job.location} • {job.jobType}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Browse Categories */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-serif text-3xl font-bold text-[#151515]">Browse Job Categories</h2>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {JOB_CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/jobs?category=${encodeURIComponent(category)}`}
                className="flex items-center gap-3 rounded-xl border border-[#E2E6E3] bg-white p-4 text-sm font-medium text-[#151515] transition hover:border-[#079B55] hover:bg-[#F7F8F6]"
              >
                <Briefcase className="h-4 w-4 text-[#079B55]" />
                {category}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Jobs */}
      <section className="bg-[#F7F8F6] py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-serif text-3xl font-bold text-[#151515]">Latest Jobs</h2>
          {latestJobs.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-[#E2E6E3] bg-white p-10 text-center text-sm text-[#5C6460]">
              Published jobs from the database will appear here.
            </div>
          ) : (
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {latestJobs.map((job) => (
                <div key={job._id} className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#079B55]">{job.category}</span>
                    <span className="text-xs text-[#5C6460]">{job.jobType}</span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[#151515]">{job.title}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#5C6460]">
                    <Building2 className="h-3.5 w-3.5" /> {job.location}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E2E6E3] bg-white py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-7 w-7 shrink-0 rounded-md bg-white object-contain"
            />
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
