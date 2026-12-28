import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Briefcase,
  Clock,
  GraduationCap,
  IndianRupee,
  Flame,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { formatINR } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';
import ProfileDropdown from '../components/ProfileDropdown';
import JobApplicationModal from '../components/JobApplicationModal';

interface JobDetailData extends JobSummary {
  department?: string;
  qualification?: string;
  preferredQualification?: string;
  preferredSkills?: string[];
  responsibilities?: string[];
  benefits?: string[];
  vacancies?: number;
  salaryPeriod?: string;
  salaryType?: string;
  incentives?: string;
  showSalaryToCandidates?: boolean;
  dailyActivities?: string;
  softSkills?: string[];
  toolsAndTech?: string[];
  languages?: string[];
  applicationDeadline?: string;
  expectedJoiningDate?: string;
  locationDetails?: {
    state?: string;
    city?: string;
    area?: string;
    workAddress?: string;
    pincode?: string;
  };
}

export default function JobDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = getStoredUser();

  const [job, setJob] = useState<JobDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError('');
    candidateApi
      .get(`/jobs/${id}`)
      .then((res) => setJob(res.data?.data ?? null))
      .catch((err) => {
        setError(err?.response?.data?.message || 'Job not found or no longer available.');
        setJob(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const companyName =
    job && typeof job.companyId === 'object' && job.companyId?.name
      ? job.companyId.name
      : job?.companyName || 'Verified Employer';
  const logoUrl =
    job && typeof job.companyId === 'object' && job.companyId !== null
      ? (job.companyId as { logoUrl?: string }).logoUrl
      : undefined;
  const companyId =
    job && typeof job.companyId === 'object' && job.companyId !== null
      ? (job.companyId as { _id?: string })._id
      : undefined;

  const formattedLocation = job
    ? [
        job.locationDetails?.area,
        job.locationDetails?.city || job.location,
        job.locationDetails?.state,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const postedDate = job?.createdAt
    ? new Date(job.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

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
            {!user && (
              <Link to="/" className="hover:text-[#079B55]">
                Home
              </Link>
            )}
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
            <Link to="/about" className="hover:text-[#079B55]">
              About Us
            </Link>
          </nav>
          <div className="flex items-center gap-4 text-sm">
            {user ? (
              <ProfileDropdown />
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

      <main className="mx-auto max-w-5xl px-6 py-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#5C6460] hover:text-[#079B55]"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        {feedback && (
          <div className="mb-5 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm font-medium text-[#056B3C]">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6" />
            <div className="h-64 animate-pulse rounded-2xl border border-[#E2E6E3] bg-white p-6" />
          </div>
        ) : error || !job ? (
          <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-[#5C6460]/50" />
            <h1 className="mt-3 text-lg font-semibold">{error || 'Job not found'}</h1>
            <Link
              to="/hot-jobs"
              className="mt-4 inline-block rounded-xl bg-[#079B55] px-5 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
            >
              Back to Hot Jobs
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Card */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E2E6E3] bg-white">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={companyName}
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <Building2 className="h-7 w-7 text-[#079B55]" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {companyId ? (
                        <Link
                          to={`/companies/${companyId}`}
                          className="text-sm font-medium text-[#5C6460] hover:text-[#079B55]"
                        >
                          {companyName}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-[#5C6460]">{companyName}</span>
                      )}
                      {job.classification === 'hot' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          <Flame className="h-3 w-3" /> Hot Job
                        </span>
                      )}
                    </div>
                    <h1 className="mt-1 font-serif text-2xl font-bold text-[#151515] sm:text-3xl">
                      {job.title}
                    </h1>
                    {(job.category || job.department) && (
                      <p className="mt-1 text-xs font-medium text-[#5C6460]">
                        {[job.category, job.department].filter(Boolean).join(' • ')}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setShowApplyModal(true);
                  }}
                  className="shrink-0 rounded-xl bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
                >
                  Apply Now
                </button>
              </div>

              <div className="mt-6 grid gap-3 border-t border-[#E2E6E3] pt-5 text-xs text-[#151515] sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#079B55]" />
                  <div>
                    <p className="text-[11px] text-[#5C6460]">Location</p>
                    <p className="font-semibold">{formattedLocation || job.location}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5">
                  <Briefcase className="h-4 w-4 shrink-0 text-[#079B55]" />
                  <div>
                    <p className="text-[11px] text-[#5C6460]">Work Mode / Type</p>
                    <p className="font-semibold">
                      {[job.workMode, job.jobType].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5">
                  <IndianRupee className="h-4 w-4 shrink-0 text-[#079B55]" />
                  <div>
                    <p className="text-[11px] text-[#5C6460]">Salary Range</p>
                    <p className="font-semibold">
                      {job.showSalaryToCandidates === false
                        ? 'Not Disclosed'
                        : job.salaryMin != null && job.salaryMax != null
                          ? `${formatINR(job.salaryMin)} – ${formatINR(job.salaryMax)}`
                          : 'Not Disclosed'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#079B55]" />
                  <div>
                    <p className="text-[11px] text-[#5C6460]">Experience</p>
                    <p className="font-semibold">
                      {job.experienceMin ?? 0}–{job.experienceMax ?? 0} yrs
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#5C6460]">
                {job.qualification && (
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-[#079B55]" />
                    <span>
                      Qualification: <strong className="text-[#151515]">{job.qualification}</strong>
                    </span>
                  </span>
                )}
                {job.vacancies && (
                  <span>
                    Openings: <strong className="text-[#151515]">{job.vacancies}</strong>
                  </span>
                )}
                {postedDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#079B55]" />
                    <span>
                      Posted: <strong className="text-[#151515]">{postedDate}</strong>
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Description & Details */}
            <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 sm:p-8 space-y-6">
              {job.description && (
                <section>
                  <h2 className="font-serif text-lg font-bold text-[#151515]">Job Description</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5C6460]">
                    {job.description}
                  </p>
                </section>
              )}

              {job.skills && job.skills.length > 0 && (
                <section className="border-t border-[#E2E6E3] pt-5">
                  <h2 className="font-serif text-lg font-bold text-[#151515]">Required Skills</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {job.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {job.preferredSkills && job.preferredSkills.length > 0 && (
                <section className="border-t border-[#E2E6E3] pt-5">
                  <h2 className="font-serif text-lg font-bold text-[#151515]">Preferred Skills</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {job.preferredSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-[#E2E6E3] bg-[#F7F8F6] px-3 py-1 text-xs font-medium text-[#5C6460]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {job.responsibilities && job.responsibilities.length > 0 && (
                <section className="border-t border-[#E2E6E3] pt-5">
                  <h2 className="font-serif text-lg font-bold text-[#151515]">Responsibilities</h2>
                  <ul className="mt-3 space-y-2 text-sm text-[#5C6460]">
                    {job.responsibilities.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#079B55]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E6E3] pt-6">
                <p className="text-xs text-[#5C6460]">
                  Applications on ESSPROUT are always 100% free.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setShowApplyModal(true);
                  }}
                  className="rounded-xl bg-[#079B55] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#056B3C]"
                >
                  Apply Now
                </button>
              </div>
            </div>
          </div>
        )}

        {showApplyModal && job && (
          <JobApplicationModal
            job={job}
            onClose={() => setShowApplyModal(false)}
            onSubmitted={(_jobId, applicationCode) => {
              setShowApplyModal(false);
              setFeedback(`Application submitted! Reference ID: ${applicationCode}`);
            }}
          />
        )}
      </main>
    </div>
  );
}
