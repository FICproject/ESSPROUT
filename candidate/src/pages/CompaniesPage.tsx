import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Search, Briefcase, CheckCircle2, ArrowRight } from 'lucide-react';
import { candidateApi, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';

interface CompanyItem {
  id: string;
  name: string;
  location: string;
  companyType?: string;
  industry?: string;
  size?: string;
  yearOfEstablishment?: string;
  logoUrl?: string;
  coverImageUrl?: string;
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
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const user = getStoredUser();

  const toggleFilter = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string
  ) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  useEffect(() => {
    candidateApi
      .get('/companies/public')
      .then((res) => {
        const list = res.data?.data ?? [];
        setCompanies(
          list.map((c: any) => ({
            id: c.id || String(c._id),
            name: c.name || 'Verified Employer',
            location: c.city || c.location || 'India',
            companyType: c.businessType || c.industry || 'Other',
            industry: c.industry || c.businessType || undefined,
            size: c.size || undefined,
            yearOfEstablishment: c.yearOfEstablishment ? String(c.yearOfEstablishment) : undefined,
            logoUrl: c.logoUrl || undefined,
            coverImageUrl: c.coverImageUrl || undefined,
            openRoles: Number(c.openRolesCount ?? 0),
          }))
        );
      })
      .catch(() => setCompanies([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return companies.filter((c) => {
      const nameLower = c.name.toLowerCase();
      const locationLower = c.location.toLowerCase();
      const typeLower = (c.companyType || '').toLowerCase();
      const industryLower = (c.industry || '').toLowerCase();

      const matchesText =
        !term ||
        nameLower.includes(term) ||
        locationLower.includes(term) ||
        industryLower.includes(term);

      const matchesType =
        selectedTypes.length === 0 ||
        selectedTypes.some((type) => typeLower === type.toLowerCase());

      const matchesLocation =
        selectedLocations.length === 0 ||
        selectedLocations.some((loc) => {
          const target = loc.toLowerCase();
          if (target === 'delhi / ncr') {
            return (
              locationLower.includes('delhi') ||
              locationLower.includes('ncr') ||
              locationLower.includes('noida') ||
              locationLower.includes('gurugram') ||
              locationLower.includes('gurgaon')
            );
          }
          if (target === 'bengaluru') {
            return locationLower.includes('bengaluru') || locationLower.includes('bangalore');
          }
          return locationLower.includes(target);
        });

      const matchesIndustry =
        selectedIndustries.length === 0 ||
        selectedIndustries.some((ind) => industryLower.includes(ind.toLowerCase()));

      return matchesText && matchesType && matchesLocation && matchesIndustry;
    });
  }, [companies, q, selectedTypes, selectedLocations, selectedIndustries]);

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
                  setSelectedTypes([]);
                  setSelectedLocations([]);
                  setSelectedIndustries([]);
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
                        checked={selectedTypes.includes(type)}
                        onChange={() => toggleFilter(setSelectedTypes, type)}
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
                        checked={selectedLocations.includes(loc)}
                        onChange={() => toggleFilter(setSelectedLocations, loc)}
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
                        checked={selectedIndustries.includes(ind)}
                        onChange={() => toggleFilter(setSelectedIndustries, ind)}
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
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-60 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-4" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
                <Building2 className="mx-auto h-10 w-10 text-[#5C6460]/50" />
                <h2 className="mt-3 text-base font-semibold">No verified companies found</h2>
                <p className="mt-1 text-xs text-[#5C6460]">Check back soon as new employers publish openings.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((c) => {
                const metaParts = [c.industry, c.size, c.yearOfEstablishment].filter(Boolean);
                return (
                  <div
                    key={c.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E6E3] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    {/* Top Banner */}
                    <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-[#DCEAF5] via-[#E8F1F5] to-[#D8EFE2]">
                      {c.coverImageUrl ? (
                        <img
                          src={c.coverImageUrl}
                          alt={`${c.name} cover`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <>
                          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/40 blur-xl" />
                          <div className="absolute -bottom-6 -left-6 h-20 w-20 rounded-full bg-[#079B55]/15 blur-xl" />
                        </>
                      )}
                      {c.openRoles > 0 && (
                        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#E6F5ED]/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#056B3C] shadow-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#079B55]" />
                          Actively Hiring
                        </span>
                      )}
                    </div>

                    {/* Body */}
                    <div className="flex flex-1 flex-col px-4 pb-4">
                      {/* Overlapping Logo Left + Info */}
                      <div className="-mt-8 flex items-end gap-3">
                        <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white shadow-sm">
                          {c.logoUrl ? (
                            <img
                              src={c.logoUrl}
                              alt={c.name}
                              className="h-full w-full object-contain p-1"
                            />
                          ) : (
                            <Building2 className="h-6 w-6 text-[#079B55]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pb-0.5">
                          <div className="flex items-center gap-1">
                            <h2 className="truncate text-sm font-bold text-[#151515]">{c.name}</h2>
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 fill-[#079B55] text-white" />
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 space-y-1 text-xs text-[#5C6460]">
                        <p className="flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#5C6460]" />
                          <span className="truncate">{c.location}</span>
                        </p>
                        {metaParts.length > 0 && (
                          <p className="flex items-center gap-1.5 truncate">
                            <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#5C6460]" />
                            <span className="truncate">{metaParts.join(' | ')}</span>
                          </p>
                        )}
                      </div>

                      {/* Footer */}
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E6E3] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#079B55]">
                          <Briefcase className="h-3.5 w-3.5" />
                          {c.openRoles} Open {c.openRoles === 1 ? 'Job' : 'Jobs'}
                        </span>
                        <Link
                          to={`/companies/${c.id}`}
                          className="inline-flex items-center gap-1 rounded-full bg-[#079B55] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
                        >
                          View Company
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      </main>
    </div>
  );
}
