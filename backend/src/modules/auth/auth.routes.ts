import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginSchema, registerCandidateSchema } from '@essprout/schemas';
import { UserModel } from '../../database/models/User.js';
import { env } from '../../config/env.js';

export const authRouter = Router();

authRouter.post('/register/candidate', async (req, res, next) => {
  try {
    const parsed = registerCandidateSchema.parse(req.body);
    const existing = await UserModel.findOne({ email: parsed.email });
    if (existing) {
      res.status(409).json({ success: false, message: 'Email already registered' });
      return;
    }
    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const user = await UserModel.create({
      fullName: parsed.fullName,
      email: parsed.email,
      phone: parsed.phone,
      passwordHash,
      role: 'CANDIDATE',
      isVerified: false,
    });
    res.status(201).json({
      success: true,
      message: 'Candidate registered. Please verify OTP.',
      data: { id: user.id, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email, isDeleted: false });
    if (!user || !(await bcrypt.compare(parsed.password, user.passwordHash))) {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }
    const accessToken = jwt.sign(
      { sub: user.id, role: user.role, companyId: user.companyId?.toString() },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );
    const refreshToken = jwt.sign({ sub: user.id }, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});
