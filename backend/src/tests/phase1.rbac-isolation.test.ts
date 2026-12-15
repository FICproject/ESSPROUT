import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { Branch, Employee, HrmsTask, LeaveRequest } from '../database/models/Hrms.js';
import { ManagedClient, ManagedRequirement } from '../database/models/ManagedRecruitment.js';

let mongod: MongoMemoryServer;
const app = createApp();

async function loginAs(email: string, password = 'Password123!') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  return res;
}

describe('Phase 1: Complete Auth, Role Redirects, Suspension/Verification & Data Isolation', () => {
  let superAdminToken = '';
  let adminToken = '';
  let candidateToken = '';
  let ownerAToken = '';
  let ownerBToken = '';
  let employerHrAToken = '';
  let hrHeadToken = '';
  let branchManagerToken = '';
  let teamLeaderToken = '';
  let recruiter1Token = '';
  let recruiter2Token = '';

  let branch1Id = '';
  let branch2Id = '';
  let recruiter1Id = '';
  let recruiter2Id = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);

    const [sa, admin, cand, ownerA, ownerB] = await UserModel.create([
      {
        fullName: 'Super Admin',
        email: 'sa.p1@essprout.com',
        phone: '+919800000001',
        passwordHash: pw,
        role: 'super_admin',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Platform Admin',
        email: 'admin.p1@essprout.com',
        phone: '+919800000002',
        passwordHash: pw,
        role: 'admin',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Candidate One',
        email: 'cand.p1@example.com',
        phone: '+919800000003',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Owner Alpha',
        email: 'owner.a@alpha.com',
        phone: '+919800000004',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Owner Beta',
        email: 'owner.b@beta.com',
        phone: '+919800000005',
        passwordHash: pw,
        role: 'company_owner',
        isVerified: true,
        isActive: true,
      },
    ]);

    const [compA, compB] = await CompanyModel.create([
      {
        name: 'Alpha Tech',
        email: 'hr@alpha.com',
        phone: '+919800000004',
        industry: 'IT & Software',
        location: 'Bengaluru',
        ownerId: ownerA._id,
        verificationStatus: 'approved',
      },
      {
        name: 'Beta Corp',
        email: 'hr@beta.com',
        phone: '+919800000005',
        industry: 'BFSI',
        location: 'Mumbai',
        ownerId: ownerB._id,
        verificationStatus: 'approved',
      },
    ]);

    ownerA.companyId = compA._id;
    ownerB.companyId = compB._id;
    await Promise.all([ownerA.save(), ownerB.save()]);

    await UserModel.create({
      fullName: 'Employer HR Alpha',
      email: 'hr.a@alpha.com',
      phone: '+919800000006',
      passwordHash: pw,
      role: 'employer_hr',
      companyId: compA._id,
      isVerified: true,
      isActive: true,
    });

    const [b1, b2] = await Branch.create([
      { name: 'Bengaluru HQ', code: 'BLR-HQ', location: 'Bengaluru' },
      { name: 'Mumbai West', code: 'MUM-W', location: 'Mumbai' },
    ]);
    branch1Id = b1.id;
    branch2Id = b2.id;

    const [hrHead, mgr, tl, rec1, rec2] = await UserModel.create([
      {
        fullName: 'HR Head',
        email: 'hrhead@essprout.com',
        phone: '+919800000010',
        passwordHash: pw,
        role: 'hr_head',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'BLR Recruitment Manager',
        email: 'mgr.blr@essprout.com',
        phone: '+919800000011',
        passwordHash: pw,
        role: 'recruitment_manager',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Team Leader Alpha',
        email: 'tl.alpha@essprout.com',
        phone: '+919800000012',
        passwordHash: pw,
        role: 'team_leader',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Recruiter One',
        email: 'rec1@essprout.com',
        phone: '+919800000013',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Recruiter Two (Mumbai)',
        email: 'rec2@essprout.com',
        phone: '+919800000014',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
    ]);
    recruiter1Id = rec1.id;
    recruiter2Id = rec2.id;

    await Employee.create([
      {
        userId: hrHead._id,
        employeeCode: 'ESS-001',
        department: 'HR',
        designation: 'HR Head',
        branchId: b1._id,
      },
      {
        userId: mgr._id,
        employeeCode: 'ESS-002',
        department: 'Recruitment',
        designation: 'Recruitment Manager',
        branchId: b1._id,
      },
      {
        userId: tl._id,
        employeeCode: 'ESS-003',
        department: 'Recruitment',
        designation: 'Team Leader',
        team: 'Pod-Alpha',
        branchId: b1._id,
        reportingManagerId: mgr._id,
      },
      {
        userId: rec1._id,
        employeeCode: 'ESS-004',
        department: 'Recruitment',
        designation: 'Recruiter',
        team: 'Pod-Alpha',
        branchId: b1._id,
        reportingManagerId: tl._id,
      },
      {
        userId: rec2._id,
        employeeCode: 'ESS-005',
        department: 'Sales-Recruitment',
        designation: 'Recruiter',
        team: 'Pod-Beta',
        branchId: b2._id,
      },
    ]);

    await HrmsTask.create([
      { title: 'Task for Rec1', assignedTo: rec1._id, assignedBy: tl._id },
      { title: 'Task for Rec2', assignedTo: rec2._id, assignedBy: hrHead._id },
    ]);

    await LeaveRequest.create([
      {
        userId: rec1._id,
        leaveType: 'casual',
        startDate: new Date(),
        endDate: new Date(),
        daysCount: 1,
        reason: 'Personal work',
      },
      {
        userId: rec2._id,
        leaveType: 'sick',
        startDate: new Date(),
        endDate: new Date(),
        daysCount: 1,
        reason: 'Fever',
      },
    ]);

    const client = await ManagedClient.create({
      companyName: 'Client X',
      contactName: 'Priya',
      contactEmail: 'priya@clientx.com',
      contactPhone: '+919800000099',
      location: 'Bengaluru',
      createdBy: hrHead._id,
    });
    await ManagedRequirement.create([
      {
        clientId: client._id,
        title: 'Backend Engineer',
        location: 'Bengaluru',
        assignedRecruiterId: rec1._id,
        assignedTeam: 'Pod-Alpha',
        createdBy: hrHead._id,
      },
      {
        clientId: client._id,
        title: 'Mumbai Sales Lead',
        location: 'Mumbai',
        assignedRecruiterId: rec2._id,
        assignedTeam: 'Pod-Beta',
        createdBy: hrHead._id,
      },
    ]);

    superAdminToken = (await loginAs('sa.p1@essprout.com')).body.data.accessToken;
    adminToken = (await loginAs('admin.p1@essprout.com')).body.data.accessToken;
    candidateToken = (await loginAs('cand.p1@example.com')).body.data.accessToken;
    ownerAToken = (await loginAs('owner.a@alpha.com')).body.data.accessToken;
    ownerBToken = (await loginAs('owner.b@beta.com')).body.data.accessToken;
    employerHrAToken = (await loginAs('hr.a@alpha.com')).body.data.accessToken;
    hrHeadToken = (await loginAs('hrhead@essprout.com')).body.data.accessToken;
    branchManagerToken = (await loginAs('mgr.blr@essprout.com')).body.data.accessToken;
    teamLeaderToken = (await loginAs('tl.alpha@essprout.com')).body.data.accessToken;
    recruiter1Token = (await loginAs('rec1@essprout.com')).body.data.accessToken;
    recruiter2Token = (await loginAs('rec2@essprout.com')).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('returns correct portal & dashboardRoute redirect metadata for every role', async () => {
    const sa = await loginAs('sa.p1@essprout.com');
    expect(sa.body.data.user.portal).toBe('admin');
    expect(sa.body.data.user.dashboardRoute).toBe('/');

    const adm = await loginAs('admin.p1@essprout.com');
    expect(adm.body.data.user.portal).toBe('admin');
    expect(adm.body.data.user.dashboardRoute).toBe('/');

    const cand = await loginAs('cand.p1@example.com');
    expect(cand.body.data.user.portal).toBe('candidate');
    expect(cand.body.data.user.dashboardRoute).toBe('/dashboard');

    const owner = await loginAs('owner.a@alpha.com');
    expect(owner.body.data.user.portal).toBe('company');
    expect(owner.body.data.user.userType).toBe('employer');
    expect(owner.body.data.user.dashboardRoute).toBe('/employer/dashboard');
    expect(owner.body.data.user.employeeScope).toBeNull();

    const empHr = await loginAs('hr.a@alpha.com');
    expect(empHr.body.data.user.portal).toBe('company');
    expect(empHr.body.data.user.dashboardRoute).toBe('/employer/dashboard');

    const mgr = await loginAs('mgr.blr@essprout.com');
    expect(mgr.body.data.user.portal).toBe('company');
    expect(mgr.body.data.user.userType).toBe('internal_hr');
    expect(mgr.body.data.user.dashboardRoute).toBe('/hr-manager/dashboard');
    expect(mgr.body.data.user.employeeScope.branchId).toBe(branch1Id);

    const rec = await loginAs('rec1@essprout.com');
    expect(rec.body.data.user.portal).toBe('company');
    expect(rec.body.data.user.userType).toBe('internal_hr');
    expect(rec.body.data.user.dashboardRoute).toBe('/hr/dashboard');
    expect(rec.body.data.user.employeeScope.team).toBe('Pod-Alpha');
  });

  it('rejects unauthenticated requests with 401 and cross-role/cross-portal requests with 403', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/overview')).status).toBe(401);

    // Candidate cannot access admin, employer, or internal HRMS
    expect(
      (await request(app).get('/api/v1/admin/overview').set('Authorization', `Bearer ${candidateToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/companies/me').set('Authorization', `Bearer ${candidateToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/hrms/employees').set('Authorization', `Bearer ${candidateToken}`)).status
    ).toBe(403);

    // External employer cannot access internal HRMS, managed recruitment, or admin
    expect(
      (await request(app).get('/api/v1/hrms/employees').set('Authorization', `Bearer ${ownerAToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/recruitment/requirements').set('Authorization', `Bearer ${employerHrAToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${ownerAToken}`)).status
    ).toBe(403);

    // Internal HR cannot access external company profile or admin platform
    expect(
      (await request(app).get('/api/v1/companies/me').set('Authorization', `Bearer ${hrHeadToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/jobs/company').set('Authorization', `Bearer ${recruiter1Token}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/overview').set('Authorization', `Bearer ${hrHeadToken}`)).status
    ).toBe(403);

    // Admin can access admin overview
    expect(
      (await request(app).get('/api/v1/admin/overview').set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(200);
  });

  it('enforces external company isolation between Company A and Company B', async () => {
    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employerHrAToken}`)
      .send({
        title: 'Alpha Engineer',
        category: 'Engineering',
        description: 'Build scalable backend services in Node.js and MongoDB.',
        skills: ['Node.js'],
        experienceMin: 2,
        experienceMax: 5,
        qualification: 'B.Tech',
        location: 'Bengaluru',
        jobType: 'Full-Time',
      });
    expect(jobRes.status).toBe(201);

    const ownerBApprove = await request(app)
      .patch(`/api/v1/jobs/${jobRes.body.data._id}/decision`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ action: 'approve' });
    expect(ownerBApprove.status).toBe(403);

    const ownerBJobs = await request(app)
      .get('/api/v1/jobs/company')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(ownerBJobs.status).toBe(200);
    expect(ownerBJobs.body.data.length).toBe(0);
  });

  it('enforces internal org scoping by role, branch, team, manager, and assigned work', async () => {
    // HR Head sees all 5 internal employees
    const headEmps = await request(app)
      .get('/api/v1/hrms/employees')
      .set('Authorization', `Bearer ${hrHeadToken}`);
    expect(headEmps.status).toBe(200);
    expect(headEmps.body.data.length).toBe(5);

    // BLR Recruitment Manager sees Bengaluru branch employees (4), not Mumbai rec2
    const mgrEmps = await request(app)
      .get('/api/v1/hrms/employees')
      .set('Authorization', `Bearer ${branchManagerToken}`);
    expect(mgrEmps.status).toBe(200);
    const mgrCodes = mgrEmps.body.data.map((e: { employeeCode: string }) => e.employeeCode);
    expect(mgrCodes).toContain('ESS-004');
    expect(mgrCodes).not.toContain('ESS-005');

    // Team Leader sees Pod-Alpha (self + rec1), not rec2
    const tlEmps = await request(app)
      .get('/api/v1/hrms/employees')
      .set('Authorization', `Bearer ${teamLeaderToken}`);
    expect(tlEmps.body.data.map((e: { employeeCode: string }) => e.employeeCode)).toEqual(
      expect.arrayContaining(['ESS-003', 'ESS-004'])
    );
    expect(tlEmps.body.data.some((e: { employeeCode: string }) => e.employeeCode === 'ESS-005')).toBe(false);

    // Recruiter 1 only sees self employee record, own tasks, own leaves, and assigned requirements
    const rec1Emps = await request(app)
      .get('/api/v1/hrms/employees')
      .set('Authorization', `Bearer ${recruiter1Token}`);
    expect(rec1Emps.body.data.length).toBe(1);
    expect(rec1Emps.body.data[0].employeeCode).toBe('ESS-004');

    const rec1Tasks = await request(app)
      .get('/api/v1/hrms/tasks')
      .set('Authorization', `Bearer ${recruiter1Token}`);
    expect(rec1Tasks.body.data.length).toBe(1);
    expect(rec1Tasks.body.data[0].title).toBe('Task for Rec1');

    const rec1Leaves = await request(app)
      .get('/api/v1/hrms/leaves')
      .set('Authorization', `Bearer ${recruiter1Token}`);
    expect(rec1Leaves.body.data.length).toBe(1);
    expect(rec1Leaves.body.data[0].userId._id).toBe(recruiter1Id);

    const rec2Reqs = await request(app)
      .get('/api/v1/recruitment/requirements')
      .set('Authorization', `Bearer ${recruiter2Token}`);
    expect(rec2Reqs.body.data.length).toBe(1);
    expect(rec2Reqs.body.data[0].assignedRecruiterId._id).toBe(recruiter2Id);
  });

  it('enforces verification & suspension status and centralised admin user management', async () => {
    // Admin creates a new unverified internal user
    const createRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        fullName: 'New Recruiter',
        email: 'newrec@essprout.com',
        phone: '9800000055',
        password: 'Password123!',
        role: 'recruiter',
        isVerified: false,
        employee: {
          department: 'Recruitment',
          designation: 'Junior Recruiter',
          branchId: branch2Id,
        },
      });
    expect(createRes.status).toBe(201);
    const newUserId = createRes.body.data.id;

    // Unverified user blocked at login with 403 ACCOUNT_UNVERIFIED
    const unverifiedLogin = await loginAs('newrec@essprout.com');
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.code).toBe('ACCOUNT_UNVERIFIED');

    // Admin verifies user
    const verifyRes = await request(app)
      .patch(`/api/v1/admin/users/${newUserId}/verify`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isVerified: true });
    expect(verifyRes.status).toBe(200);

    const verifiedLogin = await loginAs('newrec@essprout.com');
    expect(verifiedLogin.status).toBe(200);
    const newToken = verifiedLogin.body.data.accessToken;

    // Admin suspends user -> existing access token immediately rejected (403) and login blocked
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/users/${newUserId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: false, reason: 'Policy violation' });
    expect(suspendRes.status).toBe(200);

    const meAfterSuspend = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newToken}`);
    expect(meAfterSuspend.status).toBe(403);

    const loginAfterSuspend = await loginAs('newrec@essprout.com');
    expect(loginAfterSuspend.status).toBe(403);
    expect(loginAfterSuspend.body.code).toBe('ACCOUNT_SUSPENDED');
  });
});
