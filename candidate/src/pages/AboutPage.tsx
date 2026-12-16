import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Users, Briefcase, CheckCircle2 } from 'lucide-react';
import { getStoredUser } from '../lib/api';

export default function AboutPage() {
  const user = getStoredUser();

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
            <Link to="/" className="hover:text-[#079B55]">Home</Link>
            <Link to="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link to="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">Premium</Link>
            <Link to="/about" className="font-semibold text-[#079B55]">About Us</Link>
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

      <main className="mx-auto max-w-5xl px-6 py-12 space-y-8">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-8">
          <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
            About ESSPROUT
          </span>
          <h1 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
            India-First Recruitment &amp; Career Ecosystem
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
            ESSPROUT connects job seekers with verified employers across India. Candidate registration,
            job search, and job applications are always 100% free, with transparent hiring workflows
            and optional career-acceleration services.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
            <ShieldCheck className="h-7 w-7 text-[#079B55]" />
            <h2 className="mt-4 text-lg font-semibold">Verified Employers</h2>
            <p className="mt-1.5 text-sm text-[#5C6460]">
              Every company and branch vacancy is reviewed before going live to protect candidates.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
            <Briefcase className="h-7 w-7 text-[#079B55]" />
            <h2 className="mt-4 text-lg font-semibold">100% Free Applications</h2>
            <p className="mt-1.5 text-sm text-[#5C6460]">
              Searching and applying for jobs never requires any payment or subscription.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
            <Users className="h-7 w-7 text-[#079B55]" />
            <h2 className="mt-4 text-lg font-semibold">End-to-End Tracking</h2>
            <p className="mt-1.5 text-sm text-[#5C6460]">
              Track your applications, interview schedules, and offers in real time from your dashboard.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#079B55]/30 bg-[#E6F5ED] p-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#079B55]" />
            <p className="text-sm font-medium text-[#056B3C]">
              Ready to explore verified openings across India?
            </p>
          </div>
          <Link
            to="/jobs"
            className="rounded-xl bg-[#079B55] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
          >
            Explore Verified Jobs
          </Link>
        </div>
      </main>
    </div>
  );
}
