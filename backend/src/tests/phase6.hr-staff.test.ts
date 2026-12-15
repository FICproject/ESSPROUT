import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { Employee } from '../database/models/Hrms.js';
import { ManagedClient, ManagedRequirement } from '../database/models/ManagedRecruitment.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 6: HR / Recruiter Module (Sourcing, Duplicate Check, Consent, Screening & Unassigned Isolation)', () => {
  let rec1Token = '';
  let rec2Token = '';
  let vac1Id = '';
  let vac2Id = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [rec1, rec2] = await UserModel.create([
      {
        fullName: 'Recruiter One P6',
        email: 'rec1.p6@essprout.com',
        phone: '+919800005001',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Recruiter Two P6',
        email: 'rec2.p6@essprout.com',
        phone: '+919800005002',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
    ]);

    await Employee.create([
      {
        userId: rec1._id,
        employeeCode: 'P6-REC1',
        department: 'Recruitment',
        designation: 'Recruiter',
      },
      {
        userId: rec2._id,
        employeeCode: 'P6-REC2',
        department: 'Recruitment',
        designation: 'Recruiter',
      },
    ]);

    const client = await ManagedClient.create({
      companyName: 'Client P6',
      contactName: 'Contact',
      contactEmail: 'c@p6.com',
      contactPhone: '+919800005099',
      location: 'Bengaluru',
      createdBy: rec1._id,
    });

    const [v1, v2] = await ManagedRequirement.create([
      {
        clientId: client._id,
        title: 'Java Engineer',
        location: 'Bengaluru',
        assignedRecruiterId: rec1._id,
        createdBy: rec1._id,
      },
      {
        clientId: client._id,
        title: 'Python Engineer',
        location: 'Mumbai',
        assignedRecruiterId: rec2._id,
        createdBy: rec2._id,
      },
    ]);
    vac1Id = v1.id;
    vac2Id = v2.id;

    rec1Token = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'rec1.p6@essprout.com', password: 'Password123!' })
    ).body.data.accessToken;
    rec2Token = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'rec2.p6@essprout.com', password: 'Password123!' })
    ).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('completes sourcing, duplicate detection, contact logs, consent+screening gates & unassigned vacancy/submission isolation', async () => {
    // 1. Source candidate & check duplicate detection (409)
    const src1 = await request(app)
      .post('/api/v1/recruitment/candidates')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ fullName: 'Sourced Cand', email: 'sourced@p6.com', phone: '9800005010' });
    expect(src1.status).toBe(201);
    const candId = src1.body.data._id;

    const dup = await request(app)
      .post('/api/v1/recruitment/candidates')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ fullName: 'Dup Cand', email: 'other@p6.com', phone: '9800005010' });
    expect(dup.status).toBe(409);

    // 2. Recruiter 1 cannot link candidate to Recruiter 2's unassigned vacancy (403)
    const linkUnassigned = await request(app)
      .post('/api/v1/recruitment/submissions')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ requirementId: vac2Id, candidateId: candId });
    expect(linkUnassigned.status).toBe(403);

    // Link to own assigned vacancy
    const linkOwn = await request(app)
      .post('/api/v1/recruitment/submissions')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ requirementId: vac1Id, candidateId: candId });
    expect(linkOwn.status).toBe(201);
    const subId = linkOwn.body.data._id;

    // 3. Recruiter 2 cannot see or mutate Recruiter 1's submission
    const rec2Subs = await request(app)
      .get('/api/v1/recruitment/submissions')
      .set('Authorization', `Bearer ${rec2Token}`);
    expect(rec2Subs.body.data.length).toBe(0);

    const rec2Mutate = await request(app)
      .post(`/api/v1/recruitment/submissions/${subId}/activities`)
      .set('Authorization', `Bearer ${rec2Token}`)
      .send({ type: 'call', outcome: 'Unauthorized' });
    expect(rec2Mutate.status).toBe(403);

    // 4. Log activity, attempt submission without consent/screening (blocked), then complete consent + screening -> submit
    const act = await request(app)
      .post(`/api/v1/recruitment/submissions/${subId}/activities`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ type: 'call', outcome: 'Connected and interested' });
    expect(act.status).toBe(201);

    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'contacted' });
    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'counselling' });
    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'screening' });
    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'shortlisted' });

    const blockedSubmit = await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'submitted' });
    expect(blockedSubmit.status).toBe(400);

    const counselRes = await request(app)
      .post('/api/v1/recruitment/counselling')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({
        candidateId: candId,
        submissionId: subId,
        channel: 'phone',
        outcome: 'Interested',
        notes: 'Explained job terms and salary clearly.',
        candidateConsentCaptured: true,
        consentPurpose: 'Share with Client P6',
      });
    expect(counselRes.status).toBe(201);

    const screenRes = await request(app)
      .post('/api/v1/recruitment/screening')
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({
        candidateId: candId,
        submissionId: subId,
        outcome: 'Pass',
        passed: true,
        remarks: 'Meets all criteria',
      });
    expect(screenRes.status).toBe(201);

    const okSubmit = await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${rec1Token}`)
      .send({ stage: 'submitted' });
    expect(okSubmit.status).toBe(200);
    expect(okSubmit.body.data.stage).toBe('submitted');

    // 5. Personal HR dashboard
    const dash = await request(app)
      .get('/api/v1/recruitment/my-dashboard')
      .set('Authorization', `Bearer ${rec1Token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.assignedVacancies).toBe(1);
    expect(dash.body.data.assignedSubmissions).toBe(1);
  });
});
