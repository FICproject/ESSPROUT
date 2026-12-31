import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  forgotPasswordSchema,
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from '@essprout/schemas';
import { getRolePermissions } from '@essprout/permissions';
import { normalizeIndianPhone } from '@essprout/utils';
import { UserModel } from '../../database/models/User.js';
import { OtpLogModel, RoleModel, SessionModel, UserRoleModel } from '../../database/models/Identity.js';
import { CandidateProfile } from '../../database/models/CandidateProfile.js';
import { CompanyModel } from '../../database/models/Company.js';
import { EmployerUserModel } from '../../database/models/EmployerExtras.js';
import { env } from '../../config/env.js';
import { authenticate, type AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';
import { resolveUserSecurityContext } from '../../services/rbac.service.js';

export const authRouter = Router();

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueTokens(user: {
  id: string;
  role: string;
  companyId?: { toString(): string } | string;
}) {
  const accessToken = jwt.sign(
    { sub: user.id, role: user.role, companyId: user.companyId?.toString() },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
  const refreshToken = jwt.sign(
    { sub: user.id, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
  return { accessToken, refreshToken };
}

authRouter.post('/register', async (req: RequestWithId, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    if (!parsed.termsAccepted || !parsed.privacyAccepted) {
      res.status(400).json({
        success: false,
        message: 'Terms of Service and Privacy Policy acceptance are required',
      });
      return;
    }

    const existing = await UserModel.findOne({ email: parsed.email.toLowerCase() });
    if (existing) {
      res.status(409).json({ success: false, message: 'Email already registered' });
      return;
    }

    const normalizedPhone = normalizeIndianPhone(parsed.phone);
    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const useMockOtp =
      env.NODE_ENV !== 'production' || process.env.ENABLE_MOCK_OTP === 'true';
    const otpCode = useMockOtp ? '123456' : String(crypto.randomInt(100000, 999999));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await UserModel.create({
      fullName: parsed.fullName,
      email: parsed.email.toLowerCase(),
      phone: normalizedPhone,
      passwordHash,
      role: parsed.role,
      designation: parsed.designation,
      isVerified: false,
      otpCode: hashToken(otpCode),
      otpExpiresAt,
      otpAttempts: 0,
      consents: {
        termsAccepted: parsed.termsAccepted,
        privacyAccepted: parsed.privacyAccepted,
        communicationConsent: parsed.communicationConsent,
        acceptedAt: new Date(),
      },
    });

    const roleDoc = await RoleModel.findOne({ code: parsed.role });
    if (roleDoc) {
      await UserRoleModel.create({
        userId: user._id,
        roleId: roleDoc._id,
        roleCode: parsed.role,
      });
    }

    await OtpLogModel.create({
      userId: user._id,
      email: user.email,
      phone: user.phone,
      channel: 'dual',
      purpose: 'registration',
      status: 'sent',
      expiresAt: otpExpiresAt,
    });

    if (parsed.role === 'candidate') {
      await CandidateProfile.create({
        userId: user._id,
        skills: [],
        preferredLocations: [],
      });
    } else if (parsed.role === 'company_owner' && parsed.companyName) {
      const b = req.body ?? {};
      const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
      const logoUrl = str(b.logoUrl);
      const city = str(b.city);
      const state = str(b.state);
      const fullAddress = [str(b.doorBuilding), str(b.streetAddress), city, state, str(b.country), str(b.pinCode)]
        .filter(Boolean)
        .join(', ');
      const company = await CompanyModel.create({
        name: parsed.companyName,
        legalName: parsed.companyName,
        displayName: parsed.companyName,
        email: str(b.officialCompanyEmail) || user.email,
        phone: str(b.companyContactNumber) || user.phone || normalizedPhone,
        industry: str(b.industry) || 'General',
        location: city || state || 'India',
        logoUrl,
        cinOrLlpin: str(b.registrationNumber),
        gstin: str(b.gstNumber),
        businessType: str(b.companyType),
        website: str(b.website),
        yearOfEstablishment: b.yearOfEstablishment ? Number(b.yearOfEstablishment) : undefined,
        size: str(b.companySize),
        description: str(b.description),
        aboutCompany: str(b.aboutCompany),
        linkedinUrl: str(b.linkedinUrl),
        contactPersonName: parsed.fullName,
        contactPersonDesignation: str(b.ownerDesignation),
        contactPersonEmail: user.email,
        contactPersonPhone: user.phone ?? normalizedPhone,
        country: str(b.country) || 'India',
        state,
        district: str(b.district),
        city,
        areaStreet: [str(b.doorBuilding), str(b.streetAddress)].filter(Boolean).join(', ') || undefined,
        pinCode: str(b.pinCode),
        address: fullAddress || undefined,
        documents: Array.isArray(b.verificationDocuments)
          ? b.verificationDocuments
              .filter((d: any) => d && typeof d.fileName === 'string' && typeof d.dataUrl === 'string')
              .map((d: any) => ({
                docType: d.docType || 'other',
                fileName: d.fileName,
                url: d.dataUrl,
                s3Key: d.dataUrl,
              }))
          : [],
        profileStatus: b.fullRegistration ? 'completed' : 'incomplete',
        profileCompletionPercent: b.fullRegistration ? 100 : 20,
        ownerId: user._id,
        verificationStatus: 'pending',
      });
      user.companyId = company._id;
      await user.save();
      await EmployerUserModel.create({
        companyId: company._id,
        userId: user._id,
        role: 'company_owner',
      });
    }

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: user.id,
      requestId: req.requestId,
      afterSummary: { role: user.role, termsAccepted: true },
    });

    await dispatchNotification({
      userId: user.id,
      eventKey: 'CANDIDATE_REGISTERED',
      title: 'Welcome to ESSPROUT',
      message: `Welcome ${user.fullName}! Your account is registered.`,
      type: 'system',
    });

    res.status(201).json({
      success: true,
      message: useMockOtp
        ? 'Account registered successfully. Use the mock OTP below to verify your account.'
        : 'Account registered. Please verify your OTP.',
      data: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        ...(useMockOtp || process.env.NODE_ENV !== 'production' ? { devOtp: otpCode } : {}),
        role: user.role,
        isVerified: user.isVerified,
        ...(env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register/candidate', async (req, res, next) => {
  req.body = { ...req.body, role: 'candidate' };
  const handler = authRouter.stack.find((l) => l.route?.path === '/register')?.route?.stack[0]
    ?.handle;
  if (handler) {
    return handler(req, res, next);
  }
  next();
});

authRouter.post('/otp/request', async (req, res, next) => {
  try {
    const parsed = otpRequestSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase(), isDeleted: false });
    if (!user) {
      res.status(404).json({ success: false, message: 'Account not found' });
      return;
    }

    const useMockOtp =
      env.NODE_ENV !== 'production' || process.env.ENABLE_MOCK_OTP === 'true';
    const otpCode = useMockOtp ? '123456' : String(crypto.randomInt(100000, 999999));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.otpCode = hashToken(otpCode);
    user.otpExpiresAt = otpExpiresAt;
    user.otpAttempts = 0;
    await user.save();

    await OtpLogModel.create({
      userId: user._id,
      email: user.email,
      phone: user.phone,
      channel: 'dual',
      purpose: 'verification',
      status: 'sent',
      expiresAt: otpExpiresAt,
    });

    res.json({
      success: true,
      message: useMockOtp
        ? 'OTP sent. Use the demo OTP (123456) to verify your account.'
        : 'OTP sent to registered email and mobile',
      data: {
        expiresInSeconds: 600,
        ...(useMockOtp || process.env.NODE_ENV !== 'production' ? { devOtp: otpCode } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/otp/verify', async (req: RequestWithId, res, next) => {
  try {
    const parsed = otpVerifySchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase(), isDeleted: false });
    if (!user || !user.otpCode || !user.otpExpiresAt) {
      res.status(400).json({ success: false, message: 'No active OTP found' });
      return;
    }
    if (user.otpAttempts >= 5) {
      res.status(429).json({ success: false, message: 'Too many OTP attempts. Request a new OTP.' });
      return;
    }
    if (user.otpExpiresAt.getTime() < Date.now()) {
      res.status(400).json({ success: false, message: 'OTP has expired' });
      return;
    }
    if (hashToken(parsed.otp) !== user.otpCode) {
      user.otpAttempts += 1;
      await user.save();
      res.status(400).json({ success: false, message: 'Invalid OTP' });
      return;
    }

    user.isVerified = true;
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    await OtpLogModel.findOneAndUpdate(
      { userId: user._id, status: 'sent' },
      { status: 'verified' },
      { sort: { createdAt: -1 } }
    );

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_OTP_VERIFIED',
      targetType: 'User',
      targetId: user.id,
      requestId: req.requestId,
    });

    res.json({
      success: true,
      message: 'OTP verified successfully',
      data: { id: user.id, isVerified: user.isVerified },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase(), isDeleted: false });
    if (!user) {
      res.json({ success: true, message: 'If an account exists, a recovery OTP has been sent.' });
      return;
    }

    const useMockOtp =
      env.NODE_ENV !== 'production' || process.env.ENABLE_MOCK_OTP === 'true';
    const otpCode = useMockOtp ? '123456' : String(crypto.randomInt(100000, 999999));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.otpCode = hashToken(otpCode);
    user.otpExpiresAt = otpExpiresAt;
    user.otpAttempts = 0;
    await user.save();

    await OtpLogModel.create({
      userId: user._id,
      email: user.email,
      phone: user.phone,
      channel: 'email',
      purpose: 'password_reset',
      status: 'sent',
      expiresAt: otpExpiresAt,
    });

    res.json({
      success: true,
      message: useMockOtp
        ? 'Password recovery OTP sent. Use the demo OTP (123456) to reset your password.'
        : 'Password recovery OTP sent.',
      data: {
        expiresInSeconds: 600,
        ...(useMockOtp || process.env.NODE_ENV !== 'production' ? { devOtp: otpCode } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', async (req: RequestWithId, res, next) => {
  try {
    const parsed = resetPasswordSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase(), isDeleted: false });
    if (!user || !user.otpCode || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
      res.status(400).json({ success: false, message: 'Invalid or expired recovery OTP' });
      return;
    }
    if (hashToken(parsed.otp) !== user.otpCode) {
      user.otpAttempts += 1;
      await user.save();
      res.status(400).json({ success: false, message: 'Invalid recovery OTP' });
      return;
    }

    user.passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    user.refreshTokenHash = undefined;
    await user.save();

    await SessionModel.updateMany(
      { userId: user._id, isRevoked: false },
      { isRevoked: true, revokedAt: new Date() }
    );

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_PASSWORD_RESET',
      targetType: 'User',
      targetId: user.id,
      requestId: req.requestId,
    });

    res.json({ success: true, message: 'Password updated. Please sign in with your new password.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req: RequestWithId, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase(), isDeleted: false });
    if (!user || !(await bcrypt.compare(parsed.password, user.passwordHash))) {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is suspended or inactive. Contact an administrator.',
      });
      return;
    }

    if (!user.isVerified) {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_UNVERIFIED',
        message: 'Account is not verified. Please verify your OTP.',
      });
      return;
    }

    if (
      user.companyId &&
      ['company_owner', 'employer_hr', 'recruitment_manager'].includes(user.role)
    ) {
      const company = await CompanyModel.findById(user.companyId)
        .select('verificationStatus verificationReason')
        .lean();
      if (!company || company.verificationStatus !== 'approved') {
        if (company?.verificationStatus === 'rejected') {
          res.status(403).json({
            success: false,
            code: 'COMPANY_REJECTED',
            message: `Your company registration was rejected${company.verificationReason ? `: ${company.verificationReason}` : '.'}`,
          });
          return;
        }
        res.status(403).json({
          success: false,
          code: 'COMPANY_PENDING_APPROVAL',
          message:
            'Your company registration is pending admin approval. You will be able to log in once your account is approved.',
        });
        return;
      }
    }

    const { accessToken, refreshToken } = issueTokens({
      id: user.id,
      role: user.role,
      companyId: user.companyId,
    });
    const refreshHash = hashToken(refreshToken);
    user.refreshTokenHash = refreshHash;
    user.lastLoginAt = new Date();
    await user.save();

    await SessionModel.create({
      userId: user._id,
      refreshTokenHash: refreshHash,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const securityContext = await resolveUserSecurityContext({
      id: user.id,
      role: user.role,
      companyId: user.companyId,
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGGED_IN',
      targetType: 'User',
      targetId: user.id,
      requestId: req.requestId,
      afterSummary: { role: user.role, portal: securityContext.portal },
    });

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
          phone: user.phone,
          role: user.role,
          roles: securityContext.roles,
          permissions: securityContext.permissions,
          userType: securityContext.userType,
          portal: securityContext.portal,
          dashboardRoute: securityContext.dashboardRoute,
          employeeScope: securityContext.employeeScope,
          companyId: user.companyId?.toString(),
          branchId: user.branchId?.toString(),
          assignedBranchIds: (user.assignedBranchIds ?? []).map((b) => b.toString()),
          isVerified: user.isVerified,
          isActive: user.isActive,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const parsed = refreshTokenSchema.parse(req.body);
    let payload: { sub: string };
    try {
      payload = jwt.verify(parsed.refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
    } catch {
      res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
      return;
    }

    const oldHash = hashToken(parsed.refreshToken);
    const session = await SessionModel.findOne({
      userId: payload.sub,
      refreshTokenHash: oldHash,
      isRevoked: false,
    });
    const user = await UserModel.findOne({
      _id: payload.sub,
      isDeleted: false,
      isActive: true,
      isVerified: true,
    });
    if (!user || !session || session.expiresAt.getTime() < Date.now()) {
      res.status(401).json({ success: false, message: 'Refresh token revoked or invalid' });
      return;
    }

    const { accessToken, refreshToken } = issueTokens({
      id: user.id,
      role: user.role,
      companyId: user.companyId,
    });
    const newHash = hashToken(refreshToken);
    session.isRevoked = true;
    session.revokedAt = new Date();
    await session.save();

    await SessionModel.create({
      userId: user._id,
      refreshTokenHash: newHash,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    user.refreshTokenHash = newHash;
    await user.save();

    res.json({
      success: true,
      message: 'Token refreshed',
      data: { accessToken, refreshToken },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', authenticate, async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    await UserModel.findByIdAndUpdate(req.user!.id, { $unset: { refreshTokenHash: 1 } });
    await SessionModel.updateMany(
      { userId: req.user!.id, isRevoked: false },
      { isRevoked: true, revokedAt: new Date() }
    );
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'USER_LOGGED_OUT',
      targetType: 'User',
      targetId: req.user!.id,
      requestId: req.requestId,
    });
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await UserModel.findOne({ _id: req.user!.id, isDeleted: false })
      .select('-passwordHash -refreshTokenHash -otpCode')
      .lean();
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }
    const securityContext = await resolveUserSecurityContext({
      id: user._id.toString(),
      role: user.role,
      companyId: user.companyId,
    });
    res.json({
      success: true,
      message: 'Current user fetched',
      data: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        roles: securityContext.roles,
        permissions: securityContext.permissions,
        userType: securityContext.userType,
        portal: securityContext.portal,
        dashboardRoute: securityContext.dashboardRoute,
        employeeScope: securityContext.employeeScope,
        companyId: user.companyId?.toString(),
        branchId: user.branchId?.toString(),
        assignedBranchIds: (user.assignedBranchIds ?? []).map((b) => b.toString()),
        isVerified: user.isVerified,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    next(err);
  }
});
