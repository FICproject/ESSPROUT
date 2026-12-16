import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Search, Briefcase } from 'lucide-react';
import { candidateApi, getStoredUser } from '../lib/api';

interface CompanyItem {
  id: string;
  name: string;
  location: string;
  openRoles: number;
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [q, setQ] = useState('');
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
          const existing = map.get(id);
          if (existing) {
            existing.openRoles += 1;
          } else {
            map.set(id, { id, name, location, openRoles: 1 });
          }
        }
        setCompanies(Array.from(map.values()));
      })
      .catch(() => setCompanies([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.location.toLowerCase().includes(term)
    );
  }, [companies, q]);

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
            <Link to="/companies" className="font-semibold text-[#079B55]">Companies</Link>
            <Link to="/hot-jobs" className="hover:text-[#079B55]">Hot Jobs</Link>
            <Link to="/subscriptions" className="hover:text-[#079B55]">Premium</Link>
            <Link to="/#about" className="hover:text-[#079B55]">About Us</Link>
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

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <h1 className="font-serif text-3xl font-bold">Top Hiring Companies</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Explore verified employers actively hiring across India on Essprout.
          </p>
          <div className="mt-5 flex max-w-md items-center gap-2 rounded-lg border border-[#E2E6E3] px-3 py-2">
            <Search className="h-4 w-4 text-[#5C6460]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search company name or city..."
              className="w-full text-sm focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-3">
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
            <div className="grid gap-4 md:grid-cols-3">
              {filtered.map((c) => (
                <div key={c.id} className="flex flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55]">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="font-semibold text-[#151515]">{c.name}</h2>
                        <p className="flex items-center gap-1 text-xs text-[#5C6460]">
                          <MapPin className="h-3.5 w-3.5" /> {c.location}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#E2E6E3] pt-4">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-[#056B3C]">
                      <Briefcase className="h-3.5 w-3.5" /> {c.openRoles} Open {c.openRoles === 1 ? 'Role' : 'Roles'}
                    </span>
                    <Link
                      to={`/jobs?q=${encodeURIComponent(c.name)}`}
                      className="rounded-lg bg-[#079B55] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
                    >
                      View Jobs
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
