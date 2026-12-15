import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { JobModel } from '../database/models/Job.js';

let mongod: MongoMemoryServer;
const app = createApp();

async function loginAs(email: string, password: string) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

describe('Final Branch-Wise Job Vacancy & Recruitment Workflow', () => {
  let owner1Token: string;
  let owner2Token: string;
  let managerAToken: string;
  let managerBToken: string;
  let hrAToken: string;
  let hrBToken: string;
  let candidateToken: string;

  let company1Id: string;
  let branchAId: string;
  let branchBId: string;
  let managerAId: string;
  let managerBId: string;

  let hrSubmittedJobId: string;
  let rejectedJobId: string;
  let managerDirectJobId: string;
  let applicationId: string;
  let interviewId: string;
  let offerId: string;
  let placementId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    // Company 1 (approved) + Owner 1
    const owner1 = await UserModel.create({
      fullName: 'Company One Owner',
      email: 'owner1@branchtest.com',
      phone: '+919900000101',
      passwordHash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
      acceptedTerms: true,
    });
    const company1 = await CompanyModel.create({
      name: 'Apex Tech India',
      ownerId: owner1._id,
      email: 'contact@apextech.in',
      phone: '+919900000101',
      industry: 'Technology',
      location: 'Bengaluru',
      verificationStatus: 'approved',
    });
    owner1.companyId = company1._id;
    await owner1.save();
    company1Id = company1.id;

    // Company 2 (approved) + Owner 2 for cross-company isolation
    const owner2 = await UserModel.create({
      fullName: 'Company Two Owner',
      email: 'owner2@branchtest.com',
      phone: '+919900000102',
      passwordHash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
      acceptedTerms: true,
    });
    const company2 = await CompanyModel.create({
      name: 'Zenith Corp India',
      ownerId: owner2._id,
      email: 'contact@zenithcorp.in',
      phone: '+919900000102',
      industry: 'Finance',
      location: 'Mumbai',
      verificationStatus: 'approved',
    });
    owner2.companyId = company2._id;
    await owner2.save();

    // Candidate
    await UserModel.create({
      fullName: 'Priya Candidate',
      email: 'priya@branchtest.com',
      phone: '+919900000103',
      passwordHash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
      acceptedTerms: true,
    });

    owner1Token = await loginAs('owner1@branchtest.com', 'TestPass123!');
    owner2Token = await loginAs('owner2@branchtest.com', 'TestPass123!');
    candidateToken = await loginAs('priya@branchtest.com', 'TestPass123!');
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('creates multiple branches and assigns different HR Managers and HR staff', async () => {
    const b1 = await request(app)
      .post('/api/v1/companies/branches')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ name: 'Bengaluru Branch', code: 'BLR-01', location: 'Bengaluru' });
    expect(b1.status).toBe(201);
    branchAId = b1.body.data._id;

    const b2 = await request(app)
      .post('/api/v1/companies/branches')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ name: 'Pune Branch', code: 'PUN-01', location: 'Pune' });
    expect(b2.status).toBe(201);
    branchBId = b2.body.data._id;

    // Add HR Manager A & B
    const mA = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        fullName: 'Manager A',
        email: 'managera@branchtest.com',
        phone: '+919900000201',
        password: 'Password123!',
        role: 'recruitment_manager',
        assignedBranchIds: [branchAId],
      });
    expect(mA.status).toBe(201);
    managerAId = mA.body.data.id;

    const mB = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        fullName: 'Manager B',
        email: 'managerb@branchtest.com',
        phone: '+919900000202',
        password: 'Password123!',
        role: 'recruitment_manager',
        assignedBranchIds: [branchBId],
      });
    expect(mB.status).toBe(201);
    managerBId = mB.body.data.id;

    // Assign managers on branch records
    const assignA = await request(app)
      .patch(`/api/v1/companies/branches/${branchAId}/assign-manager`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ hrManagerId: managerAId });
    expect(assignA.status).toBe(200);

    const assignB = await request(app)
      .patch(`/api/v1/companies/branches/${branchBId}/assign-manager`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ hrManagerId: managerBId });
    expect(assignB.status).toBe(200);

    // Add HR A (Branch A) & HR B (Branch B)
    const hrA = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        fullName: 'HR Staff A',
        email: 'hra@branchtest.com',
        phone: '+919900000203',
        password: 'Password123!',
        role: 'employer_hr',
        branchId: branchAId,
      });
    expect(hrA.status).toBe(201);

    const hrB = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        fullName: 'HR Staff B',
        email: 'hrb@branchtest.com',
        phone: '+919900000204',
        password: 'Password123!',
        role: 'employer_hr',
        branchId: branchBId,
      });
    expect(hrB.status).toBe(201);

    managerAToken = await loginAs('managera@branchtest.com', 'Password123!');
    managerBToken = await loginAs('managerb@branchtest.com', 'Password123!');
    hrAToken = await loginAs('hra@branchtest.com', 'Password123!');
    hrBToken = await loginAs('hrb@branchtest.com', 'Password123!');

    // Verify Manager A only sees Branch A
    const mABranches = await request(app)
      .get('/api/v1/companies/branches')
      .set('Authorization', `Bearer ${managerAToken}`);
    expect(mABranches.status).toBe(200);
    expect(mABranches.body.data).toHaveLength(1);
    expect(mABranches.body.data[0]._id).toBe(branchAId);
  });

  it('enforces vacancy approval workflow and prevents unapproved publication', async () => {
    const basePayload = {
      category: 'Engineering',
      description: 'Build scalable TypeScript services and React frontends for Essprout.',
      skills: ['TypeScript', 'React', 'Node.js'],
      qualification: 'B.Tech',
      experienceMin: 2,
      experienceMax: 5,
      salaryMin: 800000,
      salaryMax: 1500000,
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'Hybrid',
    };

    // HR A cannot publish directly
    const hrDirectPublish = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ ...basePayload, title: 'Blocked Direct Publish', branchId: branchAId, status: 'published' });
    expect(hrDirectPublish.status).toBe(403);

    // HR A cannot create vacancy in Branch B
    const hrCrossBranch = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ ...basePayload, title: 'Cross Branch Attempt', branchId: branchBId, status: 'draft' });
    expect(hrCrossBranch.status).toBe(403);

    // HR A creates a draft in Branch A
    const draftRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ ...basePayload, title: 'Backend Engineer BLR', branchId: branchAId, status: 'draft' });
    expect(draftRes.status).toBe(201);
    hrSubmittedJobId = draftRes.body.data._id;

    // Cannot publish unapproved draft
    const publishDraftFail = await request(app)
      .patch(`/api/v1/jobs/${hrSubmittedJobId}/decision`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ action: 'publish' });
    expect(publishDraftFail.status).toBe(400);

    // HR A submits draft for approval
    const submitRes = await request(app)
      .patch(`/api/v1/jobs/${hrSubmittedJobId}/submit`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ remarks: 'Ready for review' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('pending_approval');

    // Manager B cannot approve Branch A vacancy
    const crossManagerApprove = await request(app)
      .patch(`/api/v1/jobs/${hrSubmittedJobId}/decision`)
      .set('Authorization', `Bearer ${managerBToken}`)
      .send({ action: 'approve', approveOnly: true });
    expect(crossManagerApprove.status).toBe(403);

    // Manager A approves (approveOnly: true) with remarks
    const approveRes = await request(app)
      .patch(`/api/v1/jobs/${hrSubmittedJobId}/decision`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ action: 'approve', approveOnly: true, reason: 'Approved for Q1 hiring' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');
    expect(approveRes.body.data.approvalRemarks).toBe('Approved for Q1 hiring');

    // Manager A publishes approved vacancy
    const publishRes = await request(app)
      .patch(`/api/v1/jobs/${hrSubmittedJobId}/decision`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ action: 'publish', reason: 'Going live' });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.status).toBe('published');
    expect(publishRes.body.data.statusHistory.length).toBeGreaterThanOrEqual(4);

    // HR A creates another vacancy and Manager A rejects it with remarks
    const rejCreate = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ ...basePayload, title: 'Unapproved Role', branchId: branchAId, status: 'pending_approval' });
    expect(rejCreate.status).toBe(201);
    rejectedJobId = rejCreate.body.data._id;

    const rejRes = await request(app)
      .patch(`/api/v1/jobs/${rejectedJobId}/decision`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ action: 'reject', reason: 'Budget freeze for this role' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.data.status).toBe('rejected');
    expect(rejRes.body.data.rejectionReason).toBe('Budget freeze for this role');

    // HR Manager A creates & publishes a vacancy directly for Branch A
    const mgrDirect = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ ...basePayload, title: 'Lead Architect BLR', branchId: branchAId, status: 'published' });
    expect(mgrDirect.status).toBe(201);
    expect(mgrDirect.body.data.status).toBe('published');
    managerDirectJobId = mgrDirect.body.data._id;
  });

  it('routes candidate applications to branch HR and enforces cross-branch & cross-company isolation', async () => {
    // Public job search only returns published jobs (not rejectedJobId)
    const publicJobs = await request(app).get('/api/v1/jobs');
    expect(publicJobs.status).toBe(200);
    const ids = publicJobs.body.data.map((j: any) => j._id);
    expect(ids).toContain(hrSubmittedJobId);
    expect(ids).toContain(managerDirectJobId);
    expect(ids).not.toContain(rejectedJobId);

    // Candidate applies to Branch A published vacancy
    const applyRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ jobId: hrSubmittedJobId, applicationConsent: true, coverNote: 'Excited to join Bengaluru branch!' });
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.data.branchId).toBe(branchAId);
    expect(applyRes.body.data.companyId).toBe(company1Id);
    applicationId = applyRes.body.data._id;

    // HR A & Manager A see the application
    const hrAApps = await request(app)
      .get('/api/v1/applications/company')
      .set('Authorization', `Bearer ${hrAToken}`);
    expect(hrAApps.status).toBe(200);
    expect(hrAApps.body.data.some((a: any) => a._id === applicationId)).toBe(true);

    const mgrAApps = await request(app)
      .get('/api/v1/applications/company')
      .set('Authorization', `Bearer ${managerAToken}`);
    expect(mgrAApps.status).toBe(200);
    expect(mgrAApps.body.data.some((a: any) => a._id === applicationId)).toBe(true);

    // HR B, Manager B, and Company 2 Owner do NOT see Branch A application
    for (const isolatedToken of [hrBToken, managerBToken, owner2Token]) {
      const listRes = await request(app)
        .get('/api/v1/applications/company')
        .set('Authorization', `Bearer ${isolatedToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(0);

      const profileRes = await request(app)
        .get(`/api/v1/applications/${applicationId}/candidate-profile`)
        .set('Authorization', `Bearer ${isolatedToken}`);
      expect(profileRes.status).toBe(403);

      const statusRes = await request(app)
        .patch(`/api/v1/applications/${applicationId}/status`)
        .set('Authorization', `Bearer ${isolatedToken}`)
        .send({ status: 'shortlisted', reason: 'Unauthorized attempt' });
      expect(statusRes.status).toBe(403);
    }
  });

  it('supports HR application shortlisting, interview scheduling, offer & joining verification with branch isolation', async () => {
    // HR A shortlists candidate
    const shortlistRes = await request(app)
      .patch(`/api/v1/applications/${applicationId}/status`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ status: 'shortlisted', reason: 'Strong TypeScript background' });
    expect(shortlistRes.status).toBe(200);

    // HR B cannot schedule interview for Branch A application
    const crossInterview = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${hrBToken}`)
      .send({
        applicationId,
        roundName: 'Technical Round',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        mode: 'online',
      });
    expect(crossInterview.status).toBe(403);

    // HR A schedules interview
    const intRes = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({
        applicationId,
        roundName: 'Technical Round 1',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        mode: 'online',
        meetingLink: 'https://meet.essprout.in/blr-r1',
      });
    expect(intRes.status).toBe(201);
    interviewId = intRes.body.data._id;

    // HR A completes interview with feedback
    const completeInt = await request(app)
      .patch(`/api/v1/interviews/${interviewId}`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ status: 'completed', feedback: 'Recommended for offer' });
    expect(completeInt.status).toBe(200);

    // HR A releases offer
    const offerRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({
        applicationId,
        offeredCTCINR: 1200000,
        joiningDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      });
    expect(offerRes.status).toBe(201);
    offerId = offerRes.body.data.offer._id;
    placementId = offerRes.body.data.placement._id;

    // Candidate accepts offer
    const acceptRes = await request(app)
      .patch(`/api/v1/offers/${offerId}/respond`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ decision: 'accepted' });
    expect(acceptRes.status).toBe(200);

    // HR B cannot verify joining for Branch A placement
    const crossVerify = await request(app)
      .patch(`/api/v1/placements/${placementId}/verify-joining`)
      .set('Authorization', `Bearer ${hrBToken}`)
      .send({ evidence: 'Unauthorized' });
    expect(crossVerify.status).toBe(403);

    // HR A verifies joining
    const verifyRes = await request(app)
      .patch(`/api/v1/placements/${placementId}/verify-joining`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ evidence: 'Signed joining form verified at BLR-01' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.status).toBe('joined_verified');

    // Employer overview shows both branches & HR managers
    const overviewRes = await request(app)
      .get('/api/v1/companies/overview')
      .set('Authorization', `Bearer ${owner1Token}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.branches).toHaveLength(2);

    // JobModel sanity check: all created jobs are linked to company1 and branchA
    const count = await JobModel.countDocuments({ companyId: company1Id, branchId: branchAId });
    expect(count).toBe(3);
  });
});
