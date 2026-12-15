import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { CandidateProfile } from '../database/models/CandidateProfile.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 3: Employer Portal Workflows & Company Data Isolation', () => {
  let adminToken = '';
  let ownerAToken = '';
  let ownerBToken = '';
  let candToken = '';
  let compAId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [admin, ownerA, ownerB, cand] = await UserModel.create([
      {
        fullName: 'Admin P3',
        email: 'admin.p3@essprout.com',
        phone: '+919800002001',
        passwordHash: pw,
        role: 'super_admin',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Owner A P3',
        email: 'ownera.p3@compa.com',
        phone: '+919800002002',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Owner B P3',
        email: 'ownerb.p3@compb.com',
        phone: '+919800002003',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Candidate P3',
        email: 'cand.p3@example.com',
        phone: '+919800002004',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
    ]);

    await CandidateProfile.create({
      userId: cand._id,
      headline: 'Full-Stack Developer',
      skills: ['React', 'Node.js'],
      experienceYears: 3,
    });

    const compB = await CompanyModel.create({
      name: 'Comp B',
      email: 'hr@compb.com',
      phone: '+919800002003',
      industry: 'IT',
      location: 'Mumbai',
      ownerId: ownerB._id,
      verificationStatus: 'approved',
    });
    ownerB.companyId = compB._id;
    await ownerB.save();

    adminToken = (await request(app).post('/api/v1/auth/login').send({ email: 'admin.p3@essprout.com', password: 'Password123!' })).body.data.accessToken;
    ownerAToken = (await request(app).post('/api/v1/auth/login').send({ email: 'ownera.p3@compa.com', password: 'Password123!' })).body.data.accessToken;
    ownerBToken = (await request(app).post('/api/v1/auth/login').send({ email: 'ownerb.p3@compb.com', password: 'Password123!' })).body.data.accessToken;
    candToken = (await request(app).post('/api/v1/auth/login').send({ email: 'cand.p3@example.com', password: 'Password123!' })).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('completes verification, HR user management, direct hiring, applicant profile access, managed requests & cross-company isolation', async () => {
    // 1. Owner A registers company & attaches verification doc
    const compRes = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Comp A Tech',
        email: 'hr@compa.com',
        phone: '9800002002',
        industry: 'IT & Software',
        location: 'Bengaluru',
      });
    expect(compRes.status).toBe(201);
    compAId = compRes.body.data._id;

    // Re-login to get companyId in token
    ownerAToken = (await request(app).post('/api/v1/auth/login').send({ email: 'ownera.p3@compa.com', password: 'Password123!' })).body.data.accessToken;

    const docRes = await request(app)
      .post('/api/v1/companies/documents')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ docType: 'gst', fileName: 'gst.pdf', s3Key: 'company_doc/gst.pdf' });
    expect(docRes.status).toBe(201);

    // 2. Unapproved company cannot publish jobs
    const draftJob = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        title: 'TypeScript Engineer',
        category: 'Engineering',
        description: 'Build full-stack TypeScript services and APIs.',
        skills: ['TypeScript'],
        experienceMin: 2,
        experienceMax: 5,
        qualification: 'B.Tech',
        location: 'Bengaluru',
        jobType: 'Full-Time',
      });
    expect(draftJob.status).toBe(201);
    const jobId = draftJob.body.data._id;

    const unapprovedPublish = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ action: 'approve' });
    expect(unapprovedPublish.status).toBe(403);

    // 3. Admin requests docs -> Owner resubmits -> Admin approves
    await request(app)
      .patch(`/api/v1/companies/${compAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'docs_requested', reason: 'Need PAN too' });

    const resubmit = await request(app)
      .post('/api/v1/companies/me/submit-verification')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.verificationStatus).toBe('pending');

    await request(app)
      .patch(`/api/v1/companies/${compAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reason: 'All docs verified' });

    // 4. Owner A adds HR user and toggles status
    const addHr = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        fullName: 'HR A',
        email: 'hra.p3@compa.com',
        phone: '9800002010',
        password: 'Password123!',
      });
    expect(addHr.status).toBe(201);
    const hrUserId = addHr.body.data.id;

    const deactivateHr = await request(app)
      .patch(`/api/v1/companies/hr-accounts/${hrUserId}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ isActive: false });
    expect(deactivateHr.status).toBe(200);
    expect(deactivateHr.body.data.isActive).toBe(false);

    // 5. Publish job -> Candidate applies -> Owner A views applicant profile -> Owner B blocked (403)
    const publishOk = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ action: 'approve' });
    expect(publishOk.status).toBe(200);

    const applyRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ jobId, applicationConsent: true });
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.data._id;

    const profileA = await request(app)
      .get(`/api/v1/applications/${appId}/candidate-profile`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(profileA.status).toBe(200);
    expect(profileA.body.data.profile.headline).toBe('Full-Stack Developer');

    const profileB = await request(app)
      .get(`/api/v1/applications/${appId}/candidate-profile`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(profileB.status).toBe(403);

    // 6. Managed Recruitment Request & Company Overview
    const reqRes = await request(app)
      .post('/api/v1/companies/recruitment-requests')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        jobTitle: 'Lead DevOps',
        headcount: 1,
        description: 'Manage AWS and Kubernetes infrastructure.',
        skills: ['AWS', 'Kubernetes'],
        qualifications: 'B.Tech',
        location: 'Bengaluru',
      });
    expect(reqRes.status).toBe(201);

    const overviewA = await request(app)
      .get('/api/v1/companies/overview')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(overviewA.status).toBe(200);
    expect(overviewA.body.data.activeVacancies).toBe(1);
    expect(overviewA.body.data.totalApplicants).toBe(1);
    expect(overviewA.body.data.managedRequestsCount).toBe(1);

    const overviewB = await request(app)
      .get('/api/v1/companies/overview')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(overviewB.status).toBe(200);
    expect(overviewB.body.data.totalApplicants).toBe(0);
    expect(overviewB.body.data.managedRequestsCount).toBe(0);
  });
});
