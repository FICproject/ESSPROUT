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

describe('Phase 3: Candidate End-to-End Flows', () => {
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

  it('completes registration -> profile & resume -> job search -> free apply -> live status & privacy', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);
    const owner = await UserModel.create({
      fullName: 'Owner Co',
      email: 'owner3@co.in',
      phone: '+919999933333',
      passwordHash: hash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
    });
    const company = await CompanyModel.create({
      name: 'Gamma Tech',
      email: 'hr@gamma.in',
      phone: '+919999933334',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });
    const job = await JobModel.create({
      title: 'React Frontend Engineer',
      category: 'IT & Software',
      industry: 'IT & Software',
      description: 'Build modern React interfaces for India-first users.',
      skills: ['React', 'TypeScript'],
      experienceMin: 1,
      experienceMax: 4,
      qualification: 'B.Tech',
      salaryMin: 900000,
      salaryMax: 1500000,
      location: 'Bengaluru',
      locationDetails: { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', pincode: '560001' },
      jobType: 'Full-Time',
      workMode: 'Hybrid',
      screeningQuestions: [{ id: 'q1', prompt: 'Notice period in days?', required: true }],
      companyId: company._id,
      createdBy: owner._id,
      status: 'published',
    });

    // 1. Register & OTP verify
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Neha Kulkarni',
      email: 'neha@example.com',
      phone: '9876533333',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
    });
    expect(reg.status).toBe(201);

    await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'neha@example.com', otp: reg.body.data.devOtp });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'neha@example.com', password: 'Password123!' });
    const token = login.body.data.accessToken as string;

    // 2. Complete profile & check completeness %
    const profRes = await request(app)
      .put('/api/v1/candidates/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        headline: 'Senior React Developer',
        skills: ['React', 'TypeScript'],
        qualification: 'B.Tech',
        currentCity: 'Bengaluru',
        preferredLocations: ['Bengaluru'],
        education: [{ degree: 'B.Tech', institution: 'VTU', startYear: 2016, endYear: 2020 }],
        experience: [{ title: 'Frontend Dev', company: 'StartupX', startDate: '2021-01-01', isCurrent: true }],
      });
    expect(profRes.status).toBe(200);
    expect(profRes.body.data.completeness.percentage).toBeGreaterThanOrEqual(85);

    // 3. Upload signed resume & save version
    const signRes = await request(app)
      .post('/api/v1/storage/signed-upload')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'resume', fileName: 'neha-cv.pdf', mimeType: 'application/pdf', sizeBytes: 2048 });
    expect(signRes.status).toBe(200);

    const resVer = await request(app)
      .post('/api/v1/candidates/me/resumes')
      .set('Authorization', `Bearer ${token}`)
      .send({ s3Key: signRes.body.data.key, fileName: 'neha-cv.pdf', mimeType: 'application/pdf', sizeBytes: 2048 });
    expect(resVer.status).toBe(201);
    expect(resVer.body.data.completeness.percentage).toBe(100);

    // 4. Search published jobs with INR salary & India location filters
    const searchRes = await request(app).get(
      '/api/v1/jobs?q=React&state=Karnataka&salaryMin=800000&workMode=Hybrid'
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBe(1);

    // 5. Free application with screening question & consent (missing required answer -> 400)
    const missingAns = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ jobId: job.id, applicationConsent: true });
    expect(missingAns.status).toBe(400);

    const applyRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({
        jobId: job.id,
        applicationConsent: true,
        questionAnswers: [{ questionId: 'q1', prompt: 'Notice period in days?', answer: '30 days' }],
      });
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.data.history[0].status).toBe('applied');

    // Duplicate application blocked with 409
    const dupApply = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({
        jobId: job.id,
        applicationConsent: true,
        questionAnswers: [{ questionId: 'q1', prompt: 'Notice period in days?', answer: '30 days' }],
      });
    expect(dupApply.status).toBe(409);

    // 6. View notifications, create support ticket, update privacy & submit data request
    const notifRes = await request(app)
      .get('/api/v1/candidates/me/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.length).toBe(2);

    const privRes = await request(app)
      .put('/api/v1/candidates/me/privacy')
      .set('Authorization', `Bearer ${token}`)
      .send({
        profileVisibility: 'private',
        managedRecruitmentConsent: false,
        communicationConsent: true,
      });
    expect(privRes.status).toBe(200);
    expect(privRes.body.data.profileVisibility).toBe('private');

    const prReq = await request(app)
      .post('/api/v1/candidates/me/privacy-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ requestType: 'data_access', details: 'Export my profile JSON' });
    expect(prReq.status).toBe(201);
  }, 30000);
});
