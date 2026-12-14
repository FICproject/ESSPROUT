import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 5: Internal HR CRM to Authorized Employer Submission', () => {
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

  it('completes Client Request -> Agreement -> Vacancy -> Sourcing -> Counselling+Consent -> Screening -> Authorized Submission', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);

    const empOwner = await UserModel.create({
      fullName: 'Client Owner',
      email: 'client5@co.in',
      phone: '+919999955551',
      passwordHash: hash,
      role: 'company_owner',
      isVerified: true,
      isActive: true,
    });
    const company = await CompanyModel.create({
      name: 'Epsilon Fintech',
      email: 'hr@epsilon.in',
      phone: '+919999955552',
      industry: 'Finance',
      location: 'Mumbai',
      ownerId: empOwner._id,
      verificationStatus: 'approved',
    });
    empOwner.companyId = company._id;
    await empOwner.save();

    const recruiter = await UserModel.create({
      fullName: 'Recruiter One',
      email: 'rec5@essprout.com',
      phone: '+919999955553',
      passwordHash: hash,
      role: 'recruiter',
      isVerified: true,
      isActive: true,
    });
    await UserModel.create({
      fullName: 'Counsellor One',
      email: 'coun5@essprout.com',
      phone: '+919999955554',
      passwordHash: hash,
      role: 'counsellor',
      isVerified: true,
      isActive: true,
    });
    await UserModel.create({
      fullName: 'Screener One',
      email: 'scr5@essprout.com',
      phone: '+919999955555',
      passwordHash: hash,
      role: 'screening_executive',
      isVerified: true,
      isActive: true,
    });

    const empLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'client5@co.in', password: 'Pass1234!' });
    const empToken = empLogin.body.data.accessToken as string;

    const recLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rec5@essprout.com', password: 'Pass1234!' });
    const recToken = recLogin.body.data.accessToken as string;

    const counLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'coun5@essprout.com', password: 'Pass1234!' });
    const counToken = counLogin.body.data.accessToken as string;

    const scrLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'scr5@essprout.com', password: 'Pass1234!' });
    const scrToken = scrLogin.body.data.accessToken as string;

    // 1. Employer submits Managed Recruitment Request
    const reqRes = await request(app)
      .post('/api/v1/companies/recruitment-requests')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        jobTitle: 'Principal Risk Analyst',
        headcount: 2,
        description: 'Lead credit risk modeling for India retail lending.',
        skills: ['Python', 'SQL', 'Credit Risk'],
        qualifications: 'MBA / B.Tech',
        location: 'Mumbai',
        priority: 'high',
      });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data._id as string;

    // 2. Internal CRM: Create Client & Agreement, then convert Request -> Vacancy
    const clientRes = await request(app)
      .post('/api/v1/recruitment/clients')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        companyId: company.id,
        companyName: 'Epsilon Fintech',
        contactName: 'Client Owner',
        contactEmail: 'hr@epsilon.in',
        contactPhone: '9999955552',
        location: 'Mumbai',
      });
    expect(clientRes.status).toBe(201);
    const clientId = clientRes.body.data._id as string;

    const agRes = await request(app)
      .post(`/api/v1/recruitment/clients/${clientId}/agreements`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        title: 'Annual Retainer 2026',
        feePercentage: 10,
        billingMilestones: '100% on joining',
      });
    expect(agRes.status).toBe(201);

    const convRes = await request(app)
      .post(`/api/v1/recruitment/requests/${requestId}/convert`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        clientId,
        assignedRecruiterId: recruiter.id,
        assignedTeam: 'BFSI Mumbai',
      });
    expect(convRes.status).toBe(201);
    const vacancyId = convRes.body.data._id as string;

    // 3. Recruiter sources candidate (duplicate check enforced) & logs activity
    const candRes = await request(app)
      .post('/api/v1/recruitment/candidates')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        fullName: 'Siddharth Rao',
        email: 'siddharth@example.com',
        phone: '9876555551',
      });
    expect(candRes.status).toBe(201);
    const candId = candRes.body.data._id as string;

    const dupCand = await request(app)
      .post('/api/v1/recruitment/candidates')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        fullName: 'Siddharth R',
        email: 'siddharth2@example.com',
        phone: '9876555551',
      });
    expect(dupCand.status).toBe(409);

    const subRes = await request(app)
      .post('/api/v1/recruitment/submissions')
      .set('Authorization', `Bearer ${recToken}`)
      .send({ requirementId: vacancyId, candidateId: candId });
    expect(subRes.status).toBe(201);
    const subId = subRes.body.data._id as string;

    const actRes = await request(app)
      .post(`/api/v1/recruitment/submissions/${subId}/activities`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ type: 'call', outcome: 'Connected', notes: 'Shared role details' });
    expect(actRes.status).toBe(201);

    // Move to shortlisted
    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ stage: 'contacted' });
    await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ stage: 'shortlisted' });

    // 4. Submission Gate: blocked before Counselling + Consent + Screening
    const blockedSubmit = await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ stage: 'submitted' });
    expect(blockedSubmit.status).toBe(400);

    // 5. Counsellor logs session with Interested + Consent, Screening logs Pass
    const counRes = await request(app)
      .post('/api/v1/recruitment/counselling')
      .set('Authorization', `Bearer ${counToken}`)
      .send({
        candidateId: candId,
        submissionId: subId,
        channel: 'phone',
        jobTermsDisclosed: true,
        notes: 'Candidate is interested in Mumbai hybrid role.',
        outcome: 'Interested',
        candidateConsentCaptured: true,
      });
    expect(counRes.status).toBe(201);

    const scrRes = await request(app)
      .post('/api/v1/recruitment/screening')
      .set('Authorization', `Bearer ${scrToken}`)
      .send({
        candidateId: candId,
        submissionId: subId,
        educationVerified: true,
        experienceVerified: true,
        skillsVerified: true,
        locationVerified: true,
        jobCriteriaVerified: true,
        skillsScore: 9,
        outcome: 'Pass',
        remarks: 'Meets all BFSI risk criteria',
        passed: true,
      });
    expect(scrRes.status).toBe(201);

    // 6. Authorized Submission now succeeds & is visible in Employer Portal
    const submitOk = await request(app)
      .patch(`/api/v1/recruitment/submissions/${subId}/stage`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ stage: 'submitted', reason: 'Counselling, consent & screening verified' });
    expect(submitOk.status).toBe(200);
    expect(submitOk.body.data.stage).toBe('submitted');

    const empVisible = await request(app)
      .get('/api/v1/companies/managed-submissions')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empVisible.status).toBe(200);
    expect(empVisible.body.data.length).toBe(1);
    expect(empVisible.body.data[0].candidateId.fullName).toBe('Siddharth Rao');
  }, 30000);
});
