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
import { RecruitmentRequestModel } from '../database/models/RecruitmentRequest.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 2: Admin Website APIs (Overview, Users, Employers, Jobs, CRM, Finance, Broadcast)', () => {
  let adminToken = '';
  let ownerId = '';
  let companyId = '';
  let jobId = '';
  let reqId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [admin, owner, cand] = await UserModel.create([
      {
        fullName: 'Platform Admin',
        email: 'admin.p2@essprout.com',
        phone: '+919800001001',
        passwordHash: pw,
        role: 'admin',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Employer Owner',
        email: 'owner.p2@acme.com',
        phone: '+919800001002',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Candidate P2',
        email: 'cand.p2@example.com',
        phone: '+919800001003',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
    ]);
    ownerId = owner.id;

    const comp = await CompanyModel.create({
      name: 'Acme P2 Pvt Ltd',
      email: 'hr@acme.com',
      phone: '+919800001002',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'pending',
    });
    companyId = comp.id;
    owner.companyId = comp._id;
    await owner.save();

    const job = await JobModel.create({
      title: 'Senior React Engineer',
      category: 'Engineering',
      description: 'Build modern React applications for enterprise clients.',
      skills: ['React', 'TypeScript'],
      experienceMin: 3,
      experienceMax: 6,
      qualification: 'B.Tech',
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'On-site',
      companyId: comp._id,
      createdBy: owner._id,
      status: 'pending_approval',
    });
    jobId = job.id;

    const reqDoc = await RecruitmentRequestModel.create({
      companyId: comp._id,
      requestedBy: owner._id,
      jobTitle: 'Staff Backend Engineer',
      headcount: 2,
      description: 'Need 2 senior backend engineers for Bengaluru.',
      skills: ['Node.js', 'MongoDB'],
      qualifications: 'B.Tech',
      location: 'Bengaluru',
      status: 'submitted',
    });
    reqId = reqDoc.id;

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin.p2@essprout.com', password: 'Password123!' });
    adminToken = loginRes.body.data.accessToken;
    expect(cand.id).toBeTruthy();
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('serves real Admin overview metrics, user details, employer verification, job lifecycle, CRM requests, plans & broadcast', async () => {
    // 1. Overview
    const overview = await request(app)
      .get('/api/v1/admin/overview?location=Bengaluru')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.totalCandidates).toBeGreaterThanOrEqual(1);
    expect(overview.body.data.totalCompanies).toBeGreaterThanOrEqual(1);
    expect(overview.body.data.pendingJobApprovals).toBeGreaterThanOrEqual(1);

    // 2. User details & history
    const userDetails = await request(app)
      .get(`/api/v1/admin/users/${ownerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(userDetails.status).toBe(200);
    expect(userDetails.body.data.company.name).toBe('Acme P2 Pvt Ltd');

    // 3. Employer verification details (with authorisedUsers) & approval
    const compDetail = await request(app)
      .get(`/api/v1/admin/companies/${companyId}/verification`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(compDetail.status).toBe(200);
    expect(compDetail.body.data.authorisedUsers.length).toBe(1);

    const approveComp = await request(app)
      .patch(`/api/v1/companies/${companyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reason: 'Verified GST and PAN' });
    expect(approveComp.status).toBe(200);

    // 4. Job approval -> pause -> close
    const approveJob = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });
    expect(approveJob.status).toBe(200);
    expect(approveJob.body.data.status).toBe('published');

    const pauseJob = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'pause' });
    expect(pauseJob.status).toBe(200);
    expect(pauseJob.body.data.status).toBe('paused');

    // 5. Client CRM & Recruitment Requests
    const clientRes = await request(app)
      .post('/api/v1/recruitment/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyName: 'Acme P2 Pvt Ltd',
        contactName: 'Employer Owner',
        contactEmail: 'owner.p2@acme.com',
        contactPhone: '9800001002',
        location: 'Bengaluru',
      });
    expect(clientRes.status).toBe(201);

    const reqList = await request(app)
      .get('/api/v1/recruitment/requests')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reqList.status).toBe(200);
    expect(reqList.body.data.length).toBe(1);

    const activateReq = await request(app)
      .patch(`/api/v1/recruitment/requests/${reqId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'active', note: 'Commercial terms confirmed' });
    expect(activateReq.status).toBe(200);
    expect(activateReq.body.data.status).toBe('active');

    // 6. Plans & Broadcast
    const planRes = await request(app)
      .post('/api/v1/admin/plans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'EMP_PRO',
        name: 'Employer Pro',
        audience: 'employer',
        priceMonthlyINR: 4999,
        priceYearlyINR: 49990,
      });
    expect(planRes.status).toBe(201);

    const togglePlan = await request(app)
      .patch(`/api/v1/admin/plans/${planRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(togglePlan.status).toBe(200);
    expect(togglePlan.body.data.isActive).toBe(false);

    const broadcast = await request(app)
      .post('/api/v1/notifications/broadcast')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ audience: 'all', title: 'Maintenance', message: 'Scheduled maintenance tonight.' });
    expect(broadcast.status).toBe(201);
    expect(broadcast.body.data.sentCount).toBeGreaterThanOrEqual(3);
  });
});
