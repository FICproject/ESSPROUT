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

describe('Phase 2: Super Admin End-to-End Flows', () => {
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

  it('verifies employer with signed docs, moderates jobs, manages multi-roles, detects duplicates & logs audits', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);
    const sa = await UserModel.create({
      fullName: 'Super Admin',
      email: 'sa2@essprout.com',
      phone: '+919999911111',
      passwordHash: hash,
      role: 'super_admin',
      isVerified: true,
      isActive: true,
    });

    const internalEmp = await UserModel.create({
      fullName: 'Internal Recruiter',
      email: 'emp@essprout.com',
      phone: '+919999911112',
      passwordHash: hash,
      role: 'recruiter',
      isVerified: true,
      isActive: true,
    });

    // Two candidates sharing phone -> flagged for manual duplicate review (never auto-merged)
    const cand1 = await UserModel.create({
      fullName: 'Rohan Verma',
      email: 'rohan1@example.com',
      phone: '+919876511111',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });
    const cand2 = await UserModel.create({
      fullName: 'Rohan V',
      email: 'rohan2@example.com',
      phone: '+919876511111',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });

    const company = await CompanyModel.create({
      name: 'Delta Systems',
      email: 'ops@delta.in',
      phone: '+919876522222',
      industry: 'IT & Software',
      location: 'Bengaluru',
      ownerId: sa._id,
      documentKeys: ['company_doc/test/gst.pdf'],
      verificationStatus: 'pending',
    });

    const job = await JobModel.create({
      title: 'Platform SRE',
      category: 'IT & Software',
      description: 'Manage Kubernetes and cloud infrastructure at scale.',
      skills: ['Kubernetes', 'AWS'],
      qualification: 'B.Tech',
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'Hybrid',
      companyId: company._id,
      createdBy: sa._id,
      status: 'pending_approval',
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa2@essprout.com', password: 'Pass1234!' });
    const saToken = loginRes.body.data.accessToken as string;

    // 1. Multi-role assignment: allowed for internal employee, rejected for candidate
    const assignInternal = await request(app)
      .post(`/api/v1/admin/users/${internalEmp.id}/roles`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ roleCode: 'counsellor', reason: 'Cross-trained' });
    expect(assignInternal.status).toBe(201);

    await request(app)
      .post(`/api/v1/admin/users/${cand1.id}/roles`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ roleCode: 'candidate' });
    const assignMultiCand = await request(app)
      .post(`/api/v1/admin/users/${cand1.id}/roles`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ roleCode: 'recruiter' });
    expect(assignMultiCand.status).toBe(400);

    // 2. Employer verification queue with signed documents & mandatory reviewer notes
    const verQueue = await request(app)
      .get(`/api/v1/admin/companies/${company.id}/verification`)
      .set('Authorization', `Bearer ${saToken}`);
    expect(verQueue.status).toBe(200);
    expect(verQueue.body.data.signedDocuments.length).toBe(1);

    const approveComp = await request(app)
      .patch(`/api/v1/companies/${company.id}/verify`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ status: 'approved', reason: 'GST certificate verified' });
    expect(approveComp.status).toBe(200);
    expect(approveComp.body.data.verificationHistory.length).toBe(1);

    // 3. Candidate duplicate queue (never auto-merged) & support flag
    const dupRes = await request(app)
      .get('/api/v1/admin/candidates/duplicates')
      .set('Authorization', `Bearer ${saToken}`);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.length).toBe(1);
    const flagId = dupRes.body.data[0]._id as string;

    const resolveDup = await request(app)
      .patch(`/api/v1/admin/candidates/duplicates/${flagId}`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ status: 'confirmed_separate', reviewerNotes: 'Brothers sharing family number' });
    expect(resolveDup.status).toBe(200);
    expect(await UserModel.countDocuments({ _id: { $in: [cand1._id, cand2._id] } })).toBe(2);

    const flagCand = await request(app)
      .patch(`/api/v1/admin/candidates/${cand1.id}/flag`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ isFlagged: true, reason: 'Manual support check' });
    expect(flagCand.status).toBe(200);

    // 4. Job Moderation: pending_approval -> published -> paused -> expired
    const pubJob = await request(app)
      .patch(`/api/v1/jobs/${job.id}/decision`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ action: 'approve' });
    expect(pubJob.status).toBe(200);
    expect(pubJob.body.data.status).toBe('published');

    const pauseJob = await request(app)
      .patch(`/api/v1/jobs/${job.id}/decision`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ action: 'pause', reason: 'Paused for quota review' });
    expect(pauseJob.status).toBe(200);
    expect(pauseJob.body.data.status).toBe('paused');

    const expireJob = await request(app)
      .patch(`/api/v1/jobs/${job.id}/decision`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ action: 'expire', reason: 'Moderation window ended' });
    expect(expireJob.status).toBe(200);
    expect(expireJob.body.data.status).toBe('expired');

    // 5. Master Data CRUD & Dashboard drill-down & paginated Audit Logs
    const cfgRes = await request(app)
      .post('/api/v1/master-data/configs')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ category: 'fee', key: 'hot_job_fee', label: 'Hot Job Listing Fee', value: '1999' });
    expect(cfgRes.status).toBe(201);

    const ovRes = await request(app)
      .get('/api/v1/admin/overview?location=Bengaluru')
      .set('Authorization', `Bearer ${saToken}`);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.data.totalCompanies).toBe(1);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs?page=1&limit=10&q=COMPANY_APPROVED')
      .set('Authorization', `Bearer ${saToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBe(1);
    expect(auditRes.body.meta.total).toBe(1);
  }, 30000);
});
