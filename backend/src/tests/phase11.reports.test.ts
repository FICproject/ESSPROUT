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
import { Branch, Employee } from '../database/models/Hrms.js';
import { ManagedClient, ManagedRequirement } from '../database/models/ManagedRecruitment.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 11: Role-Based Reports & Analytics', () => {
  let adminToken = '';
  let mgrToken = '';
  let recToken = '';
  let employerToken = '';
  let candToken = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [b1] = await Branch.create([{ name: 'BLR', code: 'BLR11', location: 'Bengaluru' }]);
    const [admin, mgr, rec, owner, cand] = await UserModel.create([
      { fullName: 'Admin 11', email: 'admin11@essprout.com', phone: '+919800009001', passwordHash: pw, role: 'super_admin', isVerified: true, isActive: true },
      { fullName: 'Mgr 11', email: 'mgr11@essprout.com', phone: '+919800009002', passwordHash: pw, role: 'recruitment_manager', isVerified: true, isActive: true },
      { fullName: 'Rec 11', email: 'rec11@essprout.com', phone: '+919800009003', passwordHash: pw, role: 'recruiter', isVerified: true, isActive: true },
      { fullName: 'Owner 11', email: 'owner11@co.in', phone: '+919800009004', passwordHash: pw, role: 'company_owner', isVerified: true, isActive: true },
      { fullName: 'Cand 11', email: 'cand11@example.com', phone: '+919800009005', passwordHash: pw, role: 'candidate', isVerified: true, isActive: true },
    ]);

    await Employee.create([
      { userId: mgr._id, employeeCode: 'P11-M', department: 'Recruitment', designation: 'Manager', branchId: b1._id },
      { userId: rec._id, employeeCode: 'P11-R', department: 'Recruitment', designation: 'Recruiter', branchId: b1._id, reportingManagerId: mgr._id },
    ]);

    const comp = await CompanyModel.create({
      name: 'Report Co',
      email: 'hr@reportco.in',
      phone: '+919800009004',
      industry: 'IT',
      location: 'Bengaluru',
      ownerId: owner._id,
      verificationStatus: 'approved',
    });
    owner.companyId = comp._id;
    await owner.save();

    const job = await JobModel.create({
      title: 'Data Analyst',
      category: 'Analytics',
      description: 'Analyze recruitment metrics.',
      skills: ['SQL'],
      qualification: 'B.Sc',
      location: 'Bengaluru',
      jobType: 'Full-Time',
      workMode: 'Remote',
      companyId: comp._id,
      createdBy: owner._id,
      status: 'published',
    });

    await ApplicationModel.create({
      jobId: job._id,
      candidateId: cand._id,
      companyId: comp._id,
      status: 'shortlisted',
      history: [{ status: 'applied', changedBy: cand._id, changedAt: new Date() }],
    });

    const client = await ManagedClient.create({
      companyId: comp._id,
      companyName: 'Report Co',
      contactName: 'Owner 11',
      contactEmail: 'hr@reportco.in',
      contactPhone: '+919800009004',
      location: 'Bengaluru',
      createdBy: mgr._id,
    });
    await ManagedRequirement.create({
      clientId: client._id,
      title: 'ML Engineer',
      location: 'Bengaluru',
      assignedRecruiterId: rec._id,
      createdBy: mgr._id,
    });

    adminToken = (await request(app).post('/api/v1/auth/login').send({ email: 'admin11@essprout.com', password: 'Password123!' })).body.data.accessToken;
    mgrToken = (await request(app).post('/api/v1/auth/login').send({ email: 'mgr11@essprout.com', password: 'Password123!' })).body.data.accessToken;
    recToken = (await request(app).post('/api/v1/auth/login').send({ email: 'rec11@essprout.com', password: 'Password123!' })).body.data.accessToken;
    employerToken = (await request(app).post('/api/v1/auth/login').send({ email: 'owner11@co.in', password: 'Password123!' })).body.data.accessToken;
    candToken = (await request(app).post('/api/v1/auth/login').send({ email: 'cand11@example.com', password: 'Password123!' })).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('serves accurate role-scoped reports and enforces role boundaries', async () => {
    // 1. Admin reports + CSV export
    const adminMkt = await request(app).get('/api/v1/reports/marketplace').set('Authorization', `Bearer ${adminToken}`);
    expect(adminMkt.status).toBe(200);
    expect(adminMkt.body.data.metrics.publishedJobs).toBe(1);
    expect(adminMkt.body.data.metrics.totalApplications).toBe(1);

    const csvRes = await request(app).get('/api/v1/reports/marketplace/export').set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');

    // 2. HR Manager report (paginated & scoped)
    const mgrRep = await request(app).get('/api/v1/reports/role/hr-manager?page=1&limit=10').set('Authorization', `Bearer ${mgrToken}`);
    expect(mgrRep.status).toBe(200);
    expect(mgrRep.body.data.metrics.totalVacancies).toBe(1);
    expect(mgrRep.body.meta.total).toBe(1);

    // 3. HR Employee personal report
    const recRep = await request(app).get('/api/v1/reports/role/hr-employee').set('Authorization', `Bearer ${recToken}`);
    expect(recRep.status).toBe(200);
    expect(recRep.body.data.assignedVacancies).toBe(1);

    // 4. Employer report
    const empRep = await request(app).get('/api/v1/reports/role/employer').set('Authorization', `Bearer ${employerToken}`);
    expect(empRep.status).toBe(200);
    expect(empRep.body.data.totalApplicants).toBe(1);
    expect(empRep.body.data.shortlistedApplicants).toBe(1);

    // 5. Candidate analytics
    const candRep = await request(app).get('/api/v1/reports/role/candidate').set('Authorization', `Bearer ${candToken}`);
    expect(candRep.status).toBe(200);
    expect(candRep.body.data.totalApplications).toBe(1);
    expect(candRep.body.data.statusBreakdown.shortlisted).toBe(1);

    // 6. Role boundary enforcement
    expect((await request(app).get('/api/v1/reports/role/employer').set('Authorization', `Bearer ${candToken}`)).status).toBe(403);
    expect((await request(app).get('/api/v1/reports/role/hr-manager').set('Authorization', `Bearer ${employerToken}`)).status).toBe(403);
    expect((await request(app).get('/api/v1/reports/marketplace').set('Authorization', `Bearer ${employerToken}`)).status).toBe(403);
  });
});
