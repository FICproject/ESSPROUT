import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Target, Eye, Briefcase, CheckCircle2 } from 'lucide-react';
import { getStoredUser } from '../lib/api';

const INDUSTRIES = [
  'IT',
  'Ecommerce',
  'Telecom',
  'FMCG',
  'Retail',
  'Pharma',
  'Infrastructure',
  'BFSI',
  'ITeS',
  'Relocation',
  'Logistics & Warehouse',
];

const LOCATIONS = ['Bangalore', 'Mumbai', 'Kolkata', 'Delhi'];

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
            {!user && <Link to="/" className="hover:text-[#079B55]">Home</Link>}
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
            About Essprout
          </span>
          <h1 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
            Excellent Skilled Set of Young Branch of Staffing Industry
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#5C6460]">
            Essprout is an Excellent Skilled Set of Young Branch of Staffing Industry, growing faster
            with the experience of veteran players and advanced information technology. Essprout has
            a presence in all four directions of the country, with active operations in{' '}
            <strong className="text-[#151515]">Bangalore, Mumbai, Kolkata &amp; Delhi</strong>.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
            We deliver end-to-end staffing and recruitment solutions for clients across every major
            industry, backed by verified employers and 100% free job applications for candidates.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55]">
                <Target className="h-5 w-5" />
              </span>
              <h2 className="font-serif text-2xl font-bold text-[#151515]">Our Mission</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
              Identifying customer needs &amp; giving satisfied services through advanced technology
              driven Services &amp; Solutions with a team of Excellence Skilled Resources.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55]">
                <Eye className="h-5 w-5" />
              </span>
              <h2 className="font-serif text-2xl font-bold text-[#151515]">Our Vision</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
              Understanding the customer&apos;s needs &amp; satisfying customers through advanced
              technology driven Services &amp; Solutions with a team of Excellence Skilled Resources.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-7">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#079B55]" />
              <h2 className="font-serif text-xl font-bold text-[#151515]">Pan-India Presence</h2>
            </div>
            <p className="mt-2 text-xs text-[#5C6460]">
              Operating across all four directions of India:
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {LOCATIONS.map((city) => (
                <span
                  key={city}
                  className="rounded-full border border-[#079B55]/30 bg-[#E6F5ED] px-3.5 py-1 text-xs font-semibold text-[#056B3C]"
                >
                  {city}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-7">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-[#079B55]" />
              <h2 className="font-serif text-xl font-bold text-[#151515]">Industries We Serve</h2>
            </div>
            <p className="mt-2 text-xs text-[#5C6460]">
              End-to-End recruitment solutions across diverse sectors:
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {INDUSTRIES.map((ind) => (
                <span
                  key={ind}
                  className="rounded-lg bg-[#F7F8F6] px-3 py-1 text-xs font-medium text-[#151515]"
                >
                  {ind}
                </span>
              ))}
            </div>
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
