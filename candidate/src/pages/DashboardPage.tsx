import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { formatDate, formatDateTimeIST, formatINR } from '@essprout/utils';
import { candidateApi, clearSession, getStoredUser } from '../lib/api';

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
  const validTabs = ['profile', 'recommended', 'applications', 'saved', 'interviews', 'offers', 'notifications', 'support', 'privacy'];
  const [tab, setTab] = useState<'profile' | 'recommended' | 'applications' | 'saved' | 'interviews' | 'offers' | 'notifications' | 'support' | 'privacy'>(
    (initialTab && validTabs.includes(initialTab) ? initialTab : 'profile') as 'profile'
  );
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
  const [certIssuer, setCertIssuer] = useState('');
  const [certifications, setCertifications] = useState<Array<{ name: string; issuer?: string }>>([]);
  const [eduDegree, setEduDegree] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [education, setEducation] = useState<Array<{ degree: string; institution: string }>>([]);
  const [expTitle, setExpTitle] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [experience, setExperience] = useState<Array<{ title: string; company: string; startDate: string }>>([]);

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
        certifications,
        education,
        experience,
      });
      if (data.success) {
        setProfile(data.data);
        setSaveMsg('Profile updated successfully.');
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
    { key: 'offers', label: `Offers (${offers.length})` },
    { key: 'notifications', label: `Notifications (${notifications.filter((n) => !n.isRead).length})` },
    { key: 'support', label: 'Support' },
    { key: 'privacy', label: 'Privacy & Consent' },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F7F8F6] p-6 text-[#151515] md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-bold">Candidate Dashboard</h1>
            <p className="mt-1 text-sm text-[#5C6460]">
              Welcome, {user?.fullName}. Job applications on ESSPROUT are always 100% free.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/subscriptions"
              className="rounded-lg border border-[#079B55] px-4 py-2 text-sm font-semibold text-[#079B55] hover:bg-[#E6F5ED]"
            >
              Career Services
            </Link>
            <Link
              to="/jobs"
              className="rounded-lg bg-[#079B55] px-4 py-2 text-sm font-semibold text-white hover:bg-[#056B3C]"
            >
              Browse Jobs
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[#E2E6E3] bg-white px-4 py-2 text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === t.key ? 'bg-[#079B55] text-white' : 'border border-[#E2E6E3] bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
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
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleProfileSave}
                  className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6 lg:col-span-7"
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
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Headline (e.g., Full-Stack Engineer)"
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <input
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="Skills (comma separated)"
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      min={0}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(Number(e.target.value))}
                      placeholder="Years Exp"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                    <input
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="Qualification"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                    <input
                      value={currentCity}
                      onChange={(e) => setCurrentCity(e.target.value)}
                      placeholder="Current City"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                  </div>
                  <input
                    value={preferredText}
                    onChange={(e) => setPreferredText(e.target.value)}
                    placeholder="Preferred Cities (e.g., Bengaluru, Pune)"
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      min={0}
                      value={expectedSalaryINR}
                      onChange={(e) => setExpectedSalaryINR(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Expected CTC (INR)"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={0}
                      value={noticePeriodDays}
                      onChange={(e) => setNoticePeriodDays(Number(e.target.value))}
                      placeholder="Notice Period (days)"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                    <input
                      value={languagesText}
                      onChange={(e) => setLanguagesText(e.target.value)}
                      placeholder="Languages (e.g., English, Hindi)"
                      className="rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Education ({education.length})</p>
                    <div className="flex gap-2">
                      <input value={eduDegree} onChange={(e) => setEduDegree(e.target.value)} placeholder="Degree" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={eduInst} onChange={(e) => setEduInst(e.target.value)} placeholder="Institution" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <button type="button" onClick={() => { if (eduDegree && eduInst) { setEducation([...education, { degree: eduDegree, institution: eduInst }]); setEduDegree(''); setEduInst(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Work Experience ({experience.length})</p>
                    <div className="flex gap-2">
                      <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Role Title" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={expCompany} onChange={(e) => setExpCompany(e.target.value)} placeholder="Company" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <button type="button" onClick={() => { if (expTitle && expCompany) { setExperience([...experience, { title: expTitle, company: expCompany, startDate: new Date().toISOString() }]); setExpTitle(''); setExpCompany(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
                    <p className="text-xs font-semibold">Certifications ({certifications.length})</p>
                    <div className="flex gap-2">
                      <input value={certName} onChange={(e) => setCertName(e.target.value)} placeholder="Certification Name" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <input value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} placeholder="Issuer" className="flex-1 rounded-lg border border-[#E2E6E3] px-2.5 py-1.5 text-xs" />
                      <button type="button" onClick={() => { if (certName) { setCertifications([...certifications, { name: certName, issuer: certIssuer || undefined }]); setCertName(''); setCertIssuer(''); } }} className="rounded-lg border border-[#079B55] px-2.5 py-1 text-xs font-semibold text-[#079B55]">Add</button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#079B55] px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    Save Profile
                  </button>
                </form>

                <div className="space-y-4 rounded-2xl border border-[#E2E6E3] bg-white p-6 lg:col-span-5">
                  <h2 className="font-serif text-xl font-bold">Resume Version History</h2>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleResumeUpload}
                    className="block w-full text-xs text-[#5C6460]"
                  />
                  {(profile?.resumes?.length ?? 0) === 0 ? (
                    <p className="text-xs text-[#5C6460]">No resumes uploaded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {profile?.resumes?.map((r) => (
                        <div key={r.version} className="flex items-center justify-between rounded-lg border border-[#E2E6E3] p-3 text-xs">
                          <div>
                            <p className="font-semibold">
                              v{r.version}: {r.fileName}
                            </p>
                            <p className="text-[#5C6460]">{formatDateTimeIST(r.uploadedAt)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadResume(r.version)}
                            className="rounded-lg border border-[#079B55] px-2.5 py-1 font-semibold text-[#079B55]"
                          >
                            Download
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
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
                        <Link to={`/jobs?q=${encodeURIComponent(j.title)}`} className="rounded-lg bg-[#079B55] px-3 py-1.5 text-xs font-semibold text-white">
                          Apply Free
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'applications' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">My Applications &amp; Status Timeline</h2>
                {applications.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No applications submitted yet.</p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {applications.map((a) => (
                      <div key={a._id} className="rounded-xl border border-[#E2E6E3] p-4">
                        <div className="flex justify-between">
                          <div>
                            <p className="font-semibold">{a.jobId?.title}</p>
                            <p className="text-xs text-[#5C6460]">
                              {a.companyId?.name} • {a.jobId?.location} • Applied {formatDate(a.createdAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold capitalize text-[#056B3C]">
                              {a.status.replace('_', ' ')}
                            </span>
                            {!['withdrawn', 'rejected', 'joined'].includes(a.status) && (
                              <button
                                type="button"
                                onClick={() => handleWithdrawApplication(a._id)}
                                className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-700"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        </div>
                        {a.history && a.history.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#E2E6E3] pt-2 text-[11px] text-[#5C6460]">
                            {a.history.map((h, idx) => (
                              <span key={idx}>
                                {h.status} ({formatDate(h.changedAt)})
                                {idx < a.history!.length - 1 ? ' → ' : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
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

            {tab === 'notifications' && (
              <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
                <h2 className="font-serif text-xl font-bold">Notifications</h2>
                {notifications.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C6460]">No notifications yet.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {notifications.map((n) => (
                      <div key={n._id} className="rounded-xl border border-[#E2E6E3] p-3 text-xs">
                        <p className="font-semibold">{n.title}</p>
                        <p className="text-[#5C6460]">{n.message} • {formatDateTimeIST(n.createdAt)}</p>
                      </div>
                    ))}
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
  );
}
