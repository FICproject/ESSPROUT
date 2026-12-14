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
import {
  CandidateSubmission,
  ManagedClient,
  ManagedRequirement,
} from '../database/models/ManagedRecruitment.js';
import { AuditLog } from '../database/models/AuditLog.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 6: Unified Hiring Outcomes (Direct & Managed)', () => {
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

  it('completes interview -> feedback -> offer -> acceptance -> verified joining -> placement closure for both direct & managed flows', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);

    const owner = await UserModel.create({
      fullName: 'Employer Six',
      email: 'emp6@co.in',
      phone: '+919999966661',
      passwordHash: hash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
    });
    const company = await CompanyModel.create({
      name: 'Zeta Cloud',
      email: 'hr@zeta.in',
      phone: '+919999966662',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });
    owner.companyId = company._id;
    await owner.save();

    const coordinator = await UserModel.create({
      fullName: 'Coordinator Six',
      email: 'coord6@essprout.com',
      phone: '+919999966663',
      passwordHash: hash,
      role: 'interview_coordinator',
      isVerified: true,
      isActive: true,
    });

    const candidate = await UserModel.create({
      fullName: 'Vikram Joshi',
      email: 'vikram6@example.com',
      phone: '+919876566664',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });

    const job = await JobModel.create({
      title: 'Staff Go Engineer',
      category: 'IT & Software',
      description: 'Distributed systems in Go.',
      skills: ['Go', 'gRPC'],
      qualification: 'B.Tech',
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'Hybrid',
      companyId: company._id,
      createdBy: owner._id,
      status: 'published',
    });

    const directApp = await ApplicationModel.create({
      jobId: job._id,
      candidateId: candidate._id,
      companyId: company._id,
      hiringChannel: 'direct',
      status: 'shortlisted',
      history: [{ status: 'applied', changedBy: candidate._id, changedAt: new Date() }],
    });

    const client = await ManagedClient.create({
      companyId: company._id,
      companyName: 'Zeta Cloud',
      contactName: 'Employer Six',
      contactEmail: 'hr@zeta.in',
      contactPhone: '+919999966662',
      location: 'Bengaluru',
      createdBy: coordinator._id,
    });
    const reqDoc = await ManagedRequirement.create({
      clientId: client._id,
      title: 'Principal Architect',
      location: 'Bengaluru',
      openings: 1,
      createdBy: coordinator._id,
    });
    const managedSub = await CandidateSubmission.create({
      requirementId: reqDoc._id,
      clientId: client._id,
      companyId: company._id,
      candidateId: candidate._id,
      recruiterId: coordinator._id,
      hiringChannel: 'managed',
      stage: 'submitted',
    });

    const empToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'emp6@co.in', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const coordToken = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'coord6@essprout.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const candToken = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'vikram6@example.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;

    // === FLOW A: DIRECT HIRING ===
    const dirInt = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        applicationId: directApp.id,
        roundName: 'Technical Round 1',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        mode: 'online',
      });
    expect(dirInt.status).toBe(201);

    const dirFb = await request(app)
      .post(`/api/v1/interviews/${dirInt.body.data._id}/feedback`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        rating: 5,
        recommendation: 'proceed',
        notes: 'Strong Go concurrency',
        outcomeStatus: 'selected',
      });
    expect(dirFb.status).toBe(201);

    const dirOfferRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        applicationId: directApp.id,
        offeredCTCINR: 3200000,
        joiningDate: new Date(Date.now() + 15 * 86400000).toISOString(),
      });
    expect(dirOfferRes.status).toBe(201);
    const dirOfferId = dirOfferRes.body.data.offer._id as string;
    const dirPlacementId = dirOfferRes.body.data.placement._id as string;

    await request(app)
      .patch(`/api/v1/offers/${dirOfferId}/respond`)
      .set('Authorization', `Bearer ${candToken}`)
      .send({ decision: 'accepted' });

    // Placement closure blocked before joining confirmation & employer verification
    const prematureClose = await request(app)
      .patch(`/api/v1/placements/${dirPlacementId}/close`)
      .set('Authorization', `Bearer ${empToken}`);
    expect(prematureClose.status).toBe(400);

    await request(app)
      .patch(`/api/v1/placements/${dirPlacementId}/confirm-joining`)
      .set('Authorization', `Bearer ${candToken}`);

    await request(app)
      .patch(`/api/v1/placements/${dirPlacementId}/verify-joining`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ evidence: 'Signed joining letter & Day-1 attendance' });

    const dirClose = await request(app)
      .patch(`/api/v1/placements/${dirPlacementId}/close`)
      .set('Authorization', `Bearer ${empToken}`);
    expect(dirClose.status).toBe(200);
    expect(dirClose.body.data.status).toBe('closed');
    expect(dirClose.body.data.financeBillingTriggered).toBe(false);

    // === FLOW B: MANAGED RECRUITMENT ===
    const mgdInt = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        submissionId: managedSub.id,
        roundName: 'Client Panel',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        mode: 'online',
      });
    expect(mgdInt.status).toBe(201);

    await request(app)
      .post(`/api/v1/interviews/${mgdInt.body.data._id}/feedback`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        rating: 5,
        recommendation: 'proceed',
        notes: 'Excellent architecture depth',
        outcomeStatus: 'selected',
      });

    const mgdOfferRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        submissionId: managedSub.id,
        offeredCTCINR: 4500000,
        joiningDate: new Date(Date.now() + 20 * 86400000).toISOString(),
      });
    expect(mgdOfferRes.status).toBe(201);
    const mgdOfferId = mgdOfferRes.body.data.offer._id as string;
    const mgdPlacementId = mgdOfferRes.body.data.placement._id as string;

    await request(app)
      .patch(`/api/v1/offers/${mgdOfferId}/respond`)
      .set('Authorization', `Bearer ${candToken}`)
      .send({ decision: 'accepted' });

    await request(app)
      .patch(`/api/v1/placements/${mgdPlacementId}/confirm-joining`)
      .set('Authorization', `Bearer ${candToken}`);

    const mgdVerify = await request(app)
      .patch(`/api/v1/placements/${mgdPlacementId}/verify-joining`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ evidence: 'Employee ID EMP-901 issued on joining' });
    expect(mgdVerify.status).toBe(200);
    expect(mgdVerify.body.data.financeBillingTriggered).toBe(true);

    const mgdClose = await request(app)
      .patch(`/api/v1/placements/${mgdPlacementId}/close`)
      .set('Authorization', `Bearer ${coordToken}`);
    expect(mgdClose.status).toBe(200);
    expect(mgdClose.body.data.status).toBe('closed');

    // Verify Finance billing trigger recorded in AuditLog & separate linked records intact
    const billingLog = await AuditLog.findOne({ action: 'FINANCE_BILLING_TRIGGERED' });
    expect(billingLog).toBeTruthy();

    const finalApp = await ApplicationModel.findById(directApp._id);
    const finalSub = await CandidateSubmission.findById(managedSub._id);
    expect(finalApp?.status).toBe('joined');
    expect(finalSub?.stage).toBe('joined');
  }, 30000);
});
