import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import { FileMetadataModel } from '../../database/models/MasterData.js';
import { createSignedObjectUrl, verifyLocalSignedToken } from '../../services/storage.service.js';

export const storageRouter = Router();

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
] as const;

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const signedUploadSchema = z.object({
  category: z.enum(['resume', 'company_doc', 'offer_letter']),
  fileName: z.string().min(1).max(180),
  mimeType: z
    .enum(ALLOWED_MIME_TYPES)
    .default('application/pdf'),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_FILE_SIZE_BYTES, 'File size must not exceed 5 MB')
    .default(1024),
});

const signedDownloadSchema = z.object({
  key: z.string().min(1),
});

storageRouter.post('/signed-upload', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = signedUploadSchema.parse(req.body);
    const safeName = parsed.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${parsed.category}/${req.user!.id}/${Date.now()}-${safeName}`;
    const signed = createSignedObjectUrl(key, 'PUT', 300);

    const metadata = await FileMetadataModel.create({
      ownerId: req.user!.id,
      category: parsed.category,
      s3Key: signed.key,
      originalName: parsed.fileName,
      mimeType: parsed.mimeType,
      sizeBytes: parsed.sizeBytes,
      status: 'pending_upload',
    });

    res.json({
      success: true,
      message: 'Expiring upload URL generated',
      data: { ...signed, fileId: metadata.id },
    });
  } catch (err) {
    next(err);
  }
});

storageRouter.post('/signed-download', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = signedDownloadSchema.parse(req.body);
    const meta = await FileMetadataModel.findOne({ s3Key: parsed.key }).lean();
    if (
      meta &&
      meta.ownerId.toString() !== req.user!.id &&
      !['super_admin', 'admin', 'hr_head', 'company_owner', 'employer_hr', 'recruiter'].includes(
        req.user!.role
      )
    ) {
      res.status(403).json({ success: false, message: 'Forbidden: cannot access private file' });
      return;
    }

    const signed = createSignedObjectUrl(parsed.key, 'GET', 300);
    res.json({
      success: true,
      message: 'Expiring download URL generated',
      data: signed,
    });
  } catch (err) {
    next(err);
  }
});

storageRouter.all('/local-object', (req, res) => {
  const key = String(req.query.key ?? '');
  const method = String(req.query.method ?? '');
  const expires = String(req.query.expires ?? '');
  const sig = String(req.query.sig ?? '');

  if (!key || !method || !expires || !sig || !verifyLocalSignedToken(key, method, expires, sig)) {
    res.status(403).json({ success: false, message: 'Invalid or expired signed URL' });
    return;
  }

  res.json({
    success: true,
    message: 'Signed private storage URL verified',
    data: { key, method },
  });
});
