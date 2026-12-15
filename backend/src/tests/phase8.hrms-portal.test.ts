import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { Branch, Employee } from '../database/models/Hrms.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 8: Internal HRMS (Org Scope, Attendance Reports, Leave Calendar, Task Comments & Performance Restrictions)', () => {
  let hrMgrToken = '';
  let rec1Token = '';
  let rec2Id = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [b1, b2] = await Branch.create([
      { name: 'BLR', code: 'BLR8', location: 'Bengaluru' },
      { name: 'DEL', code: 'DEL8', location: 'Delhi' },
    ]);

    const [hrMgr, rec1, rec2] = await UserModel.create([
      {
        fullName: 'HR Ops P8',
        email: 'hrops.p8@essprout.com',
        phone: '+919800007001',
        passwordHash: pw,
        role: 'hr_operations_manager',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Rec1 P8',
        email: 'rec1.p8@essprout.com',
        phone: '+919800007002',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Rec2 P8',
        email: 'rec2.p8@essprout.com',
        phone: '+919800007003',
        passwordHash: pw,
        role: 'recruiter',
        isVerified: true,
        isActive: true,
      },
    ]);
    rec2Id = rec2.id;

    await Employee.create([
      { userId: hrMgr._id, employeeCode: 'P8-MGR', department: 'HR', designation: 'HR Ops Manager', branchId: b1._id },
      { userId: rec1._id, employeeCode: 'P8-R1', department: 'Recruitment', designation: 'Recruiter', branchId: b1._id },
      { userId: rec2._id, employeeCode: 'P8-R2', department: 'Recruitment', designation: 'Recruiter', branchId: b2._id },
    ]);

    hrMgrToken = (await request(app).post('/api/v1/auth/login').send({ email: 'hrops.p8@essprout.com', password: 'Password123!' })).body.data.accessToken;
    rec1Token = (await request(app).post('/api/v1/auth/login').send({ email: 'rec1.p8@essprout.com', password: 'Password123!' })).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('enforces performance access restrictions, task comments, leave calendar & attendance reports', async () => {
    // 1. Recruiter 1 cannot view Recruiter 2's live performance metrics (403)
    const forbiddenPerf = await request(app)
      .get(`/api/v1/hrms/performance/live?userId=${rec2Id}`)
      .set('Authorization', `Bearer ${rec1Token}`);
    expect(forbiddenPerf.status).toBe(403);

    // Recruiter 1 can view own performance
    const ownPerf = await request(app)
      .get('/api/v1/hrms/performance/live')
      .set('Authorization', `Bearer ${rec1Token}`);
    expect(ownPerf.status).toBe(200);

    // 2. Task comments & overdue filter
    const taskRes = await request(app)
      .post('/api/v1/hrms/tasks')
      .set('Authorization', `Bearer ${hrMgrToken}`)
      .send({
        title: 'Overdue Task Test',
        assignedTo: rec2Id,
        dueDate: new Date(Date.now() - 86400000).toISOString(),
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data._id;

    const commentRes = await request(app)
      .post(`/api/v1/hrms/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${hrMgrToken}`)
      .send({ text: 'Please prioritize this today.' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.comments.length).toBe(1);

    const overdueRes = await request(app)
      .get('/api/v1/hrms/tasks?overdue=true')
      .set('Authorization', `Bearer ${hrMgrToken}`);
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.length).toBe(1);

    // 3. Attendance check-in & report + leave calendar
    await request(app).post('/api/v1/hrms/attendance/check-in').set('Authorization', `Bearer ${rec1Token}`);
    const attReport = await request(app)
      .get('/api/v1/hrms/attendance/report')
      .set('Authorization', `Bearer ${hrMgrToken}`);
    expect(attReport.status).toBe(200);
    expect(attReport.body.data.length).toBe(1);

    const calRes = await request(app)
      .get('/api/v1/hrms/leaves/calendar')
      .set('Authorization', `Bearer ${hrMgrToken}`);
    expect(calRes.status).toBe(200);
  });
});
