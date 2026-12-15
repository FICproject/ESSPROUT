import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { ManagedClient, ManagedRequirement, CandidateSubmission } from '../database/models/ManagedRecruitment.js';
import { EmployerInvoiceModel } from '../database/models/Finance.js';
import { NotificationModel } from '../database/models/CandidateExtras.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 7: Interview Reminders, Compensation Restriction & Idempotent Billing Trigger', () => {
  let employerToken = '';
  let placementExecToken = '';
  let counsellorToken = '';
  let candToken = '';
  let candId = '';
  let subId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [owner, pe, couns, cand] = await UserModel.create([
      {
        fullName: 'Owner P7',
        email: 'owner.p7@co.in',
        phone: '+919800006001',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Placement Exec P7',
        email: 'pe.p7@essprout.com',
        phone: '+919800006002',
        passwordHash: pw,
        role: 'placement_executive',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Counsellor P7',
        email: 'couns.p7@essprout.com',
        phone: '+919800006003',
        passwordHash: pw,
        role: 'counsellor',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Candidate P7',
        email: 'cand.p7@example.com',
        phone: '+919800006004',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
    ]);
    candId = cand.id;

    const comp = await CompanyModel.create({
      name: 'Gamma P7',
      email: 'hr@gammap7.in',
      phone: '+919800006001',
      industry: 'IT',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });
    owner.companyId = comp._id;
    await owner.save();

    const client = await ManagedClient.create({
      companyId: comp._id,
      companyName: 'Gamma P7',
      contactName: 'Owner P7',
      contactEmail: 'hr@gammap7.in',
      contactPhone: '+919800006001',
      location: 'Bengaluru',
      feePercentage: 10,
      createdBy: pe._id,
    });
    const reqDoc = await ManagedRequirement.create({
      clientId: client._id,
      title: 'Principal SRE',
      location: 'Bengaluru',
      createdBy: pe._id,
    });
    const sub = await CandidateSubmission.create({
      requirementId: reqDoc._id,
      clientId: client._id,
      companyId: comp._id,
      candidateId: cand._id,
      recruiterId: pe._id,
      stage: 'submitted',
    });
    subId = sub.id;

    employerToken = (await request(app).post('/api/v1/auth/login').send({ email: 'owner.p7@co.in', password: 'Password123!' })).body.data.accessToken;
    placementExecToken = (await request(app).post('/api/v1/auth/login').send({ email: 'pe.p7@essprout.com', password: 'Password123!' })).body.data.accessToken;
    counsellorToken = (await request(app).post('/api/v1/auth/login').send({ email: 'couns.p7@essprout.com', password: 'Password123!' })).body.data.accessToken;
    candToken = (await request(app).post('/api/v1/auth/login').send({ email: 'cand.p7@example.com', password: 'Password123!' })).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('sends interview reminders, restricts sensitive CTC from counsellors, and triggers idempotent employer invoice on joining verification', async () => {
    // 1. Schedule & remind interview
    const sched = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${placementExecToken}`)
      .send({
        submissionId: subId,
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        mode: 'online',
      });
    expect(sched.status).toBe(201);
    const interviewId = sched.body.data._id;

    const remind = await request(app)
      .post(`/api/v1/interviews/${interviewId}/remind`)
      .set('Authorization', `Bearer ${placementExecToken}`);
    expect(remind.status).toBe(200);

    const notifCount = await NotificationModel.countDocuments({ userId: candId, type: 'interview' });
    expect(notifCount).toBeGreaterThanOrEqual(1);

    // 2. Feedback -> Selected -> Offer Release
    await request(app)
      .post(`/api/v1/interviews/${interviewId}/feedback`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ rating: 5, recommendation: 'proceed', notes: 'Strong SRE skills', outcomeStatus: 'selected' });

    const offerRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${placementExecToken}`)
      .send({
        submissionId: subId,
        offeredCTCINR: 2000000,
        joiningDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      });
    expect(offerRes.status).toBe(201);
    const offerId = offerRes.body.data.offer._id;
    const placementId = offerRes.body.data.placement._id;

    // 3. Compensation restriction: counsellor does NOT see offeredCTCINR; placement_executive DOES
    const counsOffers = await request(app)
      .get('/api/v1/offers/internal')
      .set('Authorization', `Bearer ${counsellorToken}`);
    expect(counsOffers.status).toBe(200);
    expect(counsOffers.body.data[0].offeredCTCINR).toBeUndefined();

    const peOffers = await request(app)
      .get('/api/v1/offers/internal')
      .set('Authorization', `Bearer ${placementExecToken}`);
    expect(peOffers.status).toBe(200);
    expect(peOffers.body.data[0].offeredCTCINR).toBe(2000000);

    // 4. Candidate accepts offer & confirms joining -> Employer verifies joining twice -> Only 1 invoice created!
    await request(app)
      .patch(`/api/v1/offers/${offerId}/respond`)
      .set('Authorization', `Bearer ${candToken}`)
      .send({ decision: 'accepted' });

    await request(app)
      .patch(`/api/v1/placements/${placementId}/confirm-joining`)
      .set('Authorization', `Bearer ${candToken}`);

    const verify1 = await request(app)
      .patch(`/api/v1/placements/${placementId}/verify-joining`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ evidence: 'Signed joining form #101' });
    expect(verify1.status).toBe(200);

    const verify2 = await request(app)
      .patch(`/api/v1/placements/${placementId}/verify-joining`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ evidence: 'Signed joining form #101' });
    expect(verify2.status).toBe(200);

    const invoices = await EmployerInvoiceModel.find({ placementId }).lean();
    expect(invoices.length).toBe(1);
    expect(invoices[0].subtotalINR).toBe(200000); // 10% of 20,00,000

    const closeRes = await request(app)
      .patch(`/api/v1/placements/${placementId}/close`)
      .set('Authorization', `Bearer ${placementExecToken}`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('closed');
  });
});
