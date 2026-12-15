import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 4: Employer End-to-End Flows & IDOR Security', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('enforces unapproved gate, IDOR isolation, direct hiring & managed recruitment requests', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);
    await UserModel.create({
      fullName: 'Super Admin',
      email: 'sa4@essprout.com',
      phone: '+919999944440',
      passwordHash: hash,
      role: 'super_admin',
      isVerified: true,
      isActive: true,
    });
    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa4@essprout.com', password: 'Pass1234!' });
    const saToken = saLogin.body.data.accessToken as string;

    // Employer A registers & creates company
    const regA = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Owner A',
      email: 'ownera@emp.in',
      phone: '9876544441',
      password: 'Password123!',
      role: 'company_owner',
      termsAccepted: true,
      privacyAccepted: true,
    });
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'ownera@emp.in',
      otp: regA.body.data.devOtp,
    });
    const loginA1 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ownera@emp.in', password: 'Password123!' });
    let tokenA = loginA1.body.data.accessToken as string;

    const compA = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'A Corp',
        email: 'hr@acorp.in',
        phone: '9876544442',
        industry: 'IT & Software',
        location: 'Bengaluru',
      });
    const compAId = compA.body.data._id as string;

    const loginA2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ownera@emp.in', password: 'Password123!' });
    tokenA = loginA2.body.data.accessToken as string;

    // Create draft job while unapproved -> submit -> try to publish -> blocked (403)
    const draftJob = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Cloud Architect',
        category: 'IT & Software',
        description: 'Design resilient multi-region cloud systems.',
        skills: ['AWS', 'Terraform'],
        experienceMin: 4,
        experienceMax: 8,
        qualification: 'B.Tech',
        location: 'Bengaluru',
        jobType: 'Full-Time',
        workMode: 'Hybrid',
        status: 'draft',
      });
    expect(draftJob.status).toBe(201);
    expect(draftJob.body.data.status).toBe('draft');
    const jobAId = draftJob.body.data._id as string;

    await request(app)
      .patch(`/api/v1/jobs/${jobAId}/decision`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'submit' });

    const blockedPublish = await request(app)
      .patch(`/api/v1/jobs/${jobAId}/decision`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'approve' });
    expect(blockedPublish.status).toBe(403);

    // Admin approves Company A -> now Owner A can publish
    await request(app)
      .patch(`/api/v1/companies/${compAId}/verify`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ status: 'approved', reason: 'Verified' });

    const publishOk = await request(app)
      .patch(`/api/v1/jobs/${jobAId}/decision`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'approve' });
    expect(publishOk.status).toBe(200);
    expect(publishOk.body.data.status).toBe('published');

    // Candidate applies for free
    const candReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Candidate Four',
      email: 'cand4@example.com',
      phone: '9876544445',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
    });
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'cand4@example.com',
      otp: candReg.body.data.devOtp,
    });
    const candLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'cand4@example.com', password: 'Password123!' });
    const candToken = candLogin.body.data.accessToken as string;

    const applyRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ jobId: jobAId, applicationConsent: true });
    expect(applyRes.status).toBe(201);
    const appAId = applyRes.body.data._id as string;

    // Employer B IDOR checks: cannot edit Employer A's job or shortlist Employer A's applicant
    const regB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Owner B',
      email: 'ownerb@emp.in',
      phone: '9876544448',
      password: 'Password123!',
      role: 'company_owner',
      termsAccepted: true,
      privacyAccepted: true,
    });
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'ownerb@emp.in',
      otp: regB.body.data.devOtp,
    });
    const loginB1 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ownerb@emp.in', password: 'Password123!' });
    const compB = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${loginB1.body.data.accessToken}`)
      .send({
        name: 'B Corp',
        email: 'hr@bcorp.in',
        phone: '9876544449',
        industry: 'Finance',
        location: 'Mumbai',
      });
    await request(app)
      .patch(`/api/v1/companies/${compB.body.data._id}/verify`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ status: 'approved', reason: 'Verified' });
    const loginB2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ownerb@emp.in', password: 'Password123!' });
    const tokenB = loginB2.body.data.accessToken as string;

    const idorEditJob = await request(app)
      .put(`/api/v1/jobs/${jobAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Hacked Title' });
    expect(idorEditJob.status).toBe(403);

    const idorShortlist = await request(app)
      .patch(`/api/v1/applications/${appAId}/status`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ status: 'shortlisted' });
    expect(idorShortlist.status).toBe(403);

    // Employer A shortlists applicant
    const shortlistOk = await request(app)
      .patch(`/api/v1/applications/${appAId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'shortlisted', reason: 'Strong Terraform skills' });
    expect(shortlistOk.status).toBe(200);

    // Employer A submits Managed Recruitment Request
    const reqRes = await request(app)
      .post('/api/v1/companies/recruitment-requests')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        jobTitle: 'VP Engineering',
        headcount: 1,
        description: 'Lead 60-person engineering org in Bengaluru.',
        skills: ['Leadership', 'Architecture'],
        qualifications: 'B.Tech / M.Tech',
        location: 'Bengaluru',
        priority: 'urgent',
      });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.status).toBe('submitted');
  }, 30000);
});
