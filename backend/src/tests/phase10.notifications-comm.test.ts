import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { dispatchNotification } from '../services/notification.service.js';
import { UserModel } from '../database/models/User.js';
import { NotificationModel } from '../database/models/CandidateExtras.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 10: Notifications & Communication (Templates, Deduplication, Read/Unread & Logs)', () => {
  let adminToken = '';
  let candToken = '';
  let candId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedBaselineRbacAndMasterData();

    const pw = await bcrypt.hash('Password123!', 10);
    const [admin, cand] = await UserModel.create([
      {
        fullName: 'Admin P10',
        email: 'admin.p10@essprout.com',
        phone: '+919800008001',
        passwordHash: pw,
        role: 'super_admin',
        isVerified: true,
        isActive: true,
      },
      {
        fullName: 'Cand P10',
        email: 'cand.p10@example.com',
        phone: '+919800008002',
        passwordHash: pw,
        role: 'candidate',
        isVerified: true,
        isActive: true,
      },
    ]);
    candId = cand.id;

    adminToken = (await request(app).post('/api/v1/auth/login').send({ email: 'admin.p10@essprout.com', password: 'Password123!' })).body.data.accessToken;
    candToken = (await request(app).post('/api/v1/auth/login').send({ email: 'cand.p10@example.com', password: 'Password123!' })).body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('supports template rendering, duplicate prevention, read/unread toggle, mandatory transactional delivery & role-based delivery logs', async () => {
    // 1. Admin creates a reusable template
    const tplRes = await request(app)
      .post('/api/v1/notifications/templates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventKey: 'CUSTOM_OFFER',
        channel: 'in_app',
        subject: 'Offer for {{role}}',
        bodyTemplate: 'Congratulations {{name}}, your offer is ready.',
      });
    expect(tplRes.status).toBe(201);

    // 2. Dispatch with variables + dedupeKey twice -> only 1 notification created
    await dispatchNotification({
      userId: candId,
      eventKey: 'CUSTOM_OFFER',
      title: 'Fallback',
      message: 'Fallback',
      dedupeKey: 'offer-101',
      variables: { role: 'Engineer', name: 'Aarav' },
    });
    await dispatchNotification({
      userId: candId,
      eventKey: 'CUSTOM_OFFER',
      title: 'Fallback',
      message: 'Fallback',
      dedupeKey: 'offer-101',
      variables: { role: 'Engineer', name: 'Aarav' },
    });

    const notifs = await NotificationModel.find({ userId: candId }).lean();
    expect(notifs.length).toBe(1);
    expect(notifs[0].title).toBe('Offer for Engineer');
    expect(notifs[0].message).toContain('Congratulations Aarav');

    // 3. Mark read -> unread
    const nid = notifs[0]._id.toString();
    const readRes = await request(app)
      .patch(`/api/v1/notifications/${nid}/read`)
      .set('Authorization', `Bearer ${candToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);

    const unreadRes = await request(app)
      .patch(`/api/v1/notifications/${nid}/unread`)
      .set('Authorization', `Bearer ${candToken}`);
    expect(unreadRes.status).toBe(200);
    expect(unreadRes.body.data.isRead).toBe(false);

    // 4. Mandatory transactional delivery even if inApp preference disabled
    await request(app)
      .put('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ inApp: false, email: false, sms: false, push: false, whatsappConsent: false, language: 'en' });

    await dispatchNotification({
      userId: candId,
      eventKey: 'SECURITY_ALERT',
      title: 'Security Alert',
      message: 'Password changed.',
      isTransactional: true,
    });
    expect(await NotificationModel.countDocuments({ userId: candId })).toBe(2);

    // 5. Role-based delivery logs
    expect(
      (await request(app).get('/api/v1/notifications/delivery-logs').set('Authorization', `Bearer ${candToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/notifications/delivery-logs').set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(200);
  });
});
