import mongoose from 'mongoose';
import { AuditLog } from '../database/models/AuditLog.js';

export interface AuditEntryInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  requestId?: string;
  reason?: string;
  beforeSummary?: Record<string, unknown>;
  afterSummary?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditEntryInput): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(input.actorId)) {
    return;
  }
  await AuditLog.create({
    actorId: new mongoose.Types.ObjectId(input.actorId),
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    requestId: input.requestId,
    reason: input.reason,
    beforeSummary: input.beforeSummary,
    afterSummary: input.afterSummary,
    metadata: input.metadata,
  });
}
