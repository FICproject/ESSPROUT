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

describe('Phase 4: Candidate Module (Profile, Resume Download, Job Search, Free Apply, Withdraw & Privacy)', () => {
  let candAToken = '';
  let candBToken = '';
  let publishedJobId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [owner, candB] = await UserModel.create([
      {
        fullName: 'Owner P4',
        email: 'owner.p4@comp.com',
        phone: '+919800003001',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Candidate B',
        email: 'candb.p4@example.com',
        phone: '+919800003002',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
    ]);

    const comp = await CompanyModel.create({
      name: 'Delta Tech',
      email: 'hr@delta.com',
      phone: '+919800003001',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });

    const [pubJob] = await JobModel.create([
      {
        title: 'Frontend React Engineer',
        category: 'Engineering',
        description: 'Build accessible React UIs with TypeScript and Tailwind.',
        skills: ['React', 'TypeScript'],
        experienceMin: 1,
        experienceMax: 4,
        qualification: 'B.Tech',
        location: 'Bengaluru',
        jobType: 'Full-Time',
        workMode: 'Hybrid',
        companyId: comp._id,
        createdBy: owner._id,
        status: 'published',
      },
      {
        title: 'Hidden Draft Role',
        category: 'Engineering',
        description: 'Should never appear in public candidate search.',
        skills: ['React'],
        experienceMin: 1,
        experienceMax: 3,
        qualification: 'B.Tech',
        location: 'Bengaluru',
        jobType: 'Full-Time',
        workMode: 'On-site',
        companyId: comp._id,
        createdBy: owner._id,
        status: 'draft',
      },
    ]);
    publishedJobId = pubJob.id;

    candBToken = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'candb.p4@example.com', password: 'Password123!' })
    ).body.data.accessToken;
    expect(candB.id).toBeTruthy();
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('completes candidate registration, profile with certifications/languages, resume download, free apply, duplicate prevention, withdrawal & privacy', async () => {
    // 1. Register + OTP verify + Login
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Candidate A',
      email: 'canda.p4@example.com',
      phone: '9800003010',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
    });
    expect(reg.status).toBe(201);

    await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'canda.p4@example.com', otp: reg.body.data.devOtp });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'canda.p4@example.com', password: 'Password123!' });
    expect(login.status).toBe(200);
    candAToken = login.body.data.accessToken;

    // 2. Profile update with certifications, languages, education, experience
    const profUpdate = await request(app)
      .put('/api/v1/candidates/me')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({
        headline: 'React & TypeScript Developer',
        skills: ['React', 'TypeScript'],
        preferredLocations: ['Bengaluru'],
        expectedSalaryINR: 1200000,
        noticePeriodDays: 30,
        languages: ['English', 'Hindi'],
        certifications: [{ name: 'AWS Cloud Practitioner', issuer: 'AWS', year: 2025 }],
        education: [{ degree: 'B.Tech', institution: 'VTU' }],
        experience: [{ title: 'Software Engineer', company: 'PrevCo', startDate: '2023-01-01' }],
      });
    expect(profUpdate.status).toBe(200);
    expect(profUpdate.body.data.languages).toContain('English');
    expect(profUpdate.body.data.certifications.length).toBe(1);

    // 3. Resume upload & signed download
    const resUpload = await request(app)
      .post('/api/v1/candidates/me/resumes')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({
        s3Key: 'resume/canda-v1.pdf',
        fileName: 'canda-cv.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 20480,
      });
    expect(resUpload.status).toBe(201);

    const resDownload = await request(app)
      .get('/api/v1/candidates/me/resumes/1/download')
      .set('Authorization', `Bearer ${candAToken}`);
    expect(resDownload.status).toBe(200);
    expect(resDownload.body.data.url).toContain('canda-v1.pdf');

    // 4. Job search only returns published jobs & recommended jobs works
    const jobsRes = await request(app).get('/api/v1/jobs');
    expect(jobsRes.status).toBe(200);
    expect(jobsRes.body.data.every((j: { status: string }) => j.status === 'published')).toBe(true);

    const recRes = await request(app)
      .get('/api/v1/candidates/me/recommended-jobs')
      .set('Authorization', `Bearer ${candAToken}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.length).toBeGreaterThanOrEqual(1);

    // 5. Free application & duplicate prevention
    const apply1 = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ jobId: publishedJobId, applicationConsent: true });
    expect(apply1.status).toBe(201);
    const appId = apply1.body.data._id;

    const applyDup = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ jobId: publishedJobId, applicationConsent: true });
    expect(applyDup.status).toBe(409);

    // 6. Privacy: Candidate B cannot withdraw Candidate A's application
    const withdrawOther = await request(app)
      .patch(`/api/v1/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(withdrawOther.status).toBe(403);

    // Candidate A withdraws own application
    const withdrawSelf = await request(app)
      .patch(`/api/v1/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${candAToken}`);
    expect(withdrawSelf.status).toBe(200);
    expect(withdrawSelf.body.data.status).toBe('withdrawn');
  });
});
