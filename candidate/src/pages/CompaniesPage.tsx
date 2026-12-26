import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Search, Briefcase } from 'lucide-react';
import { candidateApi, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';

interface CompanyItem {
  id: string;
  name: string;
  location: string;
  companyType?: string;
  openRoles: number;
}

const COMPANY_TYPES = [
  'MNC',
  'Startup',
  'Product-Based',
  'Service-Based',
  'Private Limited',
  'Government / PSU',
  'Other',
];

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [q, setQ] = useState('');
  const [companyTypeFilter, setCompanyTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const user = getStoredUser();

  useEffect(() => {
    candidateApi
      .get('/jobs', { params: { limit: 50 } })
      .then((res) => {
        const jobs = res.data?.data ?? [];
        const map = new Map<string, CompanyItem>();
        for (const job of jobs) {
          const comp = typeof job.companyId === 'object' ? job.companyId : null;
          const id = comp?._id || job.companyName || job._id;
          const name = comp?.name || job.companyName || 'Verified Employer';
          const location = comp?.location || job.location || 'India';
          const companyType = comp?.companyType || comp?.industry || 'Other';
          const existing = map.get(id);
          if (existing) {
            existing.openRoles += 1;
          } else {
            map.set(id, { id, name, location, companyType, openRoles: 1 });
          }
        }
        setCompanies(Array.from(map.values()));
      })
      .catch(() => setCompanies([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return companies.filter((c) => {
      const matchesText =
        !term ||
        c.name.toLowerCase().includes(term) ||
        c.location.toLowerCase().includes(term);
      const matchesType =
        !companyTypeFilter ||
        (c.companyType || '').toLowerCase() === companyTypeFilter.toLowerCase();
      return matchesText && matchesType;
    });
  }, [companies, q, companyTypeFilter]);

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

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6">
          <h1 className="font-serif text-3xl font-bold">Top Hiring Companies</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Explore verified employers actively hiring across India on Essprout.
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="w-full shrink-0 rounded-2xl border border-[#E2E6E3] bg-white p-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:w-72 lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between border-b border-[#E2E6E3] pb-3">
              <h2 className="text-base font-bold text-[#151515]">All Filters</h2>
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setCompanyTypeFilter('');
                }}
                className="text-xs font-semibold text-[#079B55] hover:underline"
              >
                Clear All
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#151515]">Company Name</label>
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-2">
                  <Search className="h-4 w-4 shrink-0 text-[#5C6460]" />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search company or city..."
                    className="w-full text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Company Type</label>
                <div className="mt-2.5 space-y-2 text-xs text-[#151515]">
                  {COMPANY_TYPES.map((type) => (
                    <label key={type} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={companyTypeFilter === type}
                        onChange={(e) => setCompanyTypeFilter(e.target.checked ? type : '')}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#079B55]"
                      />
                      <span>{type}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Location</label>
                <div className="mt-2.5 space-y-2 text-xs text-[#151515]">
                  {['Bengaluru', 'Delhi / NCR', 'Mumbai', 'Hyderabad', 'Chennai'].map((loc) => (
                    <label key={loc} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={q.toLowerCase() === loc.toLowerCase()}
                        onChange={(e) => setQ(e.target.checked ? loc : '')}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#079B55]"
                      />
                      <span>{loc}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Industry</label>
                <div className="mt-2.5 space-y-2 text-xs text-[#151515]">
                  {['IT Services & Consulting', 'Software Product', 'Healthcare', 'Banking & Finance', 'Education'].map((ind) => (
                    <label key={ind} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={q.toLowerCase() === ind.toLowerCase()}
                        onChange={(e) => setQ(e.target.checked ? ind : '')}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#079B55]"
                      />
                      <span>{ind}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Experience</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['Entry Level', 'Experienced'].map((exp) => (
                    <span
                      key={exp}
                      className="rounded-full border border-[#E2E6E3] px-3 py-1 text-[11px] font-medium text-[#5C6460]"
                    >
                      {exp}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Nature of Business</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['B2B', 'B2C', 'SaaS', 'D2C'].map((n) => (
                    <span
                      key={n}
                      className="rounded-full border border-[#E2E6E3] px-3 py-1 text-[11px] font-medium text-[#5C6460]"
                    >
                      {n}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E2E6E3] pt-4">
                <label className="block text-xs font-bold text-[#151515]">Job Posting Date</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['< 7 Days', '< 15 Days'].map((d) => (
                    <span
                      key={d}
                      className="rounded-full border border-[#E2E6E3] px-3 py-1 text-[11px] font-medium text-[#5C6460]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
                <Building2 className="mx-auto h-10 w-10 text-[#5C6460]/50" />
                <h2 className="mt-3 text-base font-semibold">No verified companies found</h2>
                <p className="mt-1 text-xs text-[#5C6460]">Check back soon as new employers publish openings.</p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
              {filtered.map((c) => (
                <div
                  key={c.id}
                  className="overflow-hidden rounded-3xl border border-[#E2E6E3] bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* Top Banner */}
                  <div className="relative h-24 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#DCEAF5] via-[#E8F1F5] to-[#D8EFE2]">
                    <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/40 blur-xl" />
                    <div className="absolute -bottom-6 -left-6 h-20 w-20 rounded-full bg-white/35 blur-xl" />
                  </div>

                  {/* Overlapping Circular Avatar */}
                  <div className="-mt-10 flex justify-center">
                    <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#E6F5ED] to-[#F4FAF6] shadow-sm">
                      <Building2 className="h-8 w-8 text-[#079B55]" />
                    </div>
                  </div>

                  {/* Centered Name & Location */}
                  <div className="mt-3 px-3 text-center">
                    <h2 className="text-lg font-bold text-[#151515]">{c.name}</h2>
                    <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs text-[#5C6460]">
                      <MapPin className="h-3.5 w-3.5 text-[#079B55]" /> {c.location}
                    </p>
                  </div>

                  {/* Soft Gray Stats Box */}
                  <div className="mx-1 mt-4 grid grid-cols-2 divide-x divide-[#E2E6E3] rounded-2xl bg-[#F6F7F6] py-3 text-center">
                    <div>
                      <p className="text-base font-bold text-[#151515]">{c.openRoles}</p>
                      <p className="text-[11px] text-[#5C6460]">
                        Open {c.openRoles === 1 ? 'Role' : 'Roles'}
                      </p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-[#079B55]">Verified</p>
                      <p className="text-[11px] text-[#5C6460]">Employer</p>
                    </div>
                  </div>

                  {/* Bottom Action */}
                  <div className="mt-4 flex justify-center pb-2">
                    <Link
                      to={`/companies/${c.id}`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#079B55] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
                    >
                      <Briefcase className="h-3.5 w-3.5" /> View Company
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      </main>
    </div>
  );
}
