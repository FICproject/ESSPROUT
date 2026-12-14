import { Router } from 'express';
import crypto from 'crypto';
import { Payment } from '../../database/models/Payment.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const paymentsRouter = Router();

paymentsRouter.post('/create-order', authenticate, async (req, res, next) => {
  try {
    const { purpose, amountINR, companyId } = req.body;
    const razorpayOrderId = `order_${crypto.randomBytes(8).toString('hex')}`;
    const payment = await Payment.create({
      userId: req.user!.userId,
      companyId,
      purpose,
      amountINR,
      razorpayOrderId,
      status: 'created',
    });
    res.status(201).json({ success: true, message: 'Payment order created', data: payment });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/verify', authenticate, async (req, res, next) => {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    const secret = process.env.PAYMENT_KEY_SECRET || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (secret && expected !== razorpaySignature) {
      res.status(400).json({ success: false, message: 'Invalid payment signature' });
      return;
    }

    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId },
      { razorpayPaymentId, razorpaySignature, status: 'paid' },
      { new: true }
    );
    res.json({ success: true, message: 'Payment verified', data: payment });
  } catch (err) {
    next(err);
  }
});
