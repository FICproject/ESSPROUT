import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { UserModel } from '../database/models/User.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('ESSPROUT End-to-End Platform Flows', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('runs full candidate, employer, managed recruitment, HRMS, location, storage & admin flows', async () => {
    // 1. Seed Super Admin & Recruiter
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await UserModel.create({
      fullName: 'Platform Super Admin',
      email: 'superadmin@essprout.com',
      phone: '+919999900001',
      passwordHash: adminHash,
      role: 'super_admin',
      isVerified: true,
      isActive: true,
    });

    await UserModel.create({
      fullName: 'Lead Recruiter',
      email: 'recruiter@essprout.com',
      phone: '+919999900002',
      passwordHash: adminHash,
      role: 'recruiter',
      isVerified: true,
      isActive: true,
    });

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@essprout.com', password: 'AdminPass123!' });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    // 2. DB-driven Location Master
    const locRes = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        country: 'India',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        cityTown: 'Bengaluru',
        pincode: '560001',
      });
    expect(locRes.status).toBe(201);

    const locHierarchy = await request(app).get('/api/v1/locations/hierarchy?country=India');
    expect(locHierarchy.status).toBe(200);
    expect(locHierarchy.body.data).toContain('Karnataka');

    // 3. Candidate registration + OTP verification + Login + Refresh Token rotation
    const candReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9876543210',
      password: 'Password123!',
      role: 'candidate',
    });
    expect(candReg.status).toBe(201);
    expect(candReg.body.data.phone).toBe('+919876543210');
    const devOtp = candReg.body.data.devOtp as string;

    const otpVerify = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'aarav@example.com', otp: devOtp });
    expect(otpVerify.status).toBe(200);

    const candLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'aarav@example.com', password: 'Password123!' });
    expect(candLogin.status).toBe(200);
    const candToken = candLogin.body.data.accessToken as string;
    const candRefresh = candLogin.body.data.refreshToken as string;
    const candUserId = candLogin.body.data.user.id as string;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: candRefresh });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // 4. Private S3 Signed Upload & Download URLs
    const uploadUrlRes = await request(app)
      .post('/api/v1/storage/signed-upload')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ category: 'resume', fileName: 'aarav-cv.pdf' });
    expect(uploadUrlRes.status).toBe(200);
    expect(uploadUrlRes.body.data.key).toContain('resume/');

    // 5. Employer Owner A + Company A + Employer HR A + Mandatory Job Approval
    const ownerAReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Owner Alpha',
      email: 'owner.a@alpha.in',
      phone: '9876500001',
      password: 'Password123!',
      role: 'company_owner',
    });
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'owner.a@alpha.in',
      otp: ownerAReg.body.data.devOtp,
    });
    const ownerALogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner.a@alpha.in', password: 'Password123!' });
    let ownerAToken = ownerALogin.body.data.accessToken as string;

    const compARes = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Alpha Tech Pvt Ltd',
        email: 'hr@alpha.in',
        phone: '9876500002',
        industry: 'IT & Software',
        location: 'Bengaluru',
      });
    expect(compARes.status).toBe(201);
    const companyAId = compARes.body.data._id as string;

    // Super Admin approves Company A
    const verifyCompRes = await request(app)
      .patch(`/api/v1/companies/${companyAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reason: 'Verified GST & incorporation docs' });
    expect(verifyCompRes.status).toBe(200);

    // Re-login Owner A to get companyId claim in JWT
    const ownerALogin2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner.a@alpha.in', password: 'Password123!' });
    ownerAToken = ownerALogin2.body.data.accessToken as string;

    // Owner A creates HR A
    const hrARes = await request(app)
      .post('/api/v1/companies/hr-accounts')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        fullName: 'HR Alpha',
        email: 'hr.a@alpha.in',
        phone: '9876500003',
        password: 'Password123!',
      });
    expect(hrARes.status).toBe(201);

    const hrALogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'hr.a@alpha.in', password: 'Password123!' });
    const hrAToken = hrALogin.body.data.accessToken as string;

    // HR A creates job -> pending_approval
    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({
        title: 'Backend Engineer Node.js',
        category: 'IT & Software',
        description: 'Build scalable Node.js and MongoDB APIs for Essprout.',
        skills: ['Node.js', 'MongoDB', 'TypeScript'],
        experienceMin: 2,
        experienceMax: 5,
        qualification: 'B.Tech',
        salaryMin: 1200000,
        salaryMax: 1800000,
        location: 'Bengaluru',
        jobType: 'Full-Time',
        workMode: 'Hybrid',
      });
    expect(jobRes.status).toBe(201);
    expect(jobRes.body.data.status).toBe('pending_approval');
    const jobId = jobRes.body.data._id as string;

    // HR A cannot approve their own job (RBAC)
    const hrApproveAttempt = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ action: 'approve' });
    expect(hrApproveAttempt.status).toBe(403);

    // Owner A approves job -> published
    const ownerApprove = await request(app)
      .patch(`/api/v1/jobs/${jobId}/decision`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ action: 'approve' });
    expect(ownerApprove.status).toBe(200);
    expect(ownerApprove.body.data.status).toBe('published');

    // 6. Candidate applies for free (without any paid service)
    const applyRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ jobId });
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.data.status).toBe('applied');
    expect(applyRes.body.data.hiringChannel).toBe('direct');
    const appId = applyRes.body.data._id as string;

    // Invalid state transition rejected (applied -> selected directly is invalid)
    const invalidAppTransition = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ status: 'selected' });
    expect(invalidAppTransition.status).toBe(400);

    // Valid transition: applied -> shortlisted
    const validAppTransition = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${hrAToken}`)
      .send({ status: 'shortlisted', reason: 'Strong Node.js profile' });
    expect(validAppTransition.status).toBe(200);

    // 7. Company B isolation check (cannot view Company A's applications)
    const ownerBReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Owner Beta',
      email: 'owner.b@beta.in',
      phone: '9876500009',
      password: 'Password123!',
      role: 'company_owner',
    });
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'owner.b@beta.in',
      otp: ownerBReg.body.data.devOtp,
    });
    const ownerBLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner.b@beta.in', password: 'Password123!' });
    const ownerBToken = ownerBLogin.body.data.accessToken as string;

    await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({
        name: 'Beta Corp',
        email: 'hr@beta.in',
        phone: '9876500010',
        industry: 'Finance',
        location: 'Mumbai',
      });
    const ownerBLogin2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner.b@beta.in', password: 'Password123!' });
    const ownerBToken2 = ownerBLogin2.body.data.accessToken as string;

    const crossCompanyPatch = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${ownerBToken2}`)
      .send({ status: 'rejected', reason: 'Cross-tenant attempt' });
    expect(crossCompanyPatch.status).toBe(403);

    // 8. Essprout-Managed Recruitment (separate from Direct Hiring)
    const recLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'recruiter@essprout.com', password: 'AdminPass123!' });
    const recToken = recLogin.body.data.accessToken as string;

    const clientRes = await request(app)
      .post('/api/v1/recruitment/clients')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        companyName: 'Enterprise Client Ltd',
        contactName: 'Priya Nair',
        contactEmail: 'priya@enterprise.in',
        contactPhone: '9876512345',
        location: 'Hyderabad',
      });
    expect(clientRes.status).toBe(201);

    const reqRes = await request(app)
      .post('/api/v1/recruitment/requirements')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        clientId: clientRes.body.data._id,
        title: 'Tech Lead',
        location: 'Hyderabad',
        openings: 2,
      });
    expect(reqRes.status).toBe(201);

    const subRes = await request(app)
      .post('/api/v1/recruitment/submissions')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        requirementId: reqRes.body.data._id,
        candidateId: candUserId,
      });
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.hiringChannel).toBe('managed');

    // 9. HRMS Attendance Check-in
    const checkInRes = await request(app)
      .post('/api/v1/hrms/attendance/check-in')
      .set('Authorization', `Bearer ${recToken}`);
    expect(checkInRes.status).toBe(201);

    // 10. Super Admin Overview & Audit Logs
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.totalCompanies).toBe(2);
    expect(overviewRes.body.data.totalApplications).toBe(1);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThan(0);
  }, 30000);
});
