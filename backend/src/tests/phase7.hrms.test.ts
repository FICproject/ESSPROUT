import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { Employee } from '../database/models/Hrms.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 7: HRMS Lifecycle, Attendance, Leave, Tasks, Live KPIs & Payroll', () => {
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

  it('runs org, employee lifecycle, attendance correction, leave balance, tasks, live KPIs, payroll & exit deactivation', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);

    await UserModel.create({
      fullName: 'HR Ops Manager',
      email: 'hrops7@essprout.com',
      phone: '+919999977771',
      passwordHash: hash,
      role: 'hr_operations_manager',
      isVerified: true,
      isActive: true,
    });
    const recUser = await UserModel.create({
      fullName: 'Recruiter Seven',
      email: 'rec7@essprout.com',
      phone: '+919999977772',
      passwordHash: hash,
      role: 'recruiter',
      isVerified: true,
      isActive: true,
    });

    const mgrToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'hrops7@essprout.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const recToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'rec7@essprout.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;

    // 1. Org Structure & Employee Onboarding (auto-generated employeeCode) + Transfer
    const branchRes = await request(app)
      .post('/api/v1/hrms/branches')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ name: 'Bengaluru HQ', code: 'BLR01', location: 'Bengaluru' });
    expect(branchRes.status).toBe(201);

    const empRes = await request(app)
      .post('/api/v1/hrms/employees')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({
        userId: recUser.id,
        department: 'Recruitment',
        designation: 'Senior Recruiter',
        team: 'Tech Hiring',
        branchId: branchRes.body.data._id,
      });
    expect(empRes.status).toBe(201);
    expect(empRes.body.data.employeeCode).toMatch(/^EMP-/);
    const empId = empRes.body.data._id as string;

    const transferRes = await request(app)
      .patch(`/api/v1/hrms/employees/${empId}/transfer`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ team: 'Enterprise Hiring', reason: 'Pod expansion' });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.transferHistory.length).toBe(1);

    // 2. Attendance Check-in + Correction Request + Manager Approval
    const checkIn = await request(app)
      .post('/api/v1/hrms/attendance/check-in')
      .set('Authorization', `Bearer ${recToken}`);
    expect(checkIn.status).toBe(201);
    const attId = checkIn.body.data._id as string;

    const corrReq = await request(app)
      .post(`/api/v1/hrms/attendance/${attId}/correction`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        requestedCheckInAt: new Date(Date.now() - 3600000).toISOString(),
        reason: 'Biometric sync delay',
      });
    expect(corrReq.status).toBe(200);

    const corrDec = await request(app)
      .patch(`/api/v1/hrms/attendance/${attId}/correction-decision`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ status: 'approved' });
    expect(corrDec.status).toBe(200);
    expect(corrDec.body.data.correctionRequest.status).toBe('approved');

    // 3. Leave Request + Role-scoped RBAC (recruiter cannot approve) + Balance Deduction
    const leaveReq = await request(app)
      .post('/api/v1/hrms/leaves')
      .set('Authorization', `Bearer ${recToken}`)
      .send({
        leaveType: 'casual',
        startDate: '2026-12-20',
        endDate: '2026-12-21',
        reason: 'Family function',
      });
    expect(leaveReq.status).toBe(201);
    const leaveId = leaveReq.body.data._id as string;

    const recApproveForbidden = await request(app)
      .patch(`/api/v1/hrms/leaves/${leaveId}/decision`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ status: 'approved' });
    expect(recApproveForbidden.status).toBe(403);

    const mgrApproveLeave = await request(app)
      .patch(`/api/v1/hrms/leaves/${leaveId}/decision`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ status: 'approved', reason: 'Approved' });
    expect(mgrApproveLeave.status).toBe(200);

    const empAfterLeave = await Employee.findById(empId);
    expect(empAfterLeave?.leaveBalances.casual).toBe(10);

    // 4. Tasks, Configurable Targets & Live KPI Computation
    const taskRes = await request(app)
      .post('/api/v1/hrms/tasks')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ title: 'Source 5 Go Engineers', assignedTo: recUser.id, priority: 'high' });
    expect(taskRes.status).toBe(201);

    await request(app)
      .patch(`/api/v1/hrms/tasks/${taskRes.body.data._id}/status`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ status: 'completed' });

    const periodKey = new Date().toISOString().slice(0, 7);
    await request(app)
      .post('/api/v1/hrms/targets')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ roleCode: 'recruiter', periodKey, metricKey: 'tasksCompleted', targetValue: 5 });

    const kpiRes = await request(app)
      .get(`/api/v1/hrms/performance/live?userId=${recUser.id}&periodKey=${periodKey}`)
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(kpiRes.status).toBe(200);
    expect(kpiRes.body.data.metrics.tasksCompleted).toBe(1);
    expect(kpiRes.body.data.configuredTargets.length).toBe(1);

    // 5. Payroll Foundation
    await request(app)
      .post('/api/v1/hrms/payroll/salary-structures')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({
        employeeUserId: recUser.id,
        basicINR: 50000,
        hraINR: 20000,
        allowances: [{ name: 'Internet', amountINR: 2000 }],
        deductions: [{ name: 'Professional Tax', amountINR: 200 }],
      });

    const payrollRes = await request(app)
      .post('/api/v1/hrms/payroll/periods')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ periodKey, startDate: `${periodKey}-01`, endDate: `${periodKey}-28` });
    expect(payrollRes.status).toBe(201);
    expect(payrollRes.body.data.entries[0].netINR).toBe(71800);

    // 6. Resignation & Exit Completion -> Automated User Access Deactivation
    await request(app)
      .post('/api/v1/hrms/employees/me/resign')
      .set('Authorization', `Bearer ${recToken}`)
      .send({ lastWorkingDate: '2026-12-31', handoverNotes: 'All pipelines handed over' });

    const exitRes = await request(app)
      .patch(`/api/v1/hrms/employees/${empId}/resignation-decision`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ status: 'completed', reason: 'Exit formalities done' });
    expect(exitRes.status).toBe(200);
    expect(exitRes.body.data.status).toBe('exited');

    const deactivatedUser = await UserModel.findById(recUser._id);
    expect(deactivatedUser?.isActive).toBe(false);
    // Employee record retained
    expect(await Employee.findById(empId)).toBeTruthy();
  }, 30000);
});
