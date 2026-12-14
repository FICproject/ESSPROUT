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
import { ApplicationModel } from '../database/models/Application.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 10: Mobile Parity, Security Hardening & UAT Gates', () => {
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

  it('passes health check, mobile push token, OTP brute-force lockout, signed URL tampering, IDOR & concurrency checks', async () => {
    // 1. Health Check & OpenAPI Parity
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.dbState).toBe('connected');

    const openapi = await request(app).get('/api/v1/openapi.json');
    expect(openapi.status).toBe(200);
    expect(openapi.body.paths['/notifications/push-token']).toBeTruthy();

    // 2. OTP Brute-Force Lockout (429 after 5 failed attempts)
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Brute Force Test',
      email: 'brute@example.com',
      phone: '9876501234',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
    });
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post('/api/v1/auth/otp/verify')
        .send({ email: 'brute@example.com', otp: '000000' });
      expect(bad.status).toBe(400);
    }
    const locked = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'brute@example.com', otp: '000000' });
    expect(locked.status).toBe(429);

    // 3. Signed URL Tampering Check
    const tampered = await request(app).get(
      '/api/v1/storage/local-object?key=resume/123/cv.pdf&method=GET&expires=9999999999&sig=tampered'
    );
    expect(tampered.status).toBe(403);

    // 4. Mobile Push Token + Privilege Escalation + Cross-Candidate IDOR + Concurrent Offer Guard
    const hash = await bcrypt.hash('Pass1234!', 10);
    const emp = await UserModel.create({
      fullName: 'Emp Ten',
      email: 'emp10@co.in',
      phone: '+919999910001',
      passwordHash: hash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
    });
    const comp = await CompanyModel.create({
      name: 'Ten Corp',
      email: 'hr@tencorp.in',
      phone: '+919999910002',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: emp._id,
      verificationStatus: 'approved',
    });
    emp.companyId = comp._id;
    await emp.save();

    const candA = await UserModel.create({
      fullName: 'Cand A',
      email: 'canda10@example.com',
      phone: '+919876510001',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });
    const candB = await UserModel.create({
      fullName: 'Cand B',
      email: 'candb10@example.com',
      phone: '+919876510002',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });

    const job = await JobModel.create({
      title: 'Security Engineer',
      category: 'IT & Software',
      description: 'AppSec and cloud security.',
      skills: ['OWASP', 'Node.js'],
      qualification: 'B.Tech',
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'Remote',
      companyId: comp._id,
      createdBy: emp._id,
      status: 'published',
    });
    const appA = await ApplicationModel.create({
      jobId: job._id,
      candidateId: candA._id,
      companyId: comp._id,
      hiringChannel: 'direct',
      status: 'selected',
      history: [{ status: 'applied', changedBy: candA._id, changedAt: new Date() }],
    });

    const empToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'emp10@co.in', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const candAToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'canda10@example.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const candBToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'candb10@example.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;

    // Push token registration
    const pushRes = await request(app)
      .post('/api/v1/notifications/push-token')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ token: 'fcm-token-android-123456', platform: 'android' });
    expect(pushRes.status).toBe(201);

    // Privilege escalation denied
    expect(
      (await request(app).get('/api/v1/hrms/employees').set('Authorization', `Bearer ${candAToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/recruitment/clients').set('Authorization', `Bearer ${candAToken}`)).status
    ).toBe(403);

    // Concurrent duplicate offer blocked (409)
    const offer1 = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ applicationId: appA.id, offeredCTCINR: 2000000, joiningDate: '2027-01-15' });
    expect(offer1.status).toBe(201);

    const offer2 = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ applicationId: appA.id, offeredCTCINR: 2100000, joiningDate: '2027-01-15' });
    expect(offer2.status).toBe(409);

    // Cross-candidate IDOR blocked (403)
    const placementId = offer1.body.data.placement._id as string;
    const idorPlacement = await request(app)
      .patch(`/api/v1/placements/${placementId}/confirm-joining`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(idorPlacement.status).toBe(403);
  }, 30000);
});
