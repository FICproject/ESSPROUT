import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { formatDate, formatDateTimeIST, formatINR } from '@essprout/utils';
import { candidateApi, clearSession, getStoredUser } from '../lib/api';
import { openRazorpayCheckout } from '../lib/razorpay';

interface CandidateProfileData {
  headline?: string;
  skills: string[];
  experienceYears: number;
  qualification?: string;
  preferredLocations: string[];
  currentCity?: string;
  expectedSalaryINR?: number;
  noticePeriodDays?: number;
  languages?: string[];
  certifications?: Array<{ name: string; issuer?: string; year?: number }>;
  education?: Array<{ degree: string; institution: string; endYear?: number }>;
  experience?: Array<{ title: string; company: string; startDate: string; isCurrent?: boolean }>;
  resumeS3Key?: string;
  resumes?: Array<{ version: number; fileName: string; s3Key: string; uploadedAt: string }>;
  freeTrialEndsAt?: string;
  isPremium: boolean;
  completeness?: { percentage: number; missingFields: string[] };
  privacySettings?: {
    profileVisibility: 'public' | 'employers_only' | 'private';
    managedRecruitmentConsent: boolean;
    communicationConsent: boolean;
  };
}

interface ApplicationItem {
  _id: string;
  status: string;
  createdAt: string;
  history?: Array<{ status: string; changedAt: string; reason?: string }>;
  jobId?: { title: string; location: string; jobType: string };
  companyId?: { name: string };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = getStoredUser();

