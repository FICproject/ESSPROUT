import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  Upload,
  CheckCircle2,
  ArrowRight,
  Bookmark,
  Briefcase,
  TrendingUp,
  Code2,
  Landmark,
  Stethoscope,
  GraduationCap,
  Factory,
  Wallet,
  Megaphone,
  Users,
  Wrench,
  LayoutGrid,
  Menu,
  X,
} from 'lucide-react';
import { JOB_CATEGORIES } from '@essprout/constants';
import type { JobSummary } from '@essprout/types';
import { RoleSelectionModal } from '../components/RoleSelectionModal';
import { HotJobsModal } from '../components/HotJobsModal';
import RotatingHeadline from '../components/RotatingHeadline';
import ProfileDropdown from '../components/ProfileDropdown';
import { candidateApi, getSession, getStoredUser } from '../lib/api';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const HERO_IMAGES = [
  '/images/hero-main.jpg',
];

export default function LandingPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [showRoleModal, setShowRoleModal] = useState<boolean>(() => {
    const existingRole = localStorage.getItem('essprout_entry_role');
    const session = getSession();
    return !existingRole && !session?.accessToken;
  });
  const [showHotJobsModal, setShowHotJobsModal] = useState(false);
  const [hotJobsLoading, setHotJobsLoading] = useState(true);
  const [hotJobsError, setHotJobsError] = useState<string | null>(null);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [siteContent, setSiteContent] = useState<Record<string, any>>({});

  useEffect(() => {
    candidateApi
      .get('/jobs/category-counts')
      .then((res) => setCategoryCounts(res.data?.data ?? {}))
      .catch(() => {});
    candidateApi
      .get('/site-content')
      .then((res) => setSiteContent(res.data?.data ?? {}))
      .catch(() => {});
  }, []);
  const [premiumActive, setPremiumActive] = useState(false);

  const scrollToPremium = () => {
    setPremiumActive(true);
    document.getElementById('premium-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (window.location.hash === '#premium-section') {
      setTimeout(() => {
        document.getElementById('premium-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
    const target = document.getElementById('premium-section');
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setPremiumActive(entry.isIntersecting);
      },
      { threshold: 0.2 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const [locations, setLocations] = useState<string[]>([]);
  const [hotJobs, setHotJobs] = useState<JobSummary[]>([]);
  const [latestJobs, setLatestJobs] = useState<JobSummary[]>([]);
  const [query, setQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/jobs/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLocations(res.data);
      })
      .catch(() => { });

    setHotJobsLoading(true);
    setHotJobsError(null);
    fetch(`${API_URL}/jobs?classification=hot&limit=3`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setHotJobs(res.data);
        } else {
          setHotJobsError('Unable to load hot jobs right now.');
        }
      })
      .catch(() => {
        setHotJobsError('Unable to load hot jobs right now.');
      })
      .finally(() => setHotJobsLoading(false));

    fetch(`${API_URL}/jobs?limit=6`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setLatestJobs(res.data);
      })
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (showRoleModal || showHotJobsModal) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
    document.body.style.overflow = '';
  }, [showRoleModal, showHotJobsModal]);

  useEffect(() => {
    if (showRoleModal) return;
    const role = localStorage.getItem('essprout_entry_role');
    const alreadyShown = sessionStorage.getItem('essprout_hot_jobs_popup_seen');
    if (role === 'employer' || alreadyShown) return;

    const timer = setTimeout(() => {
      sessionStorage.setItem('essprout_hot_jobs_popup_seen', '1');
      setShowHotJobsModal(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [showRoleModal]);

  const handleSelectJobSeeker = () => {
    localStorage.setItem('essprout_entry_role', 'job_seeker');
    setShowRoleModal(false);
    navigate('/plans/candidate');
  };

  const handleSelectEmployer = () => {
    localStorage.setItem('essprout_entry_role', 'employer');
    setShowRoleModal(false);
    navigate('/plans/employer');
  };

  const handleCancelHotJobs = () => {
    setShowHotJobsModal(false);
  };

  const handleViewAllHotJobs = () => {
    setShowHotJobsModal(false);
    navigate('/hot-jobs');
  };

  return (
    <div className="min-h-screen bg-white text-[#151515]">
      {showRoleModal && (
        <RoleSelectionModal
          onSelectJobSeeker={handleSelectJobSeeker}
          onSelectEmployer={handleSelectEmployer}
        />
      )}
      {showHotJobsModal && (
        <HotJobsModal
          jobs={hotJobs}
          loading={hotJobsLoading}
          error={hotJobsError}
          onCancel={handleCancelHotJobs}
          onViewAll={handleViewAllHotJobs}
        />
      )}
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 sm:py-5">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain"
            />
            <span className="text-lg font-bold tracking-tight text-[#151515] sm:text-xl">ESSPROUT</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#5C6460] md:flex">
            {!user && <Link to="/" className="font-semibold text-[#079B55]">Home</Link>}
            <Link to="/jobs" className="hover:text-[#079B55]">Find Jobs</Link>
            <Link to="/companies" className="hover:text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">
              Premium
            </Link>
            <Link to="/about" className="hover:text-[#079B55]">About Us</Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-4">
            {user ? (
              <ProfileDropdown />
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-[#151515] hover:text-[#079B55]">
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#079B55] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#056B3C] sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  Register
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E6E3] text-[#151515] md:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="border-t border-[#E2E6E3] bg-white px-4 py-3 text-sm font-medium text-[#5C6460] md:hidden">
            <div className="flex flex-col gap-2">
              {!user && (
                <Link to="/" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 font-semibold text-[#079B55]">
                  Home
                </Link>
              )}
              <Link to="/jobs" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F7F8F6]">
                Find Jobs
              </Link>
              <Link to="/companies" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F7F8F6]">
                Companies
              </Link>
              <Link to="/hot-jobs" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F7F8F6]">
                Hot Jobs
              </Link>
              <Link to="/subscriptions" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F7F8F6]">
                Premium
              </Link>
              <Link to="/about" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F7F8F6]">
                About Us
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Centered Editorial Hero */}
      <section className="relative flex min-h-[calc(100svh-64px)] flex-col justify-center overflow-hidden py-10 sm:py-16">
        {/* Rotating Hero Background Images */}
        <div className="pointer-events-none absolute inset-0 z-0">
          {HERO_IMAGES.map((src, idx) => (
            <img
              key={src}
              src={src}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${idx === heroIndex ? 'opacity-100' : 'opacity-0'
                }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-white/25 to-white/10" />
        </div>

        {/* Soft Emerald Glow */}
        <div
          className="pointer-events-none absolute top-44 left-1/2 z-0 h-[420px] w-full max-w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #079B55 0%, transparent 70%)' }}
        />

        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 text-center sm:px-6">
          <p className="text-xs font-semibold tracking-wide text-[#5C6460]">
            {siteContent.heroBadge || 'India-First Recruitment & Career Ecosystem'}
          </p>
          <RotatingHeadline headlines={siteContent.heroHeadlines} />
          <p className="mx-auto mt-4 max-w-xl text-sm text-[#5C6460] sm:mt-5 sm:text-base">
            {siteContent.heroSubtitle ||
              'A platform where you can discover verified opportunities, track applications, and grow your career without any hassle.'}
          </p>

          {/* Pill Search Bar */}
          <form
            action="/jobs"
            className="mx-auto mt-7 flex w-full max-w-2xl flex-col items-stretch gap-1 rounded-2xl border border-[#E2E6E3] bg-white p-2.5 shadow-[0_10px_30px_rgba(21,21,21,0.06)] sm:mt-9 sm:flex-row sm:items-center sm:gap-2 sm:rounded-full sm:p-2"
          >
            <div className="flex w-full flex-1 items-center gap-2.5 border-b border-[#E2E6E3] px-3 py-2.5 sm:border-b-0 sm:px-4 sm:py-2">
              <Search className="h-4 w-4 shrink-0 text-[#5C6460]" />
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

            <div className="flex w-full items-center gap-2 px-3 py-2.5 sm:w-48 sm:px-4 sm:py-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#5C6460]" />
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
              className="mt-1 w-full rounded-xl bg-[#079B55] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C] sm:mt-0 sm:w-auto sm:rounded-full"
            >
              Search Jobs
            </button>
          </form>
        </div>
      </section>

      {/* 4. Top Hiring Companies */}
      <section className="border-y border-[#E2E6E3] bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#056B3C]">
              {siteContent.topCompaniesBadge || 'Trusted Employers'}
            </span>
            <h2 className="mt-3 font-serif text-3xl font-bold text-[#151515]">
              {siteContent.topCompaniesTitle || 'Top Hiring Companies'}
            </h2>
          </div>
        </div>
        <style>{`
            @keyframes marquee {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
            .animate-marquee {
              display: flex;
              width: max-content;
              animation: marquee 24s linear infinite;
            }
            .animate-marquee:hover {
              animation-play-state: paused;
            }
          `}</style>
        <div className="mt-10 w-full overflow-hidden">
          <div className="animate-marquee gap-4">
            {(() => {
              const baseCompanies =
                Array.isArray(siteContent.topCompanies) && siteContent.topCompanies.length > 0
                  ? siteContent.topCompanies
                  : [
                      { name: 'Google', logo: 'https://www.google.com/s2/favicons?domain=google.com&sz=64' },
                      { name: 'Microsoft', logo: 'https://www.google.com/s2/favicons?domain=microsoft.com&sz=64' },
                      { name: 'Amazon', logo: 'https://www.google.com/s2/favicons?domain=amazon.com&sz=64' },
                      { name: 'TCS', logo: 'https://www.google.com/s2/favicons?domain=tcs.com&sz=64' },
                      { name: 'Infosys', logo: 'https://cdn.simpleicons.org/infosys' },
                      { name: 'Accenture', logo: 'https://www.google.com/s2/favicons?domain=accenture.com&sz=64' },
                      { name: 'Wipro', logo: 'https://www.google.com/s2/favicons?domain=wipro.com&sz=64' },
                    ];
              return [...baseCompanies, ...baseCompanies];
            })().map((company: { name: string; logo: string }, idx: number) => (
              <div
                key={`${company.name}-${idx}`}
                className="flex w-44 shrink-0 flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] px-4 py-5 text-sm font-semibold text-[#151515] transition hover:border-[#079B55] hover:bg-white"
              >
                <img
                  src={company.logo}
                  alt={company.name}
                  className="h-9 w-14 shrink-0 object-contain"
                />
                <span>{company.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured & Hot Jobs */}
      <section className="bg-gray-100 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="relative text-center">
            <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#056B3C]">
              {siteContent.featuredJobsBadge || 'Hot & Featured'}
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
              {siteContent.featuredJobsTitle || 'Featured & Hot Jobs'}
            </h2>
            <Link
              to="/jobs"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#079B55] hover:underline md:absolute md:right-0 md:bottom-1 md:mt-0"
            >
              View All Jobs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {hotJobs.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-10 text-center">
              <p className="text-sm font-medium text-[#151515]">No featured or hot jobs published right now.</p>
              <Link
                to="/jobs"
                className="mt-3 inline-block rounded-lg bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
              >
                Explore All Jobs
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {hotJobs.slice(0, 4).map((job: any) => {
                const companyName =
                  typeof job.companyId === 'object' && job.companyId?.name
                    ? job.companyId.name
                    : job.companyName || 'Verified Employer';
                const salaryLabel =
                  job.salaryMin && job.salaryMax
                    ? `₹${Math.round(job.salaryMin / 100000)}–${Math.round(job.salaryMax / 100000)} LPA`
                    : 'Competitive';

                const postedDate = job.publishedAt || job.createdAt
                  ? new Date(job.publishedAt || job.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Recent';
                const cardTags = [
                  job.jobType || 'Full-Time',
                  job.workMode || 'On-site',
                  ...(Array.isArray(job.skills) ? job.skills.slice(0, 2) : []),
                  'Hot Job',
                ];

                return (
                  <div
                    key={job._id}
                    className="flex flex-col justify-between rounded-3xl border border-[#E2E6E3] bg-white p-6 shadow-sm transition hover:border-[#079B55] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-full border border-[#E2E6E3] bg-[#F7F8F6] px-3.5 py-1.5 text-xs font-medium text-[#151515]">
                          {postedDate}
                        </span>
                        <Link
                          to="/jobs?classification=hot"
                          aria-label="Save job"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E6E3] bg-white text-[#151515] transition hover:border-[#079B55] hover:text-[#079B55]"
                        >
                          <Bookmark className="h-4 w-4" />
                        </Link>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-medium text-[#5C6460]">
                            {companyName}
                          </span>
                          <h3 className="mt-1 text-lg font-bold leading-snug text-[#151515]">
                            {job.title}
                          </h3>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E6E3] bg-[#E6F5ED] text-sm font-bold text-[#079B55]">
                          {companyName.charAt(0).toUpperCase()}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {cardTags.map((tag, i) => (
                          <span
                            key={`${tag}-${i}`}
                            className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                              tag === 'Hot Job'
                                ? 'border-[#079B55]/30 bg-[#E6F5ED] text-[#056B3C]'
                                : 'border-[#E2E6E3] bg-white text-[#151515]'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-[#E2E6E3] pt-4">
                      <div>
                        <p className="text-sm font-bold text-[#151515]">{salaryLabel}</p>
                        <p className="text-xs text-[#5C6460]">{job.location || 'India'}</p>
                      </div>
                      <Link
                        to="/jobs?classification=hot"
                        className="rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
                      >
                        Apply now
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Feature Section 1: Opportunity */}
      <section className="py-20">
        <div className="mx-auto grid max-w-6xl items-stretch gap-12 px-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between py-2 lg:col-span-5">
            <div>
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
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
              >
                Explore Jobs <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 border-t border-[#E2E6E3] pt-6">
              <div>
                <p className="font-serif text-xl font-bold text-[#151515]">100%</p>
                <p className="text-xs text-[#5C6460]">Verified Employers</p>
              </div>
              <div>
                <p className="font-serif text-xl font-bold text-[#079B55]">Free</p>
                <p className="text-xs text-[#5C6460]">Candidate Applications</p>
              </div>
            </div>
          </div>

          <div className="relative lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl bg-[#F7F8F6]">
              <div className="h-72 w-full overflow-hidden bg-[#151515]">
                <video
                  src="/videos/opportunity.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between rounded-2xl bg-white p-5 shadow-[0_12px_30px_rgba(21,21,21,0.08)]">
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
        </div>
      </section>

      {/* 5. Dynamic Premium Plans & Subscriptions */}
      <section className="bg-[#F7F8F6] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 text-center">
            <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#056B3C]">
              {siteContent?.plansBadge || 'PLANS & PRICING'}
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
              {siteContent?.plansTitle || 'Premium Plans & Subscriptions'}
            </h2>
          </div>
          <div className="grid items-stretch gap-8 md:grid-cols-2">
            {(Array.isArray(siteContent?.plansCards) ? siteContent.plansCards : []).map(
              (
                card: {
                  badge?: string;
                  title?: string;
                  description?: string;
                  buttonText?: string;
                  buttonLink?: string;
                },
                idx: number
              ) => (
                <div
                  key={idx}
                  className="flex h-full flex-col justify-between rounded-3xl border border-[#079B55] bg-[#E6F5ED]/90 p-8 shadow-[0_14px_34px_rgba(21,21,21,0.06)] backdrop-blur-sm"
                >
                  <div>
                    {card.badge && (
                      <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#056B3C]">
                        {card.badge}
                      </span>
                    )}
                    <h3 className="mt-5 font-serif text-3xl font-bold leading-tight text-[#151515]">
                      {card.title || ''}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#5C6460]">
                      {card.description || ''}
                    </p>
                  </div>
                  <Link
                    to={card.buttonLink || '/subscriptions'}
                    className="mt-6 inline-flex self-start items-center gap-2 rounded-full bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
                  >
                    {card.buttonText || 'Get Started'} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
              Simple Process
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">How It Works</h2>
          </div>
          <div className="mt-12 overflow-hidden">
            <style>{`@keyframes howItWorksRtl { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }`}</style>
            <div
              className="flex w-max gap-6 hover:[animation-play-state:paused]"
              style={{ animation: 'howItWorksRtl 18s linear infinite' }}
            >
              {[
                { step: '01', title: 'Create Your Profile', desc: 'Sign up free and upload your resume in minutes.' },
                { step: '02', title: 'Discover Verified Jobs', desc: 'Filter by city, salary, and work mode across top employers.' },
                { step: '03', title: 'Apply & Get Hired', desc: 'Track your application and interview status in real time.' },
                { step: '01', title: 'Create Your Profile', desc: 'Sign up free and upload your resume in minutes.' },
                { step: '02', title: 'Discover Verified Jobs', desc: 'Filter by city, salary, and work mode across top employers.' },
                { step: '03', title: 'Apply & Get Hired', desc: 'Track your application and interview status in real time.' },
              ].map((item, idx) => (
                <div key={`${item.step}-${idx}`} className="w-80 shrink-0 rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-7">
                  <span className="font-serif text-2xl font-bold text-[#079B55]">{item.step}</span>
                  <h3 className="mt-3 text-lg font-semibold text-[#151515]">{item.title}</h3>
                  <p className="mt-2 text-sm text-[#5C6460]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Browse Job Categories */}
      <section className="bg-[#F7F8F6] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
              Categories
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
              Browse Job Categories
            </h2>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {JOB_CATEGORIES.map((category) => {
              const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
                'IT & Software': Code2,
                Banking: Landmark,
                Healthcare: Stethoscope,
                Education: GraduationCap,
                Manufacturing: Factory,
                Finance: Wallet,
                Marketing: Megaphone,
                'Human Resources': Users,
                Engineering: Wrench,
                Other: LayoutGrid,
              };
              const CategoryIcon = iconMap[category] ?? Briefcase;

              return (
                <Link
                  key={category}
                  to={`/jobs?category=${encodeURIComponent(category)}`}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6 transition hover:border-[#079B55] hover:shadow-[0_12px_30px_rgba(21,21,21,0.06)]"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#056B3C] transition group-hover:bg-[#079B55] group-hover:text-white">
                    <CategoryIcon className="h-6 w-6" />
                  </span>
                  <div className="mt-6">
                    <h3 className="text-base font-semibold leading-snug text-[#151515]">{category}</h3>
                    <p className="mt-1 text-xs text-[#5C6460]">
                      {categoryCounts[category] ?? 0} open {(categoryCounts[category] ?? 0) === 1 ? 'job' : 'jobs'}
                    </p>
                    <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#5C6460] group-hover:text-[#079B55]">
                      Explore jobs <ArrowRight className="h-3.5 w-3.5" />
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Why Choose ESSPROUT? */}
      <section className="bg-[#F7F8F6] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
              Platform Benefits
            </span>
            <h2 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
              Why Choose ESSPROUT?
            </h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { title: '100% Free Applications', desc: 'Applying to verified jobs is always free for candidates.' },
              { title: 'Verified Employers', desc: 'Every company and job posting is reviewed before going live.' },
              { title: 'Direct & Managed Hiring', desc: 'Connect directly with HRs or get guided placement support.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#E2E6E3] bg-white p-7">
                <CheckCircle2 className="h-6 w-6 text-[#079B55]" />
                <h3 className="mt-4 text-lg font-semibold text-[#151515]">{item.title}</h3>
                <p className="mt-2 text-sm text-[#5C6460]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Footer */}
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
          <div className="text-center text-xs text-[#5C6460] sm:text-right">
            <p>© {new Date().getFullYear()} ESSPROUT.</p>
            <p className="mt-0.5">Developed by Forge India Connect Pvt. Ltd.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
