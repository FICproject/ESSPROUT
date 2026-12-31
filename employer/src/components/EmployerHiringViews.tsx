import React, { useEffect, useState } from 'react';
import { formatDateTimeIST, formatINR } from '@essprout/utils';
import { employerApi } from '../lib/api';
import { VacancyWizardModal } from './VacancyWizardModal';

export function JobPostingsView({
  canApprove,
  approvalsOnly = false,
  isCompanyOwner = false,
}: {
  canApprove: boolean;
  approvalsOnly?: boolean;
  isCompanyOwner?: boolean;
}) {
  const [jobs, setJobs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: '',
    category: 'Engineering',
    description: '',
    skillsText: '',
    qualification: 'B.Tech',
    experienceMin: 1,
    experienceMax: 5,
    salaryMin: 600000,
    salaryMax: 1200000,
    location: 'Bengaluru',
    jobType: 'Full-Time',
    workMode: 'On-site',
    classification: 'normal' as 'normal' | 'hot',
    branchId: '',
    status: 'pending_approval',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingJob, setEditingJob] = useState<any>(null);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  const load = () => {
    Promise.all([
      employerApi.get('/jobs/company'),
      employerApi.get('/companies/branches'),
    ])
      .then(([jRes, bRes]) => {
        setJobs(jRes.data?.data ?? []);
        const branchList = bRes.data?.data ?? [];
        setBranches(branchList);
        if (branchList.length > 0) {
          setForm((prev) => (prev.branchId ? prev : { ...prev, branchId: branchList[0]._id }));
        }
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load company jobs.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await employerApi.post('/jobs', {
        ...form,
        branchId: form.branchId || undefined,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceMin: Number(form.experienceMin),
        experienceMax: Number(form.experienceMax),
        salaryMin: Number(form.salaryMin),
        salaryMax: Number(form.salaryMax),
      });
      setFeedback('Vacancy saved.');
      setForm((prev) => ({ ...prev, title: '', description: '', skillsText: '' }));
      setShowCreateModal(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save vacancy.');
    }
  };

  const handleSubmitForApproval = async (jobId: string) => {
    setError('');
    setFeedback('');
    try {
      await employerApi.patch(`/jobs/${jobId}/submit`);
      setFeedback('Vacancy submitted to HR Manager for approval.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit vacancy.');
    }
  };

  const handleHotPayment = async (jobId: string) => {
    if (!isCompanyOwner) return;
    setError('');
    setFeedback('');
    try {
      const { data: quoteRes } = await employerApi.get(`/jobs/${jobId}/hot-upgrade-quote`);
      const q = quoteRes?.data;
      if (!q) {
        setError('Could not calculate Hot Job upgrade quote.');
        return;
      }
      const confirmed = window.confirm(
        `Upgrade "${q.jobTitle}" to Hot Job?\n\n` +
          `Original Normal Job Price: ${formatINR(q.normalJobFullPriceINR)}\n` +
          `Hot Job Full Price: ${formatINR(q.hotJobFullPriceINR)}\n` +
          `Remaining Validity: ${q.remainingValidityDays} / ${q.totalValidityDays} days\n` +
          `Unused Normal Job Credit: ${formatINR(q.unusedNormalValueINR)}\n` +
          `Final Payable Upgrade Amount: ${formatINR(q.upgradeAmountINR)}\n\n` +
          `Note: Job expiry date will NOT restart.`
      );
      if (!confirmed) return;

      const { data: cfgRes } = await employerApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setError('Razorpay is not configured yet on the server.');
        return;
      }

      const { data: orderRes } = await employerApi.post(`/jobs/${jobId}/hot-upgrade-order`, {
        hotJobPackageId: q.hotJobPackageId,
      });
      const order = orderRes?.data;
      if (!order?.id) {
        setError('Could not create Razorpay upgrade order.');
        return;
      }

      const RazorpayCtor = (window as unknown as { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } }).Razorpay;
      if (!RazorpayCtor) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load Razorpay Checkout'));
          document.body.appendChild(s);
        });
      }
      const Rzp = (window as unknown as { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } }).Razorpay;
      if (!Rzp) {
        setError('Could not load Razorpay Checkout.');
        return;
      }

      const rzp = new Rzp({
        key: keyId,
        amount: order.amount || Math.round(q.upgradeAmountINR * 100),
        currency: 'INR',
        name: 'ESSPROUT',
        description: `Hot Job Upgrade (${q.remainingValidityDays} days remaining)`,
        order_id: order.id,
        handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            await employerApi.post('/payments/verify', {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setFeedback('Job successfully upgraded to Hot Job for its remaining validity.');
            load();
          } catch (verifyErr: any) {
            setError(verifyErr?.response?.data?.message || 'Payment verification failed. Job remains a Normal Job.');
          }
        },
        modal: {
          ondismiss: () => {
            setError('Payment cancelled. Job remains a Normal Job.');
          },
        },
      });
      rzp.open();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to initiate Hot Job upgrade.');
    }
  };

  const handleDecision = async (
    jobId: string,
    action: 'submit' | 'approve' | 'publish' | 'reject' | 'pause' | 'close',
    approveOnly = false
  ) => {
    const reason =
      action === 'reject'
        ? window.prompt('Rejection remarks (required):') || 'Changes requested'
        : ['approve', 'publish'].includes(action)
          ? window.prompt('Approval remarks (optional):') || undefined
          : undefined;
    try {
      await employerApi.patch(`/jobs/${jobId}/decision`, { action, reason, approveOnly });
      setFeedback(`Vacancy updated (${action}${approveOnly ? ' only' : ''}).`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || `Failed to ${action} vacancy.`);
    }
  };

  const visibleJobs = approvalsOnly
    ? jobs.filter((j) => ['pending_approval', 'approved', 'rejected'].includes(j.status))
    : jobs;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold">
            {approvalsOnly ? 'Vacancy Approvals Queue' : 'Branch Vacancies & Approval Workflow'}
          </h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            {approvalsOnly
              ? 'Review HR-submitted vacancies, add remarks, approve, reject, or publish.'
              : 'Create branch-linked vacancies, submit for HR Manager approval, and publish approved openings.'}
          </p>
        </div>
        {!approvalsOnly && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
          >
            + Add Job
          </button>
        )}
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

      {!approvalsOnly && (showCreateModal || editingJob) && (
        <VacancyWizardModal
          branches={branches}
          canApprove={canApprove}
          initialJob={editingJob}
          onClose={() => {
            setShowCreateModal(false);
            setEditingJob(null);
          }}
          onSaved={(msg) => {
            setFeedback(msg);
            load();
          }}
          onError={(msg) => setError(msg)}
        />
      )}

      {visibleJobs.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <p className="text-xs text-[#5C6460]">No vacancies found for your branch scope.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleJobs.map((j) => (
            <div key={j._id} className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#151515]">{j.title}</p>
                  {j.branchId?.name && (
                    <span className="shrink-0 rounded-full bg-[#EAEFF5] px-2 py-0.5 text-[11px] font-medium text-[#1F3048]">
                      {j.branchId.name}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[#5C6460]">
                  {j.category} • {j.location} • {j.workMode}
                </p>
                <p className="mt-1 text-xs text-[#5C6460]">
                  Status: <strong className="capitalize text-[#151515]">{j.status.replace('_', ' ')}</strong>
                  {j.createdBy?.fullName ? ` • By ${j.createdBy.fullName}` : ''}
                </p>
                {(j.approvalRemarks || j.rejectionReason) && (
                  <p className="mt-1 text-xs text-[#5C6460]">
                    {j.approvalRemarks ? `Remarks: "${j.approvalRemarks}"` : `Reason: "${j.rejectionReason}"`}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[#E2E6E3] pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedJob(j)}
                  className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-[#151515] hover:border-[#2C4364]"
                >
                  View Details
                </button>
                {!approvalsOnly && (
                  <button
                    type="button"
                    onClick={() => setEditingJob(j)}
                    className="rounded-lg border border-[#2C4364] px-3 py-1 text-[#2C4364] hover:bg-[#EAEFF5]"
                  >
                    Edit
                  </button>
                )}
                {['draft', 'rejected'].includes(j.status) && (
                  <button onClick={() => handleSubmitForApproval(j._id)} className="rounded-lg border border-[#2C4364] px-3 py-1 text-[#2C4364]">
                    Submit for Approval
                  </button>
                )}
                {isCompanyOwner && j.status === 'published' && j.classification === 'normal' && (
                  <button
                    type="button"
                    onClick={() => handleHotPayment(j._id)}
                    className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-white hover:bg-amber-600"
                  >
                    Upgrade to Hot Job
                  </button>
                )}
                {isCompanyOwner && j.classification === 'hot' && j.hotJobPaymentStatus !== 'paid' && j.hotJobPaymentStatus !== 'refunded' && (
                  <button
                    type="button"
                    onClick={() => handleHotPayment(j._id)}
                    className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-white hover:bg-amber-600"
                  >
                    Pay {j.hotJobAmountINR ? formatINR(j.hotJobAmountINR) : 'Hot Job'}
                  </button>
                )}
                {canApprove && j.status === 'pending_approval' && (
                  <>
                    <button onClick={() => handleDecision(j._id, 'approve', false)} className="rounded-lg bg-[#2C4364] px-3 py-1 text-white">
                      Approve &amp; Publish
                    </button>
                    <button onClick={() => handleDecision(j._id, 'reject')} className="rounded-lg border border-red-300 px-3 py-1 text-red-700">
                      Reject
                    </button>
                  </>
                )}
                {canApprove && ['approved', 'paused'].includes(j.status) && (
                  <button onClick={() => handleDecision(j._id, 'publish')} className="rounded-lg bg-[#2C4364] px-3 py-1 text-white">
                    Publish
                  </button>
                )}
                {canApprove && j.status === 'published' && (
                  <button onClick={() => handleDecision(j._id, 'pause')} className="rounded-lg border border-[#E2E6E3] px-3 py-1">
                    Pause
                  </button>
                )}
                {canApprove && ['published', 'paused', 'approved'].includes(j.status) && (
                  <button onClick={() => handleDecision(j._id, 'close')} className="rounded-lg border border-[#E2E6E3] px-3 py-1">
                    Close
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E6E3] pb-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#151515]">{selectedJob.title}</h2>
                <p className="text-xs text-[#5C6460]">
                  {selectedJob.category}{selectedJob.department ? ` • ${selectedJob.department}` : ''} • {selectedJob.jobType} • {selectedJob.workMode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div><strong>Branch:</strong> {selectedJob.branchId?.name || '—'}</div>
              <div><strong>Status:</strong> <span className="capitalize">{selectedJob.status?.replace('_', ' ')}</span></div>
              <div><strong>Listing Type:</strong> {selectedJob.classification === 'hot' ? 'Hot Job (Sponsored)' : 'Normal Job (Free)'}</div>
              <div><strong>Openings:</strong> {selectedJob.vacancies ?? 1}</div>
              <div><strong>Location:</strong> {selectedJob.locationDetails?.city || selectedJob.location}{selectedJob.locationDetails?.state ? `, ${selectedJob.locationDetails.state}` : ''}{selectedJob.locationDetails?.pincode ? ` - ${selectedJob.locationDetails.pincode}` : ''}</div>
              {selectedJob.locationDetails?.area && <div><strong>Area:</strong> {selectedJob.locationDetails.area}</div>}
              {selectedJob.locationDetails?.workAddress && <div className="sm:col-span-2"><strong>Work Address:</strong> {selectedJob.locationDetails.workAddress}</div>}
              <div><strong>Experience:</strong> {selectedJob.experienceMin}–{selectedJob.experienceMax} yrs</div>
              <div><strong>Qualification:</strong> {selectedJob.qualification}{selectedJob.preferredQualification ? ` (Preferred: ${selectedJob.preferredQualification})` : ''}</div>
              <div><strong>Salary:</strong> {selectedJob.salaryMin ? `${formatINR(selectedJob.salaryMin)} – ${formatINR(selectedJob.salaryMax || 0)} (${selectedJob.salaryPeriod || 'Annual'}, ${selectedJob.salaryType || 'Fixed'})` : 'Not disclosed'}</div>
              {selectedJob.incentives && <div><strong>Incentives:</strong> {selectedJob.incentives}</div>}
              {isCompanyOwner && selectedJob.classification === 'hot' && (
                <div><strong>Hot Job Payment:</strong> <span className="capitalize">{selectedJob.hotJobPaymentStatus || 'pending'}</span></div>
              )}
              <div className="sm:col-span-2"><strong>Required Skills:</strong> {(selectedJob.skills ?? []).join(', ') || '—'}</div>
              {selectedJob.preferredSkills?.length > 0 && <div className="sm:col-span-2"><strong>Preferred Skills:</strong> {selectedJob.preferredSkills.join(', ')}</div>}
              {selectedJob.languages?.length > 0 && <div><strong>Languages:</strong> {selectedJob.languages.join(', ')}</div>}
              {selectedJob.ageCriteria && <div><strong>Age Criteria:</strong> {selectedJob.ageCriteria}</div>}
              {selectedJob.certifications?.length > 0 && <div className="sm:col-span-2"><strong>Certifications:</strong> {selectedJob.certifications.join(', ')}</div>}
              {selectedJob.benefits?.length > 0 && (
                <div className="sm:col-span-2"><strong>Benefits:</strong> {selectedJob.benefits.join(', ')}</div>
              )}
              <div className="sm:col-span-2"><strong>Description:</strong> {selectedJob.description}</div>
              {selectedJob.responsibilities?.length > 0 && <div className="sm:col-span-2"><strong>Responsibilities:</strong> {selectedJob.responsibilities.join(', ')}</div>}
              {selectedJob.dailyActivities && <div className="sm:col-span-2"><strong>Daily Activities:</strong> {selectedJob.dailyActivities}</div>}
              {selectedJob.softSkills?.length > 0 && <div className="sm:col-span-2"><strong>Soft Skills:</strong> {selectedJob.softSkills.join(', ')}</div>}
              {selectedJob.toolsAndTech?.length > 0 && <div className="sm:col-span-2"><strong>Tools &amp; Tech:</strong> {selectedJob.toolsAndTech.join(', ')}</div>}
              {selectedJob.additionalRequirements && <div className="sm:col-span-2"><strong>Additional Requirements:</strong> {selectedJob.additionalRequirements}</div>}
              {selectedJob.applicationDeadline && <div><strong>Application Deadline:</strong> {String(selectedJob.applicationDeadline).slice(0, 10)}</div>}
              {selectedJob.expectedJoiningDate && <div><strong>Expected Joining:</strong> {String(selectedJob.expectedJoiningDate).slice(0, 10)}</div>}
              <div><strong>Resume Required:</strong> {selectedJob.resumeRequired === false ? 'No' : 'Yes'}</div>
              {selectedJob.additionalDocuments && <div><strong>Additional Documents:</strong> {selectedJob.additionalDocuments}</div>}
              {selectedJob.applicationInstructions && <div className="sm:col-span-2"><strong>Application Instructions:</strong> {selectedJob.applicationInstructions}</div>}
              <div><strong>Interview Mode:</strong> {selectedJob.interviewMode || 'Online'} ({selectedJob.interviewRoundsCount ?? 2} rounds)</div>
              {selectedJob.interviewLocation && <div><strong>Interview Location:</strong> {selectedJob.interviewLocation}</div>}
              {selectedJob.preferredInterviewProcess && <div className="sm:col-span-2"><strong>Interview Process:</strong> {selectedJob.preferredInterviewProcess}</div>}
              {selectedJob.interviewInstructions && <div className="sm:col-span-2"><strong>Interview Instructions:</strong> {selectedJob.interviewInstructions}</div>}
              <div><strong>Created By:</strong> {selectedJob.createdBy?.fullName || '—'}</div>
              {selectedJob.approvalRemarks && (
                <div className="sm:col-span-2"><strong>Remarks:</strong> {selectedJob.approvalRemarks}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ApplicationsView() {
  const [apps, setApps] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingJob, setEditingJob] = useState<any>(null);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  const load = () => {
    employerApi
      .get('/applications/company')
      .then((res) => setApps(res.data?.data ?? []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load applications.'));
  };

  useEffect(() => {
    load();
  }, []);

  const viewCandidate = async (appId: string) => {
    try {
      const { data } = await employerApi.get(`/applications/${appId}/candidate-profile`);
      setSelected(data.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not load candidate profile.');
    }
  };

  const updateStatus = async (appId: string, status: 'shortlisted' | 'rejected' | 'selected') => {
    const reason = window.prompt(`Notes / feedback for ${status}:`) || `Marked ${status}`;
    try {
      await employerApi.patch(`/applications/${appId}/status`, { status, reason });
      setFeedback(`Applicant marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update application status.');
    }
  };

  const [schedulingApp, setSchedulingApp] = useState<any>(null);
  const [scheduleForm, setScheduleForm] = useState({
    scheduledAt: '',
    mode: 'online' as 'online' | 'in_person' | 'phone',
    venue: '',
    meetingLink: '',
    interviewerName: '',
  });

  const openScheduleModal = (app: any) => {
    const defaultDate = new Date(Date.now() + 86400000);
    const localIso = new Date(defaultDate.getTime() - defaultDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setScheduleForm({
      scheduledAt: localIso,
      mode: 'online',
      venue: '',
      meetingLink: '',
      interviewerName: '',
    });
    setSchedulingApp(app);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingApp || !scheduleForm.scheduledAt) return;
    setError('');
    try {
      await employerApi.post('/interviews', {
        applicationId: schedulingApp._id,
        scheduledAt: new Date(scheduleForm.scheduledAt).toISOString(),
        mode: scheduleForm.mode,
        venue: scheduleForm.venue || undefined,
        meetingLink: scheduleForm.meetingLink || undefined,
        interviewerName: scheduleForm.interviewerName || undefined,
      });
      setFeedback('Interview scheduled.');
      setSchedulingApp(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to schedule interview.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Candidate Applications</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        {apps.length === 0 ? (
          <p className="text-xs text-[#5C6460]">No applications received yet.</p>
        ) : (
          apps.map((a) => (
            <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6E3] pb-3 last:border-0">
              <div>
                <p className="font-semibold">{a.candidateId?.fullName} — {a.jobId?.title}</p>
                <p className="text-xs text-[#5C6460]">Status: <strong className="capitalize">{a.status.replace('_', ' ')}</strong></p>
              </div>
              <div className="space-x-2 text-xs">
                <button onClick={() => viewCandidate(a._id)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Profile &amp; Resume</button>
                {a.status === 'selected' ? (
                  <span className="inline-block rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    Selected
                  </span>
                ) : a.status === 'rejected' ? (
                  <span className="inline-block rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700">
                    Rejected
                  </span>
                ) : (
                  <>
                    <button onClick={() => updateStatus(a._id, 'shortlisted')} className="rounded-lg border border-[#2C4364] px-2.5 py-1 text-[#2C4364]">Shortlist</button>
                    <button onClick={() => openScheduleModal(a)} className="rounded-lg border border-[#E2E6E3] px-2.5 py-1">Schedule Interview</button>
                    <button onClick={() => updateStatus(a._id, 'selected')} className="rounded-lg bg-[#2C4364] px-2.5 py-1 text-white">Select</button>
                    <button onClick={() => updateStatus(a._id, 'rejected')} className="rounded-lg border border-red-300 px-2.5 py-1 text-red-700">Reject</button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {schedulingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSchedulingApp(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#151515]">Schedule Interview</h2>
                <p className="mt-0.5 text-xs text-[#5C6460]">
                  {schedulingApp.candidateId?.fullName} — {schedulingApp.jobId?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSchedulingApp(null)}
                className="rounded-lg px-2 py-1 text-xs text-[#5C6460] hover:bg-[#F7F8F6]"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-3 text-xs">
              <div className="space-y-1">
                <label className="block font-medium text-[#5C6460]">Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduleForm.scheduledAt}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, scheduledAt: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-medium text-[#5C6460]">Interview Mode *</label>
                <select
                  value={scheduleForm.mode}
                  onChange={(e) =>
                    setScheduleForm({
                      ...scheduleForm,
                      mode: e.target.value as 'online' | 'in_person' | 'phone',
                    })
                  }
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                >
                  <option value="online">Online</option>
                  <option value="in_person">In Person</option>
                  <option value="phone">Phone</option>
                </select>
              </div>
              {scheduleForm.mode === 'online' ? (
                <div className="space-y-1">
                  <label className="block font-medium text-[#5C6460]">Meeting Link (optional)</label>
                  <input
                    type="url"
                    placeholder="https://meet.google.com/..."
                    value={scheduleForm.meetingLink}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, meetingLink: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                </div>
              ) : scheduleForm.mode === 'in_person' ? (
                <div className="space-y-1">
                  <label className="block font-medium text-[#5C6460]">Venue / Address (optional)</label>
                  <input
                    placeholder="Office address"
                    value={scheduleForm.venue}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, venue: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                  />
                </div>
              ) : null}
              <div className="space-y-1">
                <label className="block font-medium text-[#5C6460]">Interviewer Name (optional)</label>
                <input
                  placeholder="e.g. HR Manager"
                  value={scheduleForm.interviewerName}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, interviewerName: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSchedulingApp(null)}
                  className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2C4364] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
                >
                  Confirm Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6 space-y-4 text-xs">
          <div className="flex items-start justify-between border-b border-[#E2E6E3] pb-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#151515]">
                {selected.application?.candidateId?.fullName || 'Candidate'}
              </h2>
              <p className="mt-0.5 text-[#5C6460]">
                {selected.application?.candidateId?.email || '—'}
                {selected.application?.candidateId?.phone
                  ? ` • ${selected.application.candidateId.phone}`
                  : ''}
              </p>
            </div>
            <button onClick={() => setSelected(null)} className="rounded-lg border border-[#E2E6E3] px-3 py-1 text-[#5C6460] hover:text-[#151515]">
              Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><span className="text-[#5C6460]">Headline:</span> <span className="font-semibold">{selected.profile?.headline || '—'}</span></div>
            <div><span className="text-[#5C6460]">Qualification:</span> <span className="font-semibold">{selected.profile?.qualification || '—'}</span></div>
            <div><span className="text-[#5C6460]">Experience:</span> <span className="font-semibold">{selected.profile?.experienceYears ?? 0} yrs</span></div>
            <div><span className="text-[#5C6460]">Current City:</span> <span className="font-semibold">{selected.profile?.currentCity || '—'}</span></div>
            <div><span className="text-[#5C6460]">Preferred Locations:</span> <span className="font-semibold">{(selected.profile?.preferredLocations ?? []).join(', ') || '—'}</span></div>
            <div><span className="text-[#5C6460]">Expected CTC:</span> <span className="font-semibold">{selected.profile?.expectedSalaryINR ? `₹${selected.profile.expectedSalaryINR}` : '—'}</span></div>
            <div><span className="text-[#5C6460]">Notice Period:</span> <span className="font-semibold">{selected.profile?.noticePeriodDays != null ? `${selected.profile.noticePeriodDays} days` : '—'}</span></div>
            <div><span className="text-[#5C6460]">Languages:</span> <span className="font-semibold">{(selected.profile?.languages ?? []).join(', ') || '—'}</span></div>
          </div>

          <div>
            <p className="font-semibold text-[#151515]">Skills</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(selected.profile?.skills ?? []).length > 0 ? (
                selected.profile.skills.map((skill: string) => (
                  <span key={skill} className="rounded-full bg-[#EAEFF5] px-2.5 py-0.5 text-[11px] font-medium text-[#2C4364]">
                    {skill}
                  </span>
                ))
              ) : (
                <span className="text-[#5C6460]">—</span>
              )}
            </div>
          </div>

          {(selected.profile?.education ?? []).length > 0 && (
            <div>
              <p className="font-semibold text-[#151515]">Education</p>
              <div className="mt-1 space-y-1">
                {selected.profile.education.map((ed: any, idx: number) => (
                  <p key={idx} className="text-[#5C6460]">
                    <span className="font-medium text-[#151515]">{ed.degree}</span> — {ed.institution}
                    {ed.year ? ` (${ed.year})` : ''}
                  </p>
                ))}
              </div>
            </div>
          )}

          {(selected.profile?.experience ?? []).length > 0 && (
            <div>
              <p className="font-semibold text-[#151515]">Work Experience</p>
              <div className="mt-1 space-y-1">
                {selected.profile.experience.map((ex: any, idx: number) => (
                  <p key={idx} className="text-[#5C6460]">
                    <span className="font-medium text-[#151515]">{ex.role || ex.title}</span> at {ex.company}
                    {ex.duration ? ` (${ex.duration})` : ''}
                  </p>
                ))}
              </div>
            </div>
          )}

          {selected.resumeSignedUrl?.url && (
            <div className="border-t border-[#E2E6E3] pt-3">
              <button
                type="button"
                onClick={async () => {
                  const rawUrl = String(selected.resumeSignedUrl.url || '').trim();
                  if (!rawUrl) return;
                  if (/^https?:\/\//i.test(rawUrl) || /^data:/i.test(rawUrl) || /^blob:/i.test(rawUrl)) {
                    const a = document.createElement('a');
                    a.href = rawUrl;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    a.download = selected.resumeSignedUrl?.fileName || 'resume.pdf';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    return;
                  }
                  try {
                    const requestUrl = rawUrl.startsWith('/api/v1/')
                      ? rawUrl.slice('/api/v1'.length)
                      : rawUrl;
                    const res = await employerApi.get(requestUrl, { responseType: 'blob' });
                    const blobUrl = URL.createObjectURL(res.data);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = selected.resumeSignedUrl?.fileName || 'resume.pdf';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(blobUrl);
                  } catch {
                    setError('Unable to download resume. Please try again.');
                  }
                }}
                className="inline-block rounded-lg bg-[#2C4364] px-4 py-2 font-semibold text-white hover:bg-[#1F3048]"
              >
                Download Resume
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function InterviewsOutcomesView() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [placements, setPlacements] = useState<any[]>([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingJob, setEditingJob] = useState<any>(null);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  const load = () => {
    Promise.allSettled([
      employerApi.get('/interviews/company'),
      employerApi.get('/offers/company'),
      employerApi.get('/placements'),
    ]).then(([i, o, p]) => {
      if (i.status === 'fulfilled') setInterviews(i.value.data?.data ?? []);
      if (o.status === 'fulfilled') setOffers(o.value.data?.data ?? []);
      if (p.status === 'fulfilled') setPlacements(p.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const updateInterview = async (id: string, status: 'completed' | 'rescheduled' | 'cancelled') => {
    setError('');
    try {
      await employerApi.patch(`/interviews/${id}`, {
        status,
        ...(status === 'rescheduled' ? { scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString() } : {}),
      });
      setFeedback(`Interview marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update interview.');
    }
  };

  const remindInterview = async (id: string) => {
    try {
      await employerApi.post(`/interviews/${id}/remind`);
      setFeedback('Reminder sent to candidate.');
    } catch {
      setError('Could not send reminder.');
    }
  };

  const verifyJoining = async (placementId: string) => {
    const evidence = window.prompt('Enter joining verification evidence / HR confirmation:');
    if (!evidence) return;
    try {
      await employerApi.patch(`/placements/${placementId}/verify-joining`, { evidence });
      setFeedback('Joining verified.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to verify joining.');
    }
  };

  const closePlacement = async (placementId: string) => {
    try {
      await employerApi.patch(`/placements/${placementId}/close`);
      setFeedback('Placement closed.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Placement closure blocked until candidate & employer verification are complete.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-serif text-2xl font-bold">Interviews, Offers &amp; Placements</h1>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Interviews ({interviews.length})</h2>
          <div className="mt-3 space-y-3 text-xs">
            {interviews.map((i) => (
              <div key={i._id} className="space-y-1.5 border-b border-[#E2E6E3] pb-2">
                <p className="font-semibold">{i.candidateId?.fullName} ({i.jobId?.title || i.requirementId?.title})</p>
                <p className="text-[#5C6460]">{formatDateTimeIST(i.scheduledAt)} • {i.status}</p>
                {i.status === 'completed' || i.status === 'cancelled' ? (
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                      i.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {i.status}
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => remindInterview(i._id)} className="rounded border px-2 py-0.5">Remind</button>
                    <button onClick={() => updateInterview(i._id, 'completed')} className="rounded border border-[#2C4364] px-2 py-0.5 text-[#2C4364]">Complete</button>
                    <button onClick={() => updateInterview(i._id, 'rescheduled')} className="rounded border px-2 py-0.5">Reschedule</button>
                    <button onClick={() => updateInterview(i._id, 'cancelled')} className="rounded border border-red-300 px-2 py-0.5 text-red-700">Cancel</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Offers ({offers.length})</h2>
          <p className="mt-0.5 text-[11px] text-[#5C6460]">
            Job offers extended to candidates after selection.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            {offers.length === 0 ? (
              <p className="rounded-xl bg-[#F7F8F6] px-3 py-4 text-center text-[#5C6460]">
                No offers extended yet. Offers appear here once issued to a selected candidate.
              </p>
            ) : (
              offers.map((o) => (
                <div key={o._id} className="border-b border-[#E2E6E3] pb-1.5">
                  <p className="font-semibold">{formatINR(o.offeredCTCINR)}</p>
                  <p className="text-[#5C6460]">Status: {o.status}</p>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Placements ({placements.length})</h2>
          <p className="mt-0.5 text-[11px] text-[#5C6460]">
            Confirmed hires and onboarding status for accepted offers.
          </p>
          <div className="mt-3 space-y-3 text-xs">
            {placements.length === 0 ? (
              <p className="rounded-xl bg-[#F7F8F6] px-3 py-4 text-center text-[#5C6460]">
                No placements confirmed yet. Placements appear here once a candidate accepts an offer.
              </p>
            ) : (
              placements.map((p) => (
              <div key={p._id} className="space-y-1.5 border-b border-[#E2E6E3] pb-2">
                <p className="font-semibold">{p.candidateId?.fullName || 'Candidate'}</p>
                <p className="text-[#5C6460]">Status: {p.status}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => verifyJoining(p._id)} className="rounded border border-[#2C4364] px-2 py-0.5 text-[#2C4364]">Verify Joining</button>
                  <button onClick={() => closePlacement(p._id)} className="rounded bg-[#2C4364] px-2 py-0.5 text-white">Close</button>
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ManagedRequestsView() {
  const [requests, setRequests] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [form, setForm] = useState({
    jobTitle: '',
    headcount: 1,
    description: '',
    skillsText: '',
    qualifications: 'B.Tech',
    location: 'Bengaluru',
    workMode: 'On-site',
    priority: 'medium',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingJob, setEditingJob] = useState<any>(null);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  const load = () => {
    Promise.all([
      employerApi.get('/companies/recruitment-requests'),
      employerApi.get('/companies/managed-submissions'),
    ])
      .then(([r, s]) => {
        setRequests(r.data?.data ?? []);
        setSubmissions(s.data?.data ?? []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await employerApi.post('/companies/recruitment-requests', {
        ...form,
        headcount: Number(form.headcount),
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setFeedback('Managed recruitment request submitted.');
      setForm({ ...form, jobTitle: '', description: '', skillsText: '' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit request.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold">Managed Recruitment Requests</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Request dedicated hiring support from Essprout&apos;s recruitment team (HR Managers &amp; recruiters) to source, screen, and submit qualified candidates for your job vacancies.
        </p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#2C4364]/30 bg-[#EAEFF5] p-3 text-xs text-[#1F3048]">{feedback}</div>}

      <form onSubmit={submitRequest} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3 sm:items-end">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Job Title *</label>
          <input required placeholder="Job Title" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Number of Openings *</label>
          <input required type="number" min={1} placeholder="Headcount" value={form.headcount} onChange={(e) => setForm({ ...form, headcount: Number(e.target.value) })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Location *</label>
          <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Required Skills *</label>
          <input required placeholder="Skills (comma separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Qualifications *</label>
          <input required placeholder="Qualifications" value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-[#5C6460]">Priority</label>
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm">
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="block text-xs font-medium text-[#5C6460]">Requirement Description *</label>
          <textarea required rows={2} placeholder="Requirement description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-[#2C4364] px-4 py-2.5 text-xs font-semibold text-white">Submit Request</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">My Requests ({requests.length})</h2>
          <p className="mt-0.5 text-[11px] text-[#5C6460]">
            Track hiring requests sent to Essprout&apos;s recruitment team and their invoice status.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            {requests.length === 0 ? (
              <p className="rounded-xl bg-[#F7F8F6] px-3 py-4 text-center text-[#5C6460]">
                No managed requests submitted yet. Use the form above to request dedicated sourcing support.
              </p>
            ) : (
              requests.map((r) => (
                <div key={r._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>{r.jobTitle} (x{r.headcount})</span>
                  <span className="capitalize font-semibold">{r.status.replace('_', ' ')} • Invoice: {r.invoiceStatus}</span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
          <h2 className="font-serif text-lg font-bold">Authorized Candidate Submissions ({submissions.length})</h2>
          <p className="mt-0.5 text-[11px] text-[#5C6460]">
            Pre-screened candidates shortlisted and submitted by Essprout for your approved requests.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            {submissions.length === 0 ? (
              <p className="rounded-xl bg-[#F7F8F6] px-3 py-4 text-center text-[#5C6460]">
                No candidate submissions yet. Shortlisted candidates will appear here once Essprout shares them.
              </p>
            ) : (
              submissions.map((s) => (
                <div key={s._id} className="flex justify-between border-b border-[#E2E6E3] pb-1.5">
                  <span>{s.candidateId?.fullName} — {s.requirementId?.title}</span>
                  <span className="capitalize font-semibold text-[#1F3048]">{s.stage}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
