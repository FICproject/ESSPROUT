import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { OtpLogModel, RoleModel, SessionModel } from '../database/models/Identity.js';
import { AuditLog } from '../database/models/AuditLog.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 1: Identity, RBAC, Master Data, Storage & Audit', () => {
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

  it('seeds all 15 baseline roles and serves OpenAPI docs & master configs', async () => {
    const roleCount = await RoleModel.countDocuments();
    expect(roleCount).toBe(15);

    const openApiRes = await request(app).get('/api/v1/openapi.json');
    expect(openApiRes.status).toBe(200);
    expect(openApiRes.body.openapi).toBe('3.0.3');

    const configRes = await request(app).get('/api/v1/master-data/configs?category=industry');
    expect(configRes.status).toBe(200);
    expect(configRes.body.data.length).toBeGreaterThan(0);
  });

  it('enforces consent, OTP logs, session rotation, logout revocation, password recovery & RBAC 403', async () => {
    // Reject registration without terms acceptance
    const noConsent = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test User',
      email: 'noconsent@example.com',
      phone: '9876543211',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: false,
      privacyAccepted: true,
    });
    expect(noConsent.status).toBe(400);

    // Register with consent
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Kavya Nair',
      email: 'kavya@example.com',
      phone: '9876543212',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
      communicationConsent: true,
    });
    expect(reg.status).toBe(201);
    expect(reg.headers['x-request-id']).toBeTruthy();

    const otpLog = await OtpLogModel.findOne({ email: 'kavya@example.com' });
    expect(otpLog?.status).toBe('sent');

    // Verify OTP
    const verify = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'kavya@example.com', otp: reg.body.data.devOtp });
    expect(verify.status).toBe(200);

    // Login & check SessionModel
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'kavya@example.com', password: 'Password123!' });
    expect(login.status).toBe(200);
    const { accessToken, refreshToken } = login.body.data;
    expect(await SessionModel.countDocuments({ isRevoked: false })).toBeGreaterThanOrEqual(1);

    // Candidate rejected with 403 on admin & master-data roles endpoints
    const forbiddenAdmin = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    const forbiddenRoles = await request(app)
      .get('/api/v1/master-data/roles')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(forbiddenRoles.status).toBe(403);

    // Storage file size validation (>5MB rejected)
    const oversized = await request(app)
      .post('/api/v1/storage/signed-upload')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        category: 'resume',
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 10 * 1024 * 1024,
      });
    expect(oversized.status).toBe(400);

    // Logout revokes session and refresh token
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logout.status).toBe(200);

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refreshAfterLogout.status).toBe(401);

    // Password recovery flow
    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'kavya@example.com' });
    expect(forgot.status).toBe(200);

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'kavya@example.com',
        otp: forgot.body.data.devOtp,
        newPassword: 'NewPassword456!',
      });
    expect(reset.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'kavya@example.com', password: 'NewPassword456!' });
    expect(loginNew.status).toBe(200);

    // Verify AuditLog recorded privileged/auth events with requestId
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await UserModel.create({
      fullName: 'Super Admin',
      email: 'sa@essprout.com',
      phone: '+919999900099',
      passwordHash: adminHash,
      role: 'super_admin',
      isVerified: true,
      isActive: true,
    });
    const logs = await AuditLog.find({ action: 'USER_PASSWORD_RESET' }).lean();
    expect(logs.length).toBe(1);
    expect(logs[0].requestId).toBeTruthy();
  }, 30000);
});
