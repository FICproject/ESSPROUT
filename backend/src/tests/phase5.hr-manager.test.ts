import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { Branch, Employee } from '../database/models/Hrms.js';
import { ManagedClient } from '../database/models/ManagedRecruitment.js';
import { RecruitmentRequestModel } from '../database/models/RecruitmentRequest.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 5: HR Manager Module (Scope Boundaries, Vacancy, Task Reassignment & Reports)', () => {
  let mgrToken = '';
  let employerToken = '';
  let recInScopeId = '';
  let recOutOfScopeId = '';
  let clientId = '';
  let reqId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [b1, b2] = await Branch.create([
      { name: 'South Hub', code: 'STH-1', location: 'Bengaluru' },
      { name: 'West Hub', code: 'WST-2', location: 'Mumbai' },
    ]);

    const [mgr, rec1, rec2, owner] = await UserModel.create([
      {
        fullName: 'HR Manager South',
        email: 'mgr.p5@essprout.com',
        phone: '+919800004001',
        passwordHash: pw,
        role: 'recruitment_manager',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Recruiter South',
        email: 'rec1.p5@essprout.com',
        phone: '+919800004002',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Recruiter West',
        email: 'rec2.p5@essprout.com',
        phone: '+919800004003',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'External Owner P5',
        email: 'owner.p5@ext.com',
        phone: '+919800004004',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
    ]);
    recInScopeId = rec1.id;
    recOutOfScopeId = rec2.id;

    await Employee.create([
      {
        userId: mgr._id,
        employeeCode: 'P5-MGR',
        department: 'Recruitment',
        designation: 'Recruitment Manager',
        branchId: b1._id,
      },
      {
        userId: rec1._id,
        employeeCode: 'P5-REC1',
        department: 'Recruitment',
        designation: 'Recruiter',
        branchId: b1._id,
        reportingManagerId: mgr._id,
      },
      {
        userId: rec2._id,
        employeeCode: 'P5-REC2',
        department: 'Sales',
        designation: 'Recruiter',
        branchId: b2._id,
      },
    ]);

    const comp = await CompanyModel.create({
      name: 'External Co P5',
      email: 'hr@ext.com',
      phone: '+919800004004',
      industry: 'IT',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });
    owner.companyId = comp._id;
    await owner.save();

    const client = await ManagedClient.create({
      companyName: 'External Co P5',
      companyId: comp._id,
      accountOwnerId: mgr._id,
      contactName: 'Owner',
      contactEmail: 'hr@ext.com',
      contactPhone: '+919800004004',
      location: 'Bengaluru',
      createdBy: mgr._id,
    });
    clientId = client.id;

    const reqDoc = await RecruitmentRequestModel.create({
      companyId: comp._id,
      requestedBy: owner._id,
      jobTitle: 'Cloud Architect',
      headcount: 2,
      description: 'Design multi-region cloud infrastructure.',
      skills: ['AWS', 'Terraform'],
      qualifications: 'B.Tech',
      location: 'Bengaluru',
      status: 'commercial_confirmation',
    });
    reqId = reqDoc.id;

    mgrToken = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'mgr.p5@essprout.com', password: 'Password123!' })
    ).body.data.accessToken;
    employerToken = (
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'owner.p5@ext.com', password: 'Password123!' })
    ).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('enforces HR Manager scope boundaries, vacancy creation/assignment, task reassignment & team reporting', async () => {
    // 1. External employer is blocked from HR Manager APIs
    expect(
      (await request(app).get('/api/v1/recruitment/management/overview').set('Authorization', `Bearer ${employerToken}`)).status
    ).toBe(403);

    // 2. HR Manager converts request -> vacancy -> reassigns to in-scope recruiter -> updates status
    const convert = await request(app)
      .post(`/api/v1/recruitment/requests/${reqId}/convert`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ clientId, assignedRecruiterId: recInScopeId, assignedTeam: 'South-Pod' });
    expect(convert.status).toBe(201);
    const vacancyId = convert.body.data._id;

    const statusUpd = await request(app)
      .patch(`/api/v1/recruitment/requirements/${vacancyId}/status`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ status: 'on_hold' });
    expect(statusUpd.status).toBe(200);
    expect(statusUpd.body.data.status).toBe('on_hold');

    // 3. Task assignment within scope succeeds; out-of-scope assignment/reassignment blocked (403)
    const taskOutOfScope = await request(app)
      .post('/api/v1/hrms/tasks')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ title: 'Out of scope task', assignedTo: recOutOfScopeId });
    expect(taskOutOfScope.status).toBe(403);

    const taskInScope = await request(app)
      .post('/api/v1/hrms/tasks')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ title: 'Source Cloud Architects', assignedTo: recInScopeId });
    expect(taskInScope.status).toBe(201);
    const taskId = taskInScope.body.data._id;

    const reassignOut = await request(app)
      .patch(`/api/v1/hrms/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ assignedTo: recOutOfScopeId });
    expect(reassignOut.status).toBe(403);

    // 4. Management overview & team report
    const ov = await request(app)
      .get('/api/v1/recruitment/management/overview')
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(ov.status).toBe(200);
    expect(ov.body.data.assignedClientsCount).toBe(1);

    const report = await request(app)
      .get('/api/v1/recruitment/management/team-report')
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(report.status).toBe(200);
    expect(report.body.data.followUpCompletion.totalTasks).toBe(1);
  });
});
