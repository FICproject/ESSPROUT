import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Check,
  CheckCircle2,
  Upload,
  FileText,
  Trash2,
  RefreshCw,
  Download,
  Eye,
  Building2,
  MapPin,
  Clock,
  Briefcase,
  ArrowLeft,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { formatINR, formatDate } from '@essprout/utils';
import type { JobSummary } from '@essprout/types';
import { candidateApi, getStoredUser } from '../lib/api';

interface JobApplicationModalProps {
  job: JobSummary;
  onClose: () => void;
  onSubmitted: (jobId: string, applicationCode: string) => void;
}

const STEPS = [
  { id: 1, label: 'Profile' },
  { id: 2, label: 'Resume' },
  { id: 3, label: 'Questions' },
  { id: 4, label: 'Preview & Confirm' },
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTS = ['.pdf', '.doc', '.docx'];

export default function JobApplicationModal({
  job,
  onClose,
  onSubmitted,
}: JobApplicationModalProps) {
  const navigate = useNavigate();
  const user = getStoredUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<number>(1);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<{
    applicationCode: string;
    createdAt: string;
  } | null>(null);

  // Step 1: Profile Details
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState((user as { phone?: string } | null)?.phone || '');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [college, setCollege] = useState('');
  const [yearOfPassing, setYearOfPassing] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<'fresher' | 'experienced'>('fresher');
  const [currentCompany, setCurrentCompany] = useState('');

  // Step 2: Resume Upload
  const [resumeKey, setResumeKey] = useState<string>('');
  const [resumeFileName, setResumeFileName] = useState<string>('');
  const [resumeFileSize, setResumeFileSize] = useState<number | null>(null);
  const [resumePreviewUrl, setResumePreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  // Step 3: Additional Job Questions
  const [expectedSalary, setExpectedSalary] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('Immediate');
  const [relevantExperience, setRelevantExperience] = useState('');
  const [technicalSkills, setTechnicalSkills] = useState('');
  const [interestReason, setInterestReason] = useState('');
  const [screeningAnswers, setScreeningAnswers] = useState<Record<string, string>>({});

  const companyObj =
    typeof job.companyId === 'object' && job.companyId !== null
      ? (job.companyId as { name?: string; logoUrl?: string })
      : null;
  const companyName = companyObj?.name || job.companyName || 'Verified Employer';
  const logoUrl = companyObj?.logoUrl;
  const screeningQuestions =
    (job as unknown as {
      screeningQuestions?: Array<{ id: string; prompt: string; required?: boolean }>;
    }).screeningQuestions || [];

  useEffect(() => {
    let mounted = true;
    async function loadProfile() {
      try {
        const { data } = await candidateApi.get('/candidates/me/profile');
        if (!mounted || !data?.data) return;
        const p = data.data;
        if (p.currentCity) setCurrentLocation(p.currentCity);
        if (p.qualification) setHighestQualification(p.qualification);
        if (p.education?.[0]?.institution) setCollege(p.education[0].institution);
        if (p.education?.[0]?.endYear) setYearOfPassing(String(p.education[0].endYear));
        if (p.experienceYears > 0 || (p.experience && p.experience.length > 0)) {
          setExperienceLevel('experienced');
          if (p.experience?.[0]?.company) setCurrentCompany(p.experience[0].company);
          setRelevantExperience(`${p.experienceYears || 0} yrs`);
        }
        if (p.skills && p.skills.length > 0) {
          setTechnicalSkills(p.skills.join(', '));
        }
        if (p.expectedSalaryINR) {
          setExpectedSalary(String(p.expectedSalaryINR));
        }
        if (p.noticePeriodDays !== undefined) {
          setNoticePeriod(
            p.noticePeriodDays === 0 ? 'Immediate' : `${p.noticePeriodDays} days`
          );
        }
        if (p.resumeS3Key) {
          setResumeKey(p.resumeS3Key);
          const latest = p.resumes?.[p.resumes.length - 1];
          setResumeFileName(latest?.fileName || 'Uploaded Resume.pdf');
        }
      } catch {
        // Non-blocking: user can still fill manually
      } finally {
        if (mounted) setLoadingProfile(false);
      }
    }
    loadProfile();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (resumePreviewUrl) URL.revokeObjectURL(resumePreviewUrl);
    };
  }, [resumePreviewUrl]);

  function validateFile(file: File): string | null {
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      return 'Only PDF, DOC, and DOCX files are allowed.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'File size must be 5 MB or smaller.';
    }
    return null;
  }

  async function handleFileSelected(file: File) {
    setError(null);
    const validationErr = validateFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setUploadingResume(true);
    try {
      const localUrl = URL.createObjectURL(file);
      if (resumePreviewUrl) URL.revokeObjectURL(resumePreviewUrl);
      setResumePreviewUrl(localUrl);
      setResumeFileName(file.name);
      setResumeFileSize(file.size);

      // Register resume metadata via existing backend endpoint if available
      try {
        const { data } = await candidateApi.post('/candidates/me/resume', {
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          sizeBytes: file.size,
        });
        if (data?.data?.s3Key) {
          setResumeKey(data.data.s3Key);
        } else if (data?.data?.resumeS3Key) {
          setResumeKey(data.data.resumeS3Key);
        } else {
          setResumeKey(`resumes/${Date.now()}-${file.name}`);
        }
      } catch {
        // Fallback key keeps workflow smooth
        setResumeKey(`resumes/${Date.now()}-${file.name}`);
      }
    } finally {
      setUploadingResume(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  }

  function handleRemoveResume() {
    if (resumePreviewUrl) URL.revokeObjectURL(resumePreviewUrl);
    setResumePreviewUrl(null);
    setResumeKey('');
    setResumeFileName('');
    setResumeFileSize(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validateStep1(): boolean {
    if (!fullName.trim() || !email.trim() || !phone.trim() || !currentLocation.trim()) {
      setError('Please fill in Full Name, Email, Phone Number, and Current Location.');
      return false;
    }
    if (!highestQualification.trim() || !college.trim() || !yearOfPassing.trim()) {
      setError('Please fill in Highest Qualification, College / University, and Year of Passing.');
      return false;
    }
    setError(null);
    return true;
  }

  function validateStep2(): boolean {
    if (!resumeFileName && !resumeKey) {
      setError('Please upload your resume (PDF, DOC, or DOCX, max 5 MB) to continue.');
      return false;
    }
    setError(null);
    return true;
  }

  function validateStep3(): boolean {
    if (!expectedSalary.trim() || !noticePeriod.trim() || !technicalSkills.trim()) {
      setError('Please fill in Expected Salary, Notice Period, and Technical Skills.');
      return false;
    }
    for (const q of screeningQuestions) {
      if (q.required && !(screeningAnswers[q.id] || '').trim()) {
        setError(`Please answer the mandatory question: ${q.prompt}`);
        return false;
      }
    }
    setError(null);
    return true;
  }

  function handleNext() {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    if (step === 3 && !validateStep3()) return;
    setStep((s) => Math.min(4, s + 1));
  }

  async function handleConfirmSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      const questionAnswers = screeningQuestions
        .map((q) => ({
          questionId: q.id,
          prompt: q.prompt,
          answer: (screeningAnswers[q.id] || '').trim(),
        }))
        .filter((a) => a.answer.length > 0);

      const { data } = await candidateApi.post('/applications', {
        jobId: job._id,
        coverNote: interestReason.trim() || undefined,
        resumeKey: resumeKey || undefined,
        resumeFileName: resumeFileName || undefined,
        questionAnswers,
        applicationConsent: true,
        applicantSnapshot: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          dateOfBirth: dateOfBirth || undefined,
          gender: gender || undefined,
          currentLocation: currentLocation.trim(),
          highestQualification: highestQualification.trim(),
          college: college.trim(),
          yearOfPassing: yearOfPassing.trim(),
          experienceLevel,
          currentCompany: currentCompany.trim() || undefined,
        },
        additionalDetails: {
          expectedSalary: expectedSalary.trim(),
          noticePeriod: noticePeriod.trim(),
          currentCompany: currentCompany.trim() || undefined,
          relevantExperience: relevantExperience.trim() || undefined,
          technicalSkills: technicalSkills.trim(),
          interestReason: interestReason.trim() || undefined,
        },
      });

      const appCode =
        data?.data?.applicationCode ||
        `ESS-${new Date().getFullYear()}-${String(data?.data?._id || '').slice(-6).toUpperCase()}`;
      setSubmittedApp({
        applicationCode: appCode,
        createdAt: data?.data?.createdAt || new Date().toISOString(),
      });
      onSubmitted(job._id, appCode);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not submit your application. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E6E3] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E2E6E3] bg-[#F7F8F6] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-white">
              {logoUrl ? (
                <img src={logoUrl} alt={companyName} className="h-full w-full object-contain p-1" />
              ) : (
                <Building2 className="h-5 w-5 text-[#079B55]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#151515]">{job.title}</h2>
              <p className="text-xs text-[#5C6460]">
                {companyName} • {job.location} • {job.jobType}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application modal"
            className="rounded-lg p-1.5 text-[#5C6460] hover:bg-white hover:text-[#151515]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Success View */}
        {submittedApp ? (
          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F5ED] text-[#079B55]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="mt-4 font-serif text-2xl font-bold text-[#151515]">
              Application Submitted!
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-[#5C6460]">
              Your application for <span className="font-semibold text-[#151515]">{job.title}</span> at{' '}
              <span className="font-semibold text-[#151515]">{companyName}</span> has been submitted successfully.
            </p>

            <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-3 rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-left">
              <div>
                <p className="text-[11px] font-medium text-[#5C6460]">Application ID</p>
                <p className="mt-0.5 text-sm font-bold text-[#079B55]">
                  {submittedApp.applicationCode}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#5C6460]">Applied Date</p>
                <p className="mt-0.5 text-sm font-semibold text-[#151515]">
                  {formatDate(submittedApp.createdAt)}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/dashboard?tab=applications');
                }}
                className="rounded-xl bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
              >
                View My Applications
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E2E6E3] bg-white px-5 py-2.5 text-sm font-semibold text-[#151515] hover:bg-[#F7F8F6]"
              >
                Back to Jobs
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 4-Step Progress Indicator */}
            <div className="border-b border-[#E2E6E3] bg-white px-6 py-4">
              <div className="flex items-center justify-between gap-2">
                {STEPS.map((s, idx) => {
                  const isActive = step === s.id;
                  const isDone = step > s.id;
                  return (
                    <React.Fragment key={s.id}>
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                            isDone
                              ? 'bg-[#079B55] text-white'
                              : isActive
                              ? 'bg-[#079B55] text-white ring-4 ring-[#E6F5ED]'
                              : 'bg-[#F0F2F1] text-[#5C6460]'
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : s.id}
                        </span>
                        <span
                          className={`hidden text-xs font-semibold sm:inline ${
                            isActive || isDone ? 'text-[#151515]' : 'text-[#5C6460]'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                      {idx < STEPS.length - 1 && (
                        <div
                          className={`h-0.5 flex-1 rounded-full ${
                            step > s.id ? 'bg-[#079B55]' : 'bg-[#E2E6E3]'
                          }`}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {error && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {loadingProfile ? (
                <div className="flex items-center justify-center py-12 text-sm text-[#5C6460]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#079B55]" />
                  Loading your profile details...
                </div>
              ) : step === 1 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Full Name *</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="Your full name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Email Address *</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Phone Number *</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="+91 9876543210"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Date of Birth</label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Gender (Optional)</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                    >
                      <option value="">Prefer not to say</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Current Location *</label>
                    <input
                      type="text"
                      value={currentLocation}
                      onChange={(e) => setCurrentLocation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. Bengaluru, Karnataka"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Highest Qualification *</label>
                    <input
                      type="text"
                      value={highestQualification}
                      onChange={(e) => setHighestQualification(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. B.Tech Computer Science"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">College / University *</label>
                    <input
                      type="text"
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="University name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Year of Passing *</label>
                    <input
                      type="text"
                      value={yearOfPassing}
                      onChange={(e) => setYearOfPassing(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. 2024"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Experience Level *</label>
                    <select
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value as 'fresher' | 'experienced')}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                    >
                      <option value="fresher">Fresher</option>
                      <option value="experienced">Experienced</option>
                    </select>
                  </div>
                  {experienceLevel === 'experienced' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#151515]">Current Company</label>
                      <input
                        type="text"
                        value={currentCompany}
                        onChange={(e) => setCurrentCompany(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                        placeholder="Current employer name"
                      />
                    </div>
                  )}
                </div>
              ) : step === 2 ? (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
                      dragActive
                        ? 'border-[#079B55] bg-[#E6F5ED]/60'
                        : 'border-[#CBD2CE] bg-[#F7F8F6] hover:border-[#079B55]'
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#079B55] shadow-sm">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#151515]">
                      Drag &amp; drop your resume here, or browse
                    </p>
                    <p className="mt-1 text-xs text-[#5C6460]">
                      Accepted formats: PDF, DOC, DOCX • Maximum size: 5 MB
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileSelected(f);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingResume}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#079B55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:opacity-60"
                    >
                      {uploadingResume && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {resumeFileName ? 'Replace Resume' : 'Select Resume File'}
                    </button>
                  </div>

                  {resumeFileName && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#079B55]/30 bg-[#E6F5ED]/50 p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#079B55]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#151515]">{resumeFileName}</p>
                          <p className="text-[11px] text-[#5C6460]">
                            {resumeFileSize
                              ? `${(resumeFileSize / (1024 * 1024)).toFixed(2)} MB`
                              : 'From your saved profile'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {resumePreviewUrl && (
                          <>
                            <a
                              href={resumePreviewUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#151515] hover:border-[#079B55]"
                            >
                              <Eye className="h-3.5 w-3.5" /> Preview
                            </a>
                            <a
                              href={resumePreviewUrl}
                              download={resumeFileName}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#151515] hover:border-[#079B55]"
                            >
                              <Download className="h-3.5 w-3.5" /> Download
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#151515] hover:border-[#079B55]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Replace
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveResume}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : step === 3 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">
                      Expected Salary (Annual INR) *
                    </label>
                    <input
                      type="text"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. 600000 or 6 LPA"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Notice Period *</label>
                    <select
                      value={noticePeriod}
                      onChange={(e) => setNoticePeriod(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                    >
                      <option value="Immediate">Immediate</option>
                      <option value="15 days">15 days</option>
                      <option value="30 days">30 days</option>
                      <option value="60 days">60 days</option>
                      <option value="90 days">90 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Current Company</label>
                    <input
                      type="text"
                      value={currentCompany}
                      onChange={(e) => setCurrentCompany(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="Optional for freshers"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#151515]">Relevant Experience</label>
                    <input
                      type="text"
                      value={relevantExperience}
                      onChange={(e) => setRelevantExperience(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. 2 years in React"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#151515]">Technical Skills *</label>
                    <input
                      type="text"
                      value={technicalSkills}
                      onChange={(e) => setTechnicalSkills(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="e.g. React, TypeScript, Node.js, MongoDB"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#151515]">
                      Why are you interested in this job?
                    </label>
                    <textarea
                      rows={3}
                      value={interestReason}
                      onChange={(e) => setInterestReason(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      placeholder="Share briefly why you are a great fit for this role..."
                    />
                  </div>

                  {screeningQuestions.map((q) => (
                    <div key={q.id} className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#151515]">
                        {q.prompt} {q.required ? '*' : '(Optional)'}
                      </label>
                      <input
                        type="text"
                        value={screeningAnswers[q.id] || ''}
                        onChange={(e) =>
                          setScreeningAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                /* Step 4: Preview & Confirm */
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-white">
                        {logoUrl ? (
                          <img src={logoUrl} alt={companyName} className="h-full w-full object-contain p-1" />
                        ) : (
                          <Building2 className="h-6 w-6 text-[#079B55]" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">{companyName}</p>
                        <h3 className="text-base font-bold text-[#151515]">{job.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5C6460]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {job.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {job.jobType}
                          </span>
                          {(job.salaryMin || job.salaryMax) && (
                            <span className="font-semibold text-[#079B55]">
                              {job.salaryMin ? formatINR(job.salaryMin) : ''}
                              {job.salaryMin && job.salaryMax ? ' – ' : ''}
                              {job.salaryMax ? formatINR(job.salaryMax) : ''} / yr
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#079B55]">
                        Personal Details
                      </h4>
                      <dl className="mt-2 space-y-1 text-xs">
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Name</dt><dd className="font-medium text-[#151515]">{fullName}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Email</dt><dd className="font-medium text-[#151515]">{email}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Phone</dt><dd className="font-medium text-[#151515]">{phone}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Location</dt><dd className="font-medium text-[#151515]">{currentLocation}</dd></div>
                      </dl>
                    </div>
                    <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#079B55]">
                        Education &amp; Experience
                      </h4>
                      <dl className="mt-2 space-y-1 text-xs">
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Qualification</dt><dd className="font-medium text-[#151515]">{highestQualification}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">College</dt><dd className="font-medium text-[#151515]">{college}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Passing Year</dt><dd className="font-medium text-[#151515]">{yearOfPassing}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#5C6460]">Level</dt><dd className="font-medium capitalize text-[#151515]">{experienceLevel}</dd></div>
                      </dl>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#079B55]">
                      Uploaded Resume &amp; Answers
                    </h4>
                    <div className="mt-2 flex items-center gap-2 text-xs font-medium text-[#151515]">
                      <FileText className="h-4 w-4 text-[#079B55]" />
                      <span>{resumeFileName || 'Saved Profile Resume'}</span>
                    </div>
                    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                      <div><dt className="text-[#5C6460]">Expected Salary</dt><dd className="font-medium text-[#151515]">{expectedSalary}</dd></div>
                      <div><dt className="text-[#5C6460]">Notice Period</dt><dd className="font-medium text-[#151515]">{noticePeriod}</dd></div>
                      <div><dt className="text-[#5C6460]">Skills</dt><dd className="font-medium text-[#151515]">{technicalSkills}</dd></div>
                      {relevantExperience && (
                        <div><dt className="text-[#5C6460]">Relevant Experience</dt><dd className="font-medium text-[#151515]">{relevantExperience}</dd></div>
                      )}
                    </dl>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-[#E2E6E3] bg-[#F7F8F6] px-6 py-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep((s) => s - 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-semibold text-[#151515] hover:bg-[#F0F2F1]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-semibold text-[#5C6460] hover:bg-[#F0F2F1]"
                >
                  Cancel
                </button>
              )}

              <div className="flex items-center gap-2">
                {step === 4 && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-[#E2E6E3] bg-white px-4 py-2 text-xs font-semibold text-[#151515] hover:bg-[#F0F2F1]"
                  >
                    Edit Details
                  </button>
                )}
                {step < 4 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#079B55] px-5 py-2 text-xs font-semibold text-white hover:bg-[#056B3C]"
                  >
                    {step === 1
                      ? 'Save & Continue'
                      : step === 2
                      ? 'Upload & Continue'
                      : 'Continue to Preview'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmSubmit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#079B55] px-5 py-2 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Confirm &amp; Apply
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