  const initialTab = searchParams.get('tab');
  const validTabs = ['profile', 'recommended', 'applications', 'saved', 'interviews', 'offers', 'plans', 'notifications', 'support', 'privacy'];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tab, setTab] = useState<'profile' | 'recommended' | 'applications' | 'saved' | 'interviews' | 'offers' | 'plans' | 'notifications' | 'support' | 'privacy'>(
    (initialTab && validTabs.includes(initialTab) ? initialTab : 'profile') as 'profile'
  );
  const [candidatePlans, setCandidatePlans] = useState<Array<{ _id?: string; code: string; name: string; priceMonthlyINR: number; totalPriceINR?: number; validityDays?: number; features?: string[]; shortDescription?: string }>>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<Array<{ _id: string; title: string; location: string; jobType: string; companyId?: { name: string } }>>([]);
  const [profile, setProfile] = useState<CandidateProfileData | null>(null);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [savedJobs, setSavedJobs] = useState<Array<{ _id: string; title: string; location: string; jobType: string }>>([]);
  const [interviews, setInterviews] = useState<Array<{ _id: string; scheduledAt: string; mode: string; status: string; jobId?: { title: string }; companyId?: { name: string } }>>([]);
  const [offers, setOffers] = useState<Array<{ _id: string; offeredCTCINR: number; joiningDate: string; status: string; clientId?: { companyName: string }; companyId?: { name: string } }>>([]);
  const [notifications, setNotifications] = useState<Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ _id: string; subject: string; category: string; status: string; createdAt: string }>>([]);
  const [privacyRequests, setPrivacyRequests] = useState<Array<{ _id: string; requestType: string; status: string; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [headline, setHeadline] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [qualification, setQualification] = useState('');
  const [currentCity, setCurrentCity] = useState('');
  const [preferredText, setPreferredText] = useState('');
  const [expectedSalaryINR, setExpectedSalaryINR] = useState<number | ''>('');
  const [noticePeriodDays, setNoticePeriodDays] = useState<number>(0);
  const [languagesText, setLanguagesText] = useState('');
  const [certName, setCertName] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(true);
  const [openedNotificationId, setOpenedNotificationId] = useState<string | null>(null);
  const [certIssuer, setCertIssuer] = useState('');
  const [certFile, setCertFile] = useState<string>('');
  const [certifications, setCertifications] = useState<Array<{ name: string; issuer?: string; fileName?: string }>>([]);
  const [eduDegree, setEduDegree] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [education, setEducation] = useState<Array<{ degree: string; institution: string }>>([]);
  const [expTitle, setExpTitle] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expFile, setExpFile] = useState<string>('');
  const [experience, setExperience] = useState<Array<{ title: string; company: string; startDate: string; fileName?: string }>>([]);

  const [privacy, setPrivacy] = useState<{
    profileVisibility: 'public' | 'employers_only' | 'private';
    managedRecruitmentConsent: boolean;
    communicationConsent: boolean;
  }>({
    profileVisibility: 'employers_only',
    managedRecruitmentConsent: true,
    communicationConsent: true,
  });

  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'profile', message: '' });
  const [prForm, setPrForm] = useState({ requestType: 'data_access', details: '' });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [profRes, appRes, savedRes, intRes, offRes, notifRes, tktRes, prRes, recRes] = await Promise.all([
        candidateApi.get('/candidates/me'),
        candidateApi.get('/applications/me'),
        candidateApi.get('/candidates/me/saved-jobs'),
        candidateApi.get('/interviews/me'),
        candidateApi.get('/offers/me'),
        candidateApi.get('/notifications/me'),
        candidateApi.get('/candidates/me/support-tickets'),
        candidateApi.get('/candidates/me/privacy-requests'),
        candidateApi.get('/candidates/me/recommended-jobs'),
      ]);
      const p = profRes.data?.data as CandidateProfileData;
      if (p) {
        setProfile(p);
        setHeadline(p.headline || '');
        setSkillsText((p.skills || []).join(', '));
        setExperienceYears(p.experienceYears || 0);
        setQualification(p.qualification || '');
        setCurrentCity(p.currentCity || '');
        setPreferredText((p.preferredLocations || []).join(', '));
        setExpectedSalaryINR(p.expectedSalaryINR ?? '');
        setNoticePeriodDays(p.noticePeriodDays ?? 0);
        setLanguagesText((p.languages || []).join(', '));
        setCertifications(p.certifications || []);
        setEducation(p.education || []);
        setExperience(p.experience || []);
        if (p.privacySettings) setPrivacy(p.privacySettings);
        const hasSavedProfile = Boolean(
          p.headline || (p.skills && p.skills.length > 0) || p.qualification || p.currentCity
        );
        setIsEditingProfile(!hasSavedProfile);
      }
      setRecommendedJobs(recRes.data?.data ?? []);
      setApplications(appRes.data?.data ?? []);
      setSavedJobs(savedRes.data?.data ?? []);
      setInterviews(intRes.data?.data ?? []);
      setOffers(offRes.data?.data ?? []);
      setNotifications(notifRes.data?.data?.items ?? notifRes.data?.data ?? []);
      setTickets(tktRes.data?.data ?? []);
      setPrivacyRequests(prRes.data?.data ?? []);
    } catch {
      setError('Failed to load candidate dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadAll();
  }, []);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg(null);

    const nextEducation =
      eduDegree.trim() && eduInst.trim()
        ? [...education, { degree: eduDegree.trim(), institution: eduInst.trim() }]
        : education;

    const nextExperience =
      expTitle.trim() && expCompany.trim()
        ? [
            ...experience,
            {
              title: expTitle.trim(),
              company: expCompany.trim(),
              startDate: new Date().toISOString(),
              fileName: expFile || undefined,
            },
          ]
        : experience;

    const nextCertifications =
      certName.trim() && certIssuer.trim()
        ? [
            ...certifications,
            {
              name: certName.trim(),
              issuer: certIssuer.trim(),
              fileName: certFile || undefined,
            },
          ]
        : certifications;

    try {
      const { data } = await candidateApi.put('/candidates/me', {
        headline,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceYears: Number(experienceYears),
        qualification,
        currentCity,
        preferredLocations: preferredText.split(',').map((s) => s.trim()).filter(Boolean),
        expectedSalaryINR: expectedSalaryINR === '' ? undefined : Number(expectedSalaryINR),
        noticePeriodDays: Number(noticePeriodDays),
        languages: languagesText.split(',').map((s) => s.trim()).filter(Boolean),
        certifications: nextCertifications,
        education: nextEducation,
        experience: nextExperience,
      });
      if (data.success) {
        setProfile(data.data);
        setEducation(data.data?.education || nextEducation);
        setExperience(data.data?.experience || nextExperience);
        setCertifications(data.data?.certifications || nextCertifications);
        setEduDegree('');
        setEduInst('');
        setExpTitle('');
        setExpCompany('');
        setExpFile('');
        setCertName('');
        setCertIssuer('');
        setCertFile('');
        setSaveMsg('Profile updated successfully.');
        setIsEditingProfile(false);
      }
    } catch {
      setSaveMsg('Could not update profile.');
    }
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveMsg('Generating secure S3 upload URL...');
    try {
      const { data } = await candidateApi.post('/storage/signed-upload', {
        category: 'resume',
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size || 1024,
      });
      const key = data?.data?.key;
      if (key) {
        const res = await candidateApi.post('/candidates/me/resumes', {
          s3Key: key,
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          sizeBytes: file.size || 1024,
        });
        setProfile(res.data?.data);
        setSaveMsg(`Resume "${file.name}" saved to version history.`);
      }
    } catch {
      setSaveMsg('Failed to upload resume (max 5 MB PDF/DOC/DOCX).');
    }
  }

  async function handleSavePrivacy(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg(null);
    try {
      await candidateApi.put('/candidates/me/privacy', privacy);
      setSaveMsg('Privacy & consent preferences saved.');
    } catch {
      setSaveMsg('Failed to update privacy settings.');
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    try {
      await candidateApi.post('/candidates/me/support-tickets', ticketForm);
      setTicketForm({ subject: '', category: 'profile', message: '' });
      setSaveMsg('Support ticket submitted.');
      loadAll();
    } catch {
      setSaveMsg('Could not submit support ticket.');
    }
  }

  async function handleCreatePrivacyRequest(e: React.FormEvent) {
    e.preventDefault();
    try {
      await candidateApi.post('/candidates/me/privacy-requests', prForm);
      setPrForm({ requestType: 'data_access', details: '' });
      setSaveMsg('Privacy request submitted.');
      loadAll();
    } catch {
      setSaveMsg('Could not submit privacy request.');
    }
  }

  async function handleRespondOffer(offerId: string, decision: 'accepted' | 'declined') {
    setSaveMsg(null);
    try {
      await candidateApi.patch(`/offers/${offerId}/respond`, { decision });
      setSaveMsg(`Offer ${decision}.`);
      loadAll();
    } catch {
      setSaveMsg('Could not update offer response.');
    }
  }

  async function handleDownloadResume(version: number) {
    try {
      const { data } = await candidateApi.get(`/candidates/me/resumes/${version}/download`);
      if (data?.data?.url) {
        window.open(data.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setSaveMsg('Could not generate resume download URL.');
    }
  }

  useEffect(() => {
    if (!saveMsg) return;
    const t = setTimeout(() => setSaveMsg(null), 5000);
    return () => clearTimeout(t);
  }, [saveMsg]);

  async function handleDeleteResume(version: number) {
    try {
      await candidateApi.delete(`/candidates/me/resumes/${version}`);
      setSaveMsg('Resume removed.');
      loadAll();
    } catch {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              resumes: prev.resumes?.filter((r) => r.version !== version) ?? [],
            }
          : prev
      );
      setSaveMsg('Resume removed.');
    }
  }

  async function handleWithdrawApplication(applicationId: string) {
    setSaveMsg(null);
    try {
      await candidateApi.patch(`/applications/${applicationId}/withdraw`);
      setSaveMsg('Application withdrawn.');
      loadAll();
    } catch {
      setSaveMsg('Application cannot be withdrawn at this stage.');
    }
  }

  useEffect(() => {
    candidateApi
      .get('/payments/plans?audience=candidate')
      .then((res) => setCandidatePlans(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setCandidatePlans([]));
  }, []);

  async function handleUpgradePlan(plan: { code: string; name: string; priceMonthlyINR: number; totalPriceINR?: number; validityDays?: number }) {
    const amount = Number(plan.totalPriceINR ?? plan.priceMonthlyINR ?? 299);
    try {
      const { data: cfgRes } = await candidateApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setSaveMsg('Razorpay is not configured yet in backend/.env.');
        return;
      }
      const { data: orderRes } = await candidateApi.post('/payments/razorpay/order', {
        amountINR: amount,
        receipt: `cand_upg_${Date.now()}`.slice(0, 40),
        notes: { planCode: plan.code },
      });
      const rzpOrder = orderRes?.data;
      if (!rzpOrder?.id) {
        setSaveMsg('Could not initiate payment order.');
        return;
      }
      await openRazorpayCheckout({
        keyId,
        orderId: rzpOrder.id,
        amountPaise: rzpOrder.amount || Math.round(amount * 100),
        description: `${plan.name} (${plan.validityDays ?? 30} Days)`,
        prefill: { name: user?.fullName, email: user?.email },
        onSuccess: async (resp) => {
          await candidateApi.post('/payments/verify', {
            razorpayOrderId: resp.razorpay_order_id,
            razorpayPaymentId: resp.razorpay_payment_id,
            razorpaySignature: resp.razorpay_signature,
          });
          setSaveMsg(`Payment successful! Upgraded to ${plan.name}.`);
          loadAll();
        },
        onDismiss: () => setSaveMsg('Payment cancelled.'),
      });
    } catch {
      setSaveMsg('Could not initiate payment.');
    }
  }

  async function handleLogout() {
    try {
      await candidateApi.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    navigate('/login');
  }

  const completionPct = profile?.completeness?.percentage ?? 0;
  const missingFields = profile?.completeness?.missingFields ?? [];

  const tabs = [
    { key: 'profile', label: 'Profile & Resume' },
    { key: 'recommended', label: `Recommended (${recommendedJobs.length})` },
    { key: 'applications', label: `Applications (${applications.length})` },
    { key: 'saved', label: `Saved (${savedJobs.length})` },
    { key: 'interviews', label: `Interviews (${interviews.length})` },
    { key: 'plans', label: 'Subscription Plans' },
    { key: 'notifications', label: `Notifications (${notifications.filter((n) => !n.isRead).length})` },
    { key: 'support', label: 'Support' },
    { key: 'privacy', label: 'Privacy & Consent' },
  ] as const;

  return (
    <div className="flex min-h-screen bg-[#F7F8F6] text-[#151515]">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-[#E2E6E3] bg-white p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex">
        <div>
          <div className="flex justify-center px-2 pb-6">
            <img
              src="/essprout-logo.jpg"
              alt="Essprout Technologies Pvt Ltd"
              className="h-24 w-auto object-contain"
            />
          </div>
          <nav className="space-y-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  tab === t.key
                    ? 'bg-[#056B3C] text-white'
                    : 'text-[#151515] hover:bg-[#F7F8F6] hover:text-[#056B3C]'
                }`}
              >
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 w-full rounded-xl border border-[#E2E6E3] bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#151515] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
        >
          Logout
        </button>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E6E3] bg-white px-6 py-5 md:px-8">
          <div>
            <h1 className="font-serif text-3xl font-bold">Candidate Dashboard</h1>
            <p className="mt-1 text-sm text-[#5C6460]">
              Welcome, {user?.fullName}. Job applications on Essprout are always 100% free.
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-4">
            <div className="hidden min-w-[160px] sm:block">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-[#5C6460]">Profile strength</span>
                <span className="font-bold text-[#056B3C]">{completionPct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6E3]">
                <div
                  className="h-full rounded-full bg-[#079B55]"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
            <Link
              to="/jobs"
              className="whitespace-nowrap rounded-lg bg-[#056B3C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#079B55]"
            >
              Browse Jobs
            </Link>
          </div>
        </div>

        <div className="p-6 md:p-8">

        <div className="relative mb-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-[#E2E6E3] bg-white px-4 py-2.5 text-sm font-semibold text-[#151515]"
          >
            <span>{tabs.find((t) => t.key === tab)?.label || 'Menu'}</span>
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          {mobileMenuOpen && (
            <div className="absolute left-0 right-0 z-30 mt-2 rounded-xl border border-[#E2E6E3] bg-white p-2 shadow-lg">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTab(t.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                    tab === t.key
                      ? 'bg-[#056B3C] text-white'
                      : 'text-[#151515] hover:bg-[#F7F8F6]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {saveMsg && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-4 py-3 text-sm text-[#056B3C]">
            {saveMsg}
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-[#5C6460]">Loading dashboard...</p>
        ) : error ? (
          <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <div className="mt-6">
            {tab === 'profile' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center">
                    <div className="min-w-0 flex-1">
                      <h2 className="font-serif text-lg font-bold">Quick Start with Your Resume</h2>
                      <p className="mt-0.5 text-xs text-[#5C6460]">
                        Upload a PDF or DOCX to auto-fill your headline, skills, and experience.
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
                      {completionPct}% Complete
                    </span>
                  </div>
                  {(profile?.resumes?.length ?? 0) === 0 ? (
                    <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#079B55]/35 bg-[#F2F9F5] px-6 py-8 text-center transition hover:border-[#079B55]">
                      <span className="text-sm font-semibold text-[#151515]">
                        Drop your resume here or click to browse
                      </span>
                      <span className="mt-1 text-xs text-[#5C6460]">
                        Supports PDF and DOCX up to 5 MB
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleResumeUpload}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="mt-4">
                      {profile?.resumes?.slice(-1).map((r) => (
                        <div
                          key={r.version}
                          className="flex flex-col gap-3 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#151515]">{r.fileName}</p>
                            <p className="mt-0.5 text-[11px] text-[#5C6460]">
                              {formatDateTimeIST(r.uploadedAt)}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadResume(r.version)}
                              className="rounded-lg border border-[#079B55] bg-white px-3 py-1.5 font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                            >
                              Download
                            </button>
                            <label className="cursor-pointer rounded-lg border border-[#E2E6E3] bg-white px-3 py-1.5 font-semibold text-[#151515] hover:bg-[#F7F8F6]">
                              Replace
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx"
                                onChange={handleResumeUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => handleDeleteResume(r.version)}
                              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {!isEditingProfile ? (
                  <div className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-serif text-xl font-bold">Profile Details</h2>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
                          {completionPct}% Complete
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(true)}
                          className="rounded-lg border border-[#079B55] px-3 py-1 text-xs font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Headline</p>
                        <p className="mt-0.5 font-medium text-[#151515]">{headline || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Skills</p>
                        <p className="mt-0.5 text-[#151515]">{skillsText || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Years of Experience</p>
                        <p className="mt-0.5 text-[#151515]">{experienceYears} yrs</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Qualification</p>
                        <p className="mt-0.5 text-[#151515]">{qualification || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Current City</p>
                        <p className="mt-0.5 text-[#151515]">{currentCity || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Preferred Cities</p>
                        <p className="mt-0.5 text-[#151515]">{preferredText || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Expected CTC (INR)</p>
                        <p className="mt-0.5 text-[#151515]">
                          {expectedSalaryINR === '' ? '—' : `₹${Number(expectedSalaryINR).toLocaleString('en-IN')}`}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#5C6460]">Notice Period</p>
                        <p className="mt-0.5 text-[#151515]">{noticePeriodDays} days</p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-xs font-medium text-[#5C6460]">Languages</p>
                        <p className="mt-0.5 text-[#151515]">{languagesText || '—'}</p>
                      </div>
                    </div>
                    <div className="space-y-2 border-t border-[#E2E6E3] pt-3 text-xs">
                      <p className="font-semibold">Education ({education.length})</p>
                      {education.length === 0 ? (
                        <p className="text-[#5C6460]">No education added yet.</p>
                      ) : (
                        <ul className="space-y-1">
                          {education.map((ed, idx) => (
                            <li key={idx} className="text-[#151515]">
                              <span className="font-medium">{ed.degree}</span> — {ed.institution}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-[#E2E6E3] pt-3 text-xs">
                      <p className="font-semibold">Work Experience ({experience.length})</p>
                      {experience.length === 0 ? (
                        <p className="text-[#5C6460]">No work experience added yet.</p>
                      ) : (
                        <ul className="space-y-1">
                          {experience.map((ex, idx) => (
                            <li key={idx} className="text-[#151515]">
                              <span className="font-medium">{ex.title}</span> — {ex.company}
                              {ex.fileName ? ` (${ex.fileName})` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-[#E2E6E3] pt-3 text-xs">
                      <p className="font-semibold">Certifications ({certifications.length})</p>
                      {certifications.length === 0 ? (
                        <p className="text-[#5C6460]">No certifications added yet.</p>
                      ) : (
                        <ul className="space-y-1">
                          {certifications.map((c, idx) => (
                            <li key={idx} className="text-[#151515]">
                              <span className="font-medium">{c.name}</span>
                              {c.issuer ? ` — ${c.issuer}` : ''}
                              {c.fileName ? ` (${c.fileName})` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : (
                <form
                  onSubmit={handleProfileSave}
                  className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl font-bold">Profile Details</h2>
                    <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
                      {completionPct}% Complete
                    </span>
                  </div>
                  {missingFields.length > 0 && (
                    <p className="text-xs text-[#5C6460]">
                      Recommended missing fields: {missingFields.join(', ')}
                    </p>
                  )}
                  <div className="space-y-1">
                    <label htmlFor="profile-headline" className="block text-xs font-medium text-[#5C6460]">
                      Headline
                    </label>
                    <input
                      id="profile-headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="Headline (e.g., Full-Stack Engineer)"
                      className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="profile-skills" className="block text-xs font-medium text-[#5C6460]">
                      Skills (comma separated)
                    </label>
                    <input
                      id="profile-skills"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="Skills (comma separated)"
                      className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="profile-exp-years" className="block text-xs font-medium text-[#5C6460]">
                        Years of Experience
                      </label>
                      <input
                        id="profile-exp-years"
                        type="number"
                        min={0}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(Number(e.target.value))}
                        placeholder="Years Exp"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-qualification" className="block text-xs font-medium text-[#5C6460]">
                        Qualification
                      </label>
                      <input
                        id="profile-qualification"
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        placeholder="Qualification"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-current-city" className="block text-xs font-medium text-[#5C6460]">
                        Current City
                      </label>
                      <input
                        id="profile-current-city"
                        value={currentCity}
                        onChange={(e) => setCurrentCity(e.target.value)}
                        placeholder="Current City"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="profile-preferred-cities" className="block text-xs font-medium text-[#5C6460]">
                      Preferred Cities
                    </label>
                    <input
                      id="profile-preferred-cities"
                      value={preferredText}
                      onChange={(e) => setPreferredText(e.target.value)}
                      placeholder="Preferred Cities (e.g., Bengaluru, Pune)"
                      className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="profile-expected-ctc" className="block text-xs font-medium text-[#5C6460]">
                        Expected CTC (INR)
                      </label>
                      <input
                        id="profile-expected-ctc"
                        type="number"
                        min={0}
                        value={expectedSalaryINR}
                        onChange={(e) => setExpectedSalaryINR(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Expected CTC (INR)"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-notice-period" className="block text-xs font-medium text-[#5C6460]">
                        Notice Period (Days)
                      </label>
                      <input
                        id="profile-notice-period"
                        type="number"
                        min={0}
                        value={noticePeriodDays}
                        onChange={(e) => setNoticePeriodDays(Number(e.target.value))}
                        placeholder="Notice Period (days)"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-languages" className="block text-xs font-medium text-[#5C6460]">
                        Languages
                      </label>
                      <input
                        id="profile-languages"
                        value={languagesText}
                        onChange={(e) => setLanguagesText(e.target.value)}
                        placeholder="Languages (e.g., English, Hindi)"
                        className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Education ({education.length})</p>
                    {education.length > 0 && (
                      <ul className="space-y-1">
                        {education.map((ed, idx) => (
                          <li key={`${ed.degree}-${idx}`} className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 text-xs">
                            <span className="truncate"><span className="font-medium text-[#151515]">{ed.degree}</span> — <span className="text-[#5C6460]">{ed.institution}</span></span>
                            <button type="button" onClick={() => setEducation(education.filter((_, i) => i !== idx))} className="ml-2 text-[11px] font-semibold text-red-600 hover:underline">Remove</button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-2">
                      <input value={eduDegree} onChange={(e) => setEduDegree(e.target.value)} placeholder="Degree" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={eduInst} onChange={(e) => setEduInst(e.target.value)} placeholder="Institution" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <button type="button" onClick={() => { if (eduDegree.trim() && eduInst.trim()) { setEducation([...education, { degree: eduDegree.trim(), institution: eduInst.trim() }]); setEduDegree(''); setEduInst(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Work Experience ({experience.length})</p>
                    {experience.length > 0 && (
                      <ul className="space-y-1">
                        {experience.map((ex, idx) => (
                          <li key={`${ex.title}-${idx}`} className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 text-xs">
                            <span className="truncate"><span className="font-medium text-[#151515]">{ex.title}</span> — <span className="text-[#5C6460]">{ex.company}</span></span>
                            <button type="button" onClick={() => setExperience(experience.filter((_, i) => i !== idx))} className="ml-2 text-[11px] font-semibold text-red-600 hover:underline">Remove</button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Role Title" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={expCompany} onChange={(e) => setExpCompany(e.target.value)} placeholder="Company" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E6E3] bg-[#F7F8F6] px-2.5 py-1.5 text-xs font-medium text-[#5C6460] hover:border-[#079B55] hover:text-[#079B55]">
                        <span className="max-w-[90px] truncate">{expFile || 'Upload'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => setExpFile(e.target.files?.[0]?.name || '')}
                        />
                      </label>
                      <button type="button" onClick={() => { if (expTitle.trim() && expCompany.trim()) { setExperience([...experience, { title: expTitle.trim(), company: expCompany.trim(), startDate: new Date().toISOString(), fileName: expFile || undefined }]); setExpTitle(''); setExpCompany(''); setExpFile(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Certifications ({certifications.length})</p>
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input value={certName} onChange={(e) => setCertName(e.target.value)} placeholder="Certification Name" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} placeholder="Issuer" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E6E3] bg-[#F7F8F6] px-2.5 py-1.5 text-xs font-medium text-[#5C6460] hover:border-[#079B55] hover:text-[#079B55]">
                        <span className="max-w-[90px] truncate">{certFile || 'Upload'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => setCertFile(e.target.files?.[0]?.name || '')}
                        />
                      </label>
                      <button type="button" onClick={() => { if (certName) { setCertifications([...certifications, { name: certName, issuer: certIssuer || undefined, fileName: certFile || undefined }]); setCertName(''); setCertIssuer(''); setCertFile(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Save Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="rounded-lg border border-[#E2E6E3] px-4 py-2.5 text-sm font-medium text-[#5C6460] hover:border-[#151515]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
                )}
              </div>
            )}

            {tab === 'recommended' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-bold">Recommended Jobs for You</h2>
                  <Link to="/jobs" className="text-xs font-semibold text-[#079B55] hover:underline">
                    View All Jobs →
                  </Link>
                </div>
                {recommendedJobs.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No recommendations yet. Update your skills and preferred cities.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {recommendedJobs.map((j) => (
                      <div key={j._id} className="flex justify-between rounded-xl border border-[#E2E6E3] p-4 text-sm">
                        <div>
                          <p className="font-semibold">{j.title}</p>
                          <p className="text-xs text-[#5C6460]">{j.companyId?.name || 'Employer'} • {j.location} • {j.jobType}</p>
                        </div>
                        <Link to={`/jobs?q=${encodeURIComponent(j.title)}`} className="shrink-0 rounded-lg bg-[#079B55] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#056B3C]">
                          Apply Free
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'applications' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">My Applications &amp; Status Timeline</h2>
                  <p className="mt-0.5 text-xs text-[#5C6460]">
                    Track all your applied jobs and real-time HR status updates.
                  </p>
                </div>
                {applications.length === 0 ? (
                  <div className="rounded-2xl border border-[#E2E6E3] bg-white p-12 text-center">
                    <p className="font-serif text-lg font-bold text-[#151515]">No applications submitted yet</p>
                    <p className="mt-1 text-xs text-[#5C6460]">
                      Discover verified openings and apply for free.
                    </p>
                    <Link
                      to="/jobs"
                      className="mt-4 inline-block rounded-xl bg-[#079B55] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
                    >
                      Explore Jobs
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {applications.map((a) => {
                      const statusStyle =
                        a.status === 'selected' || a.status === 'joined'
                          ? 'bg-emerald-50 text-emerald-700'
                          : a.status === 'rejected' || a.status === 'withdrawn'
                          ? 'bg-red-50 text-red-700'
                          : a.status === 'shortlisted' || a.status === 'interview_scheduled'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-[#E6F5ED] text-[#056B3C]';
                      const logo = (a.companyId as { logoUrl?: string } | undefined)?.logoUrl;
                      const isHot = (a.jobId as { classification?: string } | undefined)?.classification === 'hot';
                      return (
                        <div
                          key={a._id}
                          className="flex h-full flex-col justify-between rounded-2xl border border-[#E2E6E3] bg-white p-5 shadow-sm transition hover:border-[#079B55]/50 hover:shadow-md"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] text-sm font-bold text-[#079B55]">
                                  {logo ? (
                                    <img src={logo} alt={a.companyId?.name} className="h-full w-full object-contain p-0.5" />
                                  ) : (
                                    (a.companyId?.name || 'C').charAt(0).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <h3 className="truncate font-serif text-lg font-bold text-[#151515]">
                                    {a.jobId?.title || 'Job Opening'}
                                  </h3>
                                  <p className="truncate text-xs text-[#5C6460]">
                                    {a.companyId?.name || 'Verified Employer'}
                                  </p>
                                </div>
                              </div>
                              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusStyle}`}>
                                {a.status.replace(/_/g, ' ')}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[#5C6460]">
                              <span className="rounded-lg bg-[#F7F8F6] px-2.5 py-1">{a.jobId?.location || 'India'}</span>
                              {(a.jobId as { jobType?: string } | undefined)?.jobType && (
                                <span className="rounded-lg bg-[#F7F8F6] px-2.5 py-1">
                                  {(a.jobId as { jobType?: string }).jobType}
                                </span>
                              )}
                              <span
                                className={`rounded-lg px-2.5 py-1 font-semibold ${
                                  isHot ? 'bg-amber-50 text-amber-700' : 'bg-[#F7F8F6] text-[#5C6460]'
                                }`}
                              >
                                {isHot ? 'Hot Job' : 'Normal Job'}
                              </span>
                            </div>

                            <div className="mt-3 space-y-1 text-xs text-[#5C6460]">
                              <p>Applied: <span className="font-medium text-[#151515]">{formatDate(a.createdAt)}</span></p>
                              <p>Application ID: <span className="font-mono text-[11px] text-[#151515]">{a._id.slice(-8).toUpperCase()}</span></p>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6E3] pt-3">
                            <Link
                              to={isHot ? '/hot-jobs' : `/jobs?q=${encodeURIComponent(a.jobId?.title || '')}`}
                              className="rounded-lg bg-[#079B55] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#056B3C]"
                            >
                              View Details
                            </Link>
                            {!['withdrawn', 'rejected', 'joined'].includes(a.status) && (
                              <button
                                type="button"
                                onClick={() => handleWithdrawApplication(a._id)}
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'saved' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Saved Jobs</h2>
                {savedJobs.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No saved jobs yet.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {savedJobs.map((j) => (
                      <div key={j._id} className="flex justify-between rounded-xl border border-[#E2E6E3] p-4 text-sm">
                        <span className="font-semibold">{j.title}</span>
                        <span className="text-xs text-[#5C6460]">{j.location} • {j.jobType}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'interviews' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Interview Calendar (IST)</h2>
                {interviews.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No interviews scheduled yet.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {interviews.map((i) => (
                      <div key={i._id} className="flex justify-between rounded-xl border border-[#E2E6E3] p-4 text-sm">
                        <div>
                          <p className="font-semibold">{i.jobId?.title}</p>
                          <p className="text-xs text-[#5C6460]">{i.companyId?.name} • {formatDateTimeIST(i.scheduledAt)}</p>
                        </div>
                        <span className="text-xs font-semibold capitalize">{i.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'offers' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Placement Offers</h2>
                {offers.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No placement offers yet.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {offers.map((o) => (
                      <div key={o._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6E3] p-4 text-sm">
                        <div>
                          <p className="font-semibold">{o.companyId?.name || o.clientId?.companyName || 'Offer'}</p>
                          <p className="text-xs text-[#5C6460]">Joining: {formatDate(o.joiningDate)} • Status: <strong className="capitalize">{o.status}</strong></p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-[#056B3C]">{formatINR(o.offeredCTCINR)}</span>
                          {o.status === 'released' && (
                            <>
                              <button type="button" onClick={() => handleRespondOffer(o._id, 'accepted')} className="rounded-lg bg-[#079B55] px-3 py-1 text-xs font-semibold text-white">Accept</button>
                              <button type="button" onClick={() => handleRespondOffer(o._id, 'declined')} className="rounded-lg border border-red-300 px-3 py-1 text-xs font-semibold text-red-700">Decline</button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'plans' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-serif text-xl font-bold">Subscription Plans</h2>
                      <p className="mt-0.5 text-xs text-[#5C6460]">
                        Current Plan:{' '}
                        <span className="font-semibold text-[#056B3C]">
                          {profile?.isPremium ? 'Premium Plan – Active' : 'Free Plan – Active'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  {candidatePlans.map((plan) => {
                    const price = Number(plan.totalPriceINR ?? plan.priceMonthlyINR ?? 0);
                    const isFree = price === 0;
                    const isCurrent = isFree ? !profile?.isPremium : Boolean(profile?.isPremium);
                    return (
                      <div
                        key={plan.code}
                        className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
                          !isFree ? 'border-2 border-[#079B55]' : 'border-[#E2E6E3]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="font-serif text-2xl font-bold">{plan.name}</h3>
                            {isCurrent && (
                              <span className="rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#056B3C]">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="mt-3 text-3xl font-bold">{formatINR(price)}</p>
                          {!isFree && (
                            <p className="mt-0.5 text-xs text-[#056B3C]">
                              Validity: {plan.validityDays ?? 30} Days
                            </p>
                          )}
                          {Array.isArray(plan.features) && plan.features.length > 0 && (
                            <ul className="mt-4 space-y-2 text-xs">
                              {plan.features.map((f) => (
                                <li key={f} className="flex items-start gap-2">
                                  <span className="text-[#079B55]">✓</span>
                                  <span>{f}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => handleUpgradePlan(plan)}
                          className="mt-6 w-full rounded-xl bg-[#079B55] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isCurrent
                            ? 'Current Plan'
                            : isFree
                            ? 'Free Plan'
                            : 'Upgrade'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-bold">Notifications</h2>
                  {notifications.some((n) => !n.isRead) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
                        candidateApi.patch('/notifications/read-all').catch(() => {});
                      }}
                      className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-xs font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                    >
                      Mark All as Read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No notifications yet.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {notifications.map((n) => {
                      const isOpen = openedNotificationId === n._id;
                      const isRead = Boolean(n.isRead);
                      const handleMarkRead = () => {
                        setNotifications((prev) =>
                          prev.map((item) => (item._id === n._id ? { ...item, isRead: true } : item))
                        );
                        candidateApi.patch(`/notifications/${n._id}/read`).catch(() => {});
                      };
                      return (
                        <div
                          key={n._id}
                          onClick={() => setOpenedNotificationId(isOpen ? null : n._id)}
                          className={`cursor-pointer rounded-xl border p-3 text-xs transition ${
                            isRead ? 'border-[#E2E6E3] bg-white' : 'border-[#079B55]/30 bg-[#E6F5ED]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#151515]">
                                {!isRead && (
                                  <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#079B55]" />
                                )}
                                {n.title}
                              </p>
                              <p className={`mt-0.5 text-[#5C6460] ${isOpen ? 'whitespace-pre-line' : 'truncate'}`}>
                                {n.message}
                              </p>
                              <p className="mt-1 text-[11px] text-[#5C6460]">
                                {formatDateTimeIST(n.createdAt)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {isRead ? (
                                <span className="rounded-full bg-[#F7F8F6] px-2 py-0.5 text-[11px] font-medium text-[#5C6460]">
                                  Read
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkRead();
                                  }}
                                  className="rounded-lg border border-[#079B55] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
                                >
                                  Mark as Read
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'support' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleCreateTicket} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Raise Support Ticket</h2>
                  <input
                    required
                    placeholder="Subject"
                    value={ticketForm.subject}
                    onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Describe your issue..."
                    value={ticketForm.message}
                    onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg bg-[#079B55] px-4 py-2 text-xs font-semibold text-white">
                    Submit Ticket
                  </button>
                </form>
                <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">My Tickets</h2>
                  {tickets.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5C6460]">No support tickets yet.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {tickets.map((t) => (
                        <div key={t._id} className="flex justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                          <span>{t.subject}</span>
                          <span className="font-semibold capitalize">{t.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'privacy' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleSavePrivacy} className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Privacy &amp; Consent Settings</h2>
                  <div>
                    <label className="block text-xs font-medium">Profile Visibility</label>
                    <select
                      value={privacy.profileVisibility}
                      onChange={(e) =>
                        setPrivacy({
                          ...privacy,
                          profileVisibility: e.target.value as 'public' | 'employers_only' | 'private',
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    >
                      <option value="employers_only">Employers Only (Recommended)</option>
                      <option value="public">Public</option>
                      <option value="private">Private (Only on direct application)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={privacy.managedRecruitmentConsent}
                      onChange={(e) =>
                        setPrivacy({ ...privacy, managedRecruitmentConsent: e.target.checked })
                      }
                    />
                    Allow Essprout Managed Recruitment team to match my profile to client openings
                  </label>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={privacy.communicationConsent}
                      onChange={(e) =>
                        setPrivacy({ ...privacy, communicationConsent: e.target.checked })
                      }
                    />
                    Receive job &amp; interview notifications via Email / SMS
                  </label>
                  <button type="submit" className="rounded-lg bg-[#079B55] px-5 py-2 text-xs font-semibold text-white">
                    Save Privacy Settings
                  </button>
                </form>

                <form onSubmit={handleCreatePrivacyRequest} className="space-y-3 rounded-2xl border border-[#E2E6E3] bg-white p-6">
                  <h2 className="font-serif text-xl font-bold">Data Access / Correction / Deletion</h2>
                  <select
                    value={prForm.requestType}
                    onChange={(e) => setPrForm({ ...prForm, requestType: e.target.value })}
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  >
                    <option value="data_access">Request Data Export</option>
                    <option value="correction">Request Data Correction</option>
                    <option value="deletion">Request Account Deletion</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    placeholder="Details for your privacy request..."
                    value={prForm.details}
                    onChange={(e) => setPrForm({ ...prForm, details: e.target.value })}
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <button type="submit" className="rounded-lg border border-[#079B55] px-4 py-2 text-xs font-semibold text-[#079B55]">
                    Submit Privacy Request
                  </button>
                  {privacyRequests.length > 0 && (
                    <div className="pt-2 text-xs text-[#5C6460]">
                      Latest request: {privacyRequests[0].requestType} ({privacyRequests[0].status})
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
