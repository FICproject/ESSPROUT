import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { dispatchNotification } from '../services/notification.service.js';
import { UserModel } from '../database/models/User.js';
import { DeliveryLogModel } from '../database/models/Notifications.js';
import { AuditLog } from '../database/models/AuditLog.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 9: Multi-Channel Notifications, PII Stripping & 8 Reporting Modules', () => {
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

  it('strips PII, enforces channel preferences/consent, and serves all 8 reports + audited CSV exports', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);

    await UserModel.create({
      fullName: 'Admin Nine',
      email: 'admin9@essprout.com',
      phone: '+919999999991',
      passwordHash: hash,
      role: 'super_admin',
      isVerified: true,
      isActive: true,
    });

    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Candidate Nine',
      email: 'cand9@example.com',
      phone: '9876599992',
      password: 'Password123!',
      role: 'candidate',
      termsAccepted: true,
      privacyAccepted: true,
    });
    expect(regRes.status).toBe(201);
    const candId = regRes.body.data.id as string;
    await request(app).post('/api/v1/auth/otp/verify').send({
      email: 'cand9@example.com',
      otp: regRes.body.data.devOtp,
    });

    const adminToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'admin9@essprout.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const candToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'cand9@example.com', password: 'Password123!' })
    ).body.data.accessToken as string;

    // 1. Update Preferences (enable WhatsApp consent, disable SMS)
    const prefRes = await request(app)
      .put('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${candToken}`)
      .send({
        inApp: true,
        email: true,
        sms: false,
        push: false,
        whatsappConsent: true,
        language: 'en',
      });
    expect(prefRes.status).toBe(200);

    // 2. Dispatch notification with PII -> verify PII is stripped & channel logs match preferences
    await dispatchNotification({
      userId: candId,
      eventKey: 'INTERVIEW_SCHEDULED',
      title: 'Interview Alert',
      message: 'Call +919876599992 or email hr@secret.com with resume/123/cv.pdf',
      type: 'interview',
    });

    const notifMe = await request(app)
      .get('/api/v1/notifications/me')
      .set('Authorization', `Bearer ${candToken}`);
    expect(notifMe.status).toBe(200);
    expect(notifMe.body.data.unreadCount).toBe(2); // registration + interview
    const latestMsg = notifMe.body.data.items[0].message as string;
    expect(latestMsg).not.toContain('9876599992');
    expect(latestMsg).not.toContain('hr@secret.com');
    expect(latestMsg).not.toContain('resume/123/cv.pdf');
    expect(latestMsg).toContain('[REDACTED_PHONE]');

    const waLog = await DeliveryLogModel.findOne({
      userId: candId,
      eventKey: 'INTERVIEW_SCHEDULED',
      channel: 'whatsapp',
    });
    const smsLog = await DeliveryLogModel.findOne({
      userId: candId,
      eventKey: 'INTERVIEW_SCHEDULED',
      channel: 'sms',
    });
    expect(waLog?.status).toBe('sent');
    expect(smsLog?.status).toBe('skipped_preference');

    await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${candToken}`);

    // 3. All 8 Reporting Modules + Audited CSV Export + RBAC 403 check
    const modules = [
      'marketplace',
      'employer',
      'recruitment_funnel',
      'hr_performance',
      'client_service',
      'hrms',
      'finance',
      'career_services',
    ];
    for (const mod of modules) {
      const r = await request(app)
        .get(`/api/v1/reports/${mod}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(r.status).toBe(200);
      expect(r.body.data.definition).toBeTruthy();
      expect(r.body.data.metrics).toBeTruthy();
    }

    const forbiddenReport = await request(app)
      .get('/api/v1/reports/finance')
      .set('Authorization', `Bearer ${candToken}`);
    expect(forbiddenReport.status).toBe(403);

    const csvExport = await request(app)
      .get('/api/v1/reports/finance/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvExport.status).toBe(200);
    expect(csvExport.headers['content-type']).toContain('text/csv');
    expect(csvExport.text).toContain('metric,value');

    const exportAudit = await AuditLog.findOne({ action: 'REPORT_EXPORTED', targetId: 'finance' });
    expect(exportAudit).toBeTruthy();
  }, 30000);
});
