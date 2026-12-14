import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { seedBaselineRbacAndMasterData } from '../services/seed.service.js';
import { UserModel } from '../database/models/User.js';
import { CompanyModel } from '../database/models/Company.js';
import { CareerServiceOrder } from '../database/models/Subscription.js';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Phase 8: Career Services, Idempotent Webhooks, Refunds & Employer Invoicing', () => {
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

  it('enforces idempotent orders/webhooks, refund approvals, employer invoicing & reconciliation', async () => {
    const hash = await bcrypt.hash('Pass1234!', 10);

    const financeUser = await UserModel.create({
      fullName: 'Finance Eight',
      email: 'fin8@essprout.com',
      phone: '+919999988881',
      passwordHash: hash,
      role: 'finance_user',
      isVerified: true,
      isActive: true,
    });
    const cand = await UserModel.create({
      fullName: 'Candidate Eight',
      email: 'cand8@example.com',
      phone: '+919876588882',
      passwordHash: hash,
      role: 'candidate',
      isVerified: true,
      isActive: true,
    });
    const company = await CompanyModel.create({
      name: 'Theta Retail',
      email: 'fin@theta.in',
      phone: '+919876588883',
      industry: 'IT & Software',
      location: 'Pune',
      ownerId: financeUser._id,
      verificationStatus: 'approved',
    });

    const finToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'fin8@essprout.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;
    const candToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'cand8@example.com', password: 'Pass1234!' })
    ).body.data.accessToken as string;

    // 1. Seeded Service Catalogue
    const catRes = await request(app).get('/api/v1/payments/career-services/catalog');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.length).toBeGreaterThanOrEqual(5);

    // 2. Idempotent Order Creation
    const order1 = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${candToken}`)
      .send({
        purpose: 'career_service',
        amountINR: 999,
        serviceType: 'resume_writing',
        termsAccepted: true,
        idempotencyKey: 'idem-order-888',
      });
    expect(order1.status).toBe(201);

    const order2 = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${candToken}`)
      .send({
        purpose: 'career_service',
        amountINR: 999,
        serviceType: 'resume_writing',
        termsAccepted: true,
        idempotencyKey: 'idem-order-888',
      });
    expect(order2.status).toBe(200);
    expect(order2.body.data._id).toBe(order1.body.data._id);
    expect(await CareerServiceOrder.countDocuments({ candidateId: cand._id })).toBe(1);

    // 3. Idempotent Webhook Verification (called twice -> no double processing)
    const wh1 = await request(app).post('/api/v1/payments/webhook').send({
      idempotencyKey: 'wh-evt-888',
      eventType: 'payment.captured',
      razorpayOrderId: order1.body.data.razorpayOrderId,
      razorpayPaymentId: 'pay_888',
    });
    expect(wh1.status).toBe(200);
    expect(wh1.body.data.duplicate).toBe(false);

    const wh2 = await request(app).post('/api/v1/payments/webhook').send({
      idempotencyKey: 'wh-evt-888',
      eventType: 'payment.captured',
      razorpayOrderId: order1.body.data.razorpayOrderId,
      razorpayPaymentId: 'pay_888',
    });
    expect(wh2.status).toBe(200);
    expect(wh2.body.data.duplicate).toBe(true);

    const svcOrder = await CareerServiceOrder.findOne({ candidateId: cand._id });
    expect(svcOrder?.receiptNumber).toMatch(/^RCPT-/);

    // 4. Refund Request & Finance Approval
    const refReq = await request(app)
      .post('/api/v1/payments/refunds')
      .set('Authorization', `Bearer ${candToken}`)
      .send({
        paymentId: order1.body.data._id,
        serviceOrderId: svcOrder?.id,
        amountINR: 999,
        reason: 'Scheduling conflict',
      });
    expect(refReq.status).toBe(201);

    const refDecision = await request(app)
      .patch(`/api/v1/payments/refunds/${refReq.body.data._id}/decision`)
      .set('Authorization', `Bearer ${finToken}`)
      .send({ status: 'approved', decisionReason: 'Approved within 24h SLA' });
    expect(refDecision.status).toBe(200);

    // 5. Employer Invoicing (separate from candidate services) & Reconciliation
    const invRes = await request(app)
      .post('/api/v1/payments/invoices')
      .set('Authorization', `Bearer ${finToken}`)
      .send({
        companyId: company.id,
        billingType: 'managed_recruitment',
        lines: [{ description: 'Placement Fee - Senior Engineer', quantity: 1, unitPriceINR: 100000 }],
        gstRatePercent: 18,
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.totalINR).toBe(118000);

    await request(app)
      .patch(`/api/v1/payments/invoices/${invRes.body.data._id}/status`)
      .set('Authorization', `Bearer ${finToken}`)
      .send({
        status: 'Paid',
        paidINR: 118000,
        paymentReference: 'NEFT-UTR-9911',
        reconciliationStatus: 'reconciled',
        reason: 'Bank statement matched',
      });

    const recReport = await request(app)
      .get('/api/v1/payments/finance/reconciliation')
      .set('Authorization', `Bearer ${finToken}`);
    expect(recReport.status).toBe(200);
    expect(recReport.body.data.refundedINR).toBe(999);
    expect(recReport.body.data.employerInvoicedINR).toBe(118000);
    expect(recReport.body.data.employerCollectedINR).toBe(118000);
    expect(recReport.body.data.unreconciledInvoicesCount).toBe(0);
  }, 30000);
});
