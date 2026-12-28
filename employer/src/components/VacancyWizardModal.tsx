import React, { useEffect, useState } from 'react';
import { formatINR } from '@essprout/utils';
import { JOB_CATEGORIES } from '@essprout/constants';
import { employerApi } from '../lib/api';

const STEPS = [
  'Basic Details',
  'Job Location',
  'Salary & Benefits',
  'Requirements',
  'Responsibilities',
  'Application',
  'Interview',
  'Listing & Review',
];

const BENEFITS_LIST = [
  'Health Insurance',
  'Provident Fund',
  'Paid Leave',
  'Food Allowance',
  'Travel Allowance',
  'Performance Bonus',
  'Accommodation',
];

interface VacancyWizardModalProps {
  branches: any[];
  canApprove: boolean;
  initialJob?: any;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}

function Field({ label, children, span2 }: { label: string; children: React.ReactNode; span2?: boolean }) {
  return (
    <div className={span2 ? 'sm:col-span-2' : ''}>
      <label className="mb-1 block text-xs font-semibold text-[#151515]">{label}</label>
      {children}
    </div>
  );
}

export function VacancyWizardModal({
  branches,
  canApprove,
  initialJob,
  onClose,
  onSaved,
  onError,
}: VacancyWizardModalProps) {
  const [step, setStep] = useState(0);
  const [packages, setPackages] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const defaultBranch = branches[0];
  const [form, setForm] = useState({
    title: initialJob?.title || '',
    category: initialJob?.category || 'Engineering',
    department: initialJob?.department || 'Technology',
    description: initialJob?.description || '',
    vacancies: initialJob?.vacancies ?? 1,
    jobType: initialJob?.jobType || 'Full-Time',
    workMode: initialJob?.workMode || 'On-site',
    branchId: initialJob?.branchId?._id || initialJob?.branchId || defaultBranch?._id || '',
    location: initialJob?.location || defaultBranch?.location || 'Bengaluru',
    state: initialJob?.locationDetails?.state || defaultBranch?.state || 'Karnataka',
    city: initialJob?.locationDetails?.city || initialJob?.location || defaultBranch?.location || 'Bengaluru',
    area: initialJob?.locationDetails?.area || '',
    workAddress: initialJob?.locationDetails?.workAddress || defaultBranch?.address || '',
    pincode: initialJob?.locationDetails?.pincode || defaultBranch?.pinCode || '',
    salaryMin: initialJob?.salaryMin ?? 600000,
    salaryMax: initialJob?.salaryMax ?? 1200000,
    salaryPeriod: initialJob?.salaryPeriod || 'Annual',
    salaryType: initialJob?.salaryType || 'Fixed',
    incentives: initialJob?.incentives || '',
    benefits: (initialJob?.benefits ?? []) as string[],
    showSalaryToCandidates: initialJob?.showSalaryToCandidates ?? true,
    experienceMin: initialJob?.experienceMin ?? 1,
    experienceMax: initialJob?.experienceMax ?? 5,
    qualification: initialJob?.qualification || 'Graduate',
    preferredQualification: initialJob?.preferredQualification || '',
    skillsText: (initialJob?.skills ?? []).join(', '),
    preferredSkillsText: (initialJob?.preferredSkills ?? []).join(', '),
    ageCriteria: initialJob?.ageCriteria || '',
    languagesText: (initialJob?.languages ?? ['English']).join(', '),
    certificationsText: (initialJob?.certifications ?? []).join(', '),
    responsibilitiesText: (initialJob?.responsibilities ?? []).join(', '),
    dailyActivities: initialJob?.dailyActivities || '',
    softSkillsText: (initialJob?.softSkills ?? []).join(', '),
    toolsAndTechText: (initialJob?.toolsAndTech ?? []).join(', '),
    additionalRequirements: initialJob?.additionalRequirements || '',
    applicationDeadline: initialJob?.applicationDeadline ? String(initialJob.applicationDeadline).slice(0, 10) : '',
    expectedJoiningDate: initialJob?.expectedJoiningDate ? String(initialJob.expectedJoiningDate).slice(0, 10) : '',
    resumeRequired: initialJob?.resumeRequired ?? true,
    additionalDocuments: initialJob?.additionalDocuments || '',
    applicationInstructions: initialJob?.applicationInstructions || '',
    interviewMode: initialJob?.interviewMode || 'Online',
    interviewRoundsCount: initialJob?.interviewRoundsCount ?? 2,
    interviewLocation: initialJob?.interviewLocation || '',
    interviewInstructions: initialJob?.interviewInstructions || '',
    preferredInterviewProcess: initialJob?.preferredInterviewProcess || '',
    classification: (initialJob?.classification || 'normal') as 'normal' | 'hot',
    hotJobPackageId: initialJob?.hotJobPackageId?._id || initialJob?.hotJobPackageId || '',
    status: initialJob?.status || (canApprove ? 'published' : 'pending_approval'),
  });

  useEffect(() => {
    employerApi
      .get('/jobs/hot-packages')
      .then((res) => setPackages(res.data?.data ?? []))
      .catch(() => setPackages([]));
  }, []);

  const toggleBenefit = (b: string) => {
    setForm((prev) => ({
      ...prev,
      benefits: prev.benefits.includes(b)
        ? prev.benefits.filter((x) => x !== b)
        : [...prev.benefits, b],
    }));
  };

  const splitCsv = (v: string) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const submitVacancy = async (overrideStatus?: string) => {
    setSubmitting(true);
    setModalError('');
    onError('');
    try {
      const targetStatus =
        overrideStatus ??
        (canApprove
          ? form.classification === 'hot'
            ? 'pending_approval'
            : 'published'
          : form.status);
      const payload = {
        title: form.title,
        category: form.category,
        department: form.department,
        description: form.description,
        vacancies: Number(form.vacancies) || 1,
        jobType: form.jobType,
        workMode: form.workMode,
        branchId: form.branchId || undefined,
        location: form.city || form.location,
        locationDetails: {
          state: form.state,
          city: form.city,
          area: form.area,
          workAddress: form.workAddress,
          pincode: form.pincode,
        },
        salaryMin: Number(form.salaryMin) || 0,
        salaryMax: Number(form.salaryMax) || 0,
        salaryPeriod: form.salaryPeriod,
        salaryType: form.salaryType,
        incentives: form.incentives || undefined,
        benefits: form.benefits,
        showSalaryToCandidates: form.showSalaryToCandidates,
        experienceMin: Number(form.experienceMin) || 0,
        experienceMax: Number(form.experienceMax) || 0,
        qualification: form.qualification,
        preferredQualification: form.preferredQualification || undefined,
        skills: splitCsv(form.skillsText),
        preferredSkills: splitCsv(form.preferredSkillsText),
        ageCriteria: form.ageCriteria || undefined,
        languages: splitCsv(form.languagesText),
        certifications: splitCsv(form.certificationsText),
        responsibilities: splitCsv(form.responsibilitiesText),
        dailyActivities: form.dailyActivities || undefined,
        softSkills: splitCsv(form.softSkillsText),
        toolsAndTech: splitCsv(form.toolsAndTechText),
        additionalRequirements: form.additionalRequirements || undefined,
        applicationDeadline: form.applicationDeadline || undefined,
        expectedJoiningDate: form.expectedJoiningDate || undefined,
        resumeRequired: form.resumeRequired,
        additionalDocuments: form.additionalDocuments || undefined,
        applicationInstructions: form.applicationInstructions || undefined,
        interviewMode: form.interviewMode,
        interviewRoundsCount: Number(form.interviewRoundsCount) || 2,
        interviewLocation: form.interviewLocation || undefined,
        interviewInstructions: form.interviewInstructions || undefined,
        preferredInterviewProcess: form.preferredInterviewProcess || undefined,
        classification: form.classification,
        hotJobPackageId: form.classification === 'hot' ? form.hotJobPackageId || undefined : undefined,
        status: targetStatus,
      };
      if (initialJob?._id) {
        await employerApi.put(`/jobs/${initialJob._id}`, payload);
        onSaved('Vacancy updated.');
      } else {
        await employerApi.post('/jobs', payload);
        onSaved(
          targetStatus === 'draft'
            ? 'Vacancy saved as draft.'
            : targetStatus === 'published'
              ? 'Vacancy published directly.'
              : 'Vacancy submitted for approval.'
        );
      }
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save vacancy.';
      setModalError(msg);
      onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E2E6E3] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E6E3] px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#151515]">
              Add Branch Vacancy — Step {step + 1} of {STEPS.length}: {STEPS[step]}
            </h2>
            <div className="mt-2 flex gap-1">
              {STEPS.map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(idx)}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    idx <= step ? 'bg-[#2C4364]' : 'bg-[#E2E6E3]'
                  }`}
                  title={s}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job Title *"><input required placeholder="e.g. Senior React Developer" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Job Category *">
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm focus:border-[#2C4364] focus:outline-none"
                >
                  <option value="">Select category...</option>
                  {JOB_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Department"><input placeholder="e.g. Technology" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Number of Openings *"><input type="number" min={1} value={form.vacancies} onChange={(e) => setForm({ ...form, vacancies: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Employment Type *">
                <select value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </Field>
              <Field label="Work Mode *">
                <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                  <option value="On-site">On-site</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Remote">Remote</option>
                </select>
              </Field>
              {branches.length > 0 && (
                <Field label="Assigned Branch *" span2>
                  <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                    {branches.length > 1 && <option value="">Select Branch...</option>}
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Job Description (min 20 characters) *" span2>
                <textarea required rows={3} placeholder="Describe role, responsibilities..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Country"><input value="India" readOnly className="w-full rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] px-3 py-2 text-sm text-[#5C6460]" /></Field>
              <Field label="State"><input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="City *"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Area / Locality"><input placeholder="e.g. Koramangala" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Work Address"><input value={form.workAddress} onChange={(e) => setForm({ ...form, workAddress: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="PIN Code"><input maxLength={6} placeholder="560001" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Minimum Salary (INR)"><input type="number" value={form.salaryMin} onChange={(e) => setForm({ ...form, salaryMin: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
                <Field label="Maximum Salary (INR)"><input type="number" value={form.salaryMax} onChange={(e) => setForm({ ...form, salaryMax: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
                <Field label="Salary Period">
                  <select value={form.salaryPeriod} onChange={(e) => setForm({ ...form, salaryPeriod: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                    <option value="Annual">Annual</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Hourly">Hourly</option>
                  </select>
                </Field>
                <Field label="Salary Type">
                  <select value={form.salaryType} onChange={(e) => setForm({ ...form, salaryType: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                    <option value="Fixed">Fixed</option>
                    <option value="Negotiable">Negotiable</option>
                  </select>
                </Field>
                <Field label="Incentives / Bonus (optional)" span2><input placeholder="e.g. Performance bonus" value={form.incentives} onChange={(e) => setForm({ ...form, incentives: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#151515]">Additional Benefits</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BENEFITS_LIST.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBenefit(b)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        form.benefits.includes(b)
                          ? 'border-[#2C4364] bg-[#EAEFF5] font-semibold text-[#1F3048]'
                          : 'border-[#E2E6E3] text-[#5C6460]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#5C6460]">
                <input type="checkbox" checked={form.showSalaryToCandidates} onChange={(e) => setForm({ ...form, showSalaryToCandidates: e.target.checked })} />
                Display salary range publicly to candidates
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Minimum Experience (years) *"><input type="number" min={0} value={form.experienceMin} onChange={(e) => setForm({ ...form, experienceMin: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Maximum Experience (years)"><input type="number" min={0} value={form.experienceMax} onChange={(e) => setForm({ ...form, experienceMax: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Minimum Qualification *">
                <select value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                  {['10th', '12th', 'Diploma', 'ITI', 'Undergraduate', 'Graduate', 'Postgraduate', 'Doctorate', 'Other'].map((q) => (
                    <option key={q} value={q}>{q}</option>
                  ))}
                </select>
              </Field>
              <Field label="Preferred Qualification"><input placeholder="e.g. B.Tech / MCA" value={form.preferredQualification} onChange={(e) => setForm({ ...form, preferredQualification: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Required Skills (comma separated) *" span2><input required placeholder="React, TypeScript, Node.js" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Preferred Skills (comma separated)"><input placeholder="Docker, AWS" value={form.preferredSkillsText} onChange={(e) => setForm({ ...form, preferredSkillsText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Languages"><input placeholder="English, Hindi" value={form.languagesText} onChange={(e) => setForm({ ...form, languagesText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Age Criteria (optional)"><input placeholder="e.g. 21-35 years" value={form.ageCriteria} onChange={(e) => setForm({ ...form, ageCriteria: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Certifications (optional)"><input placeholder="e.g. AWS Certified" value={form.certificationsText} onChange={(e) => setForm({ ...form, certificationsText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-3">
              <Field label="Key Responsibilities (comma separated)"><textarea rows={2} value={form.responsibilitiesText} onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Daily Job Activities"><textarea rows={2} value={form.dailyActivities} onChange={(e) => setForm({ ...form, dailyActivities: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Soft Skills (comma separated)"><input value={form.softSkillsText} onChange={(e) => setForm({ ...form, softSkillsText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Tools & Technologies (comma separated)"><input value={form.toolsAndTechText} onChange={(e) => setForm({ ...form, toolsAndTechText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
              <Field label="Additional Requirements"><input value={form.additionalRequirements} onChange={(e) => setForm({ ...form, additionalRequirements: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" /></Field>
            </div>
          )}

          {step === 5 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#5C6460]">Application Deadline</label>
                <input type="date" value={form.applicationDeadline} onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6460]">Expected Joining Date</label>
                <input type="date" value={form.expectedJoiningDate} onChange={(e) => setForm({ ...form, expectedJoiningDate: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#151515] sm:col-span-2">
                <input type="checkbox" checked={form.resumeRequired} onChange={(e) => setForm({ ...form, resumeRequired: e.target.checked })} />
                Resume Required
              </label>
              <input placeholder="Additional Documents (optional)" value={form.additionalDocuments} onChange={(e) => setForm({ ...form, additionalDocuments: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
              <textarea rows={2} placeholder="Application Instructions" value={form.applicationInstructions} onChange={(e) => setForm({ ...form, applicationInstructions: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm sm:col-span-2" />
            </div>
          )}

          {step === 6 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Interview Mode">
                <select value={form.interviewMode} onChange={(e) => setForm({ ...form, interviewMode: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                </select>
              </Field>
              <Field label="Number of Interview Rounds">
                <input type="number" min={1} placeholder="e.g. 2" value={form.interviewRoundsCount} onChange={(e) => setForm({ ...form, interviewRoundsCount: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </Field>
              {form.interviewMode === 'Offline' && (
                <Field label="Interview Location" span2>
                  <input placeholder="Enter full office / venue address" value={form.interviewLocation} onChange={(e) => setForm({ ...form, interviewLocation: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
                </Field>
              )}
              <Field label="Preferred Interview Process" span2>
                <input placeholder="e.g. Aptitude → Technical → HR Round" value={form.preferredInterviewProcess} onChange={(e) => setForm({ ...form, preferredInterviewProcess: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </Field>
              <Field label="Interview Instructions" span2>
                <textarea rows={2} placeholder="e.g. Bring updated resume and ID proof" value={form.interviewInstructions} onChange={(e) => setForm({ ...form, interviewInstructions: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
              </Field>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <div className={canApprove ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-2'}>
                <select value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value as 'normal' | 'hot' })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                  <option value="normal">Normal Job (Free — Find Jobs)</option>
                  <option value="hot">Hot Job (Paid / Sponsored)</option>
                </select>
                {!canApprove && (
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
                    <option value="pending_approval">Submit for Approval</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                )}
              </div>

              {form.classification === 'hot' && (
                <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#1F3048]">Select Hot Job Promotion Package</p>
                  {packages.length === 0 ? (
                    <p className="text-xs text-[#5C6460]">No promotion packages configured by Admin yet.</p>
                  ) : (
                    <select value={form.hotJobPackageId} onChange={(e) => setForm({ ...form, hotJobPackageId: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] bg-white px-3 py-2 text-sm">
                      <option value="">Select a package...</option>
                      {packages.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} — {p.durationDays} Days ({formatINR(p.priceINR)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs space-y-1">
                <p className="font-semibold text-[#151515]">Vacancy Preview</p>
                <p><strong>{form.title || 'Untitled'}</strong> • {form.category} ({form.department})</p>
                <p>{form.city}, {form.state} • {form.jobType} • {form.workMode}</p>
                <p>Experience: {form.experienceMin}–{form.experienceMax} yrs • Qualification: {form.qualification}</p>
                <p>Skills: {form.skillsText || '—'}</p>
              </div>
            </div>
          )}
        </div>

        {modalError && (
          <div className="mx-6 mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {modalError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6E3] px-6 py-4">
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold text-[#5C6460]">
                Previous
              </button>
            )}
            <button type="button" disabled={submitting} onClick={() => submitVacancy('draft')} className="rounded-xl border border-[#2C4364] px-4 py-2 text-xs font-semibold text-[#2C4364]">
              Save as Draft
            </button>
          </div>
          <div className="flex gap-2">
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={() => setStep(step + 1)} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
                Next
              </button>
            ) : (
              <button type="button" disabled={submitting} onClick={() => submitVacancy()} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
                {submitting
                  ? 'Saving...'
                  : canApprove
                    ? form.classification === 'hot'
                      ? 'Submit Vacancy'
                      : 'Publish Vacancy'
                    : form.status === 'draft'
                      ? 'Save as Draft'
                      : 'Submit for Approval'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
