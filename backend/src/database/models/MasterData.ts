import mongoose, { Schema, type Document } from 'mongoose';

export interface IConfigMaster extends Document {
  category:
    | 'industry'
    | 'skill'
    | 'job_category'
    | 'status'
    | 'leave_type'
    | 'fee'
    | 'kpi_target'
    | 'platform_setting';
  key: string;
  label: string;
  value?: string;
  sortOrder: number;
  isActive: boolean;
}

const ConfigMasterSchema = new Schema<IConfigMaster>(
  {
    category: {
      type: String,
      enum: [
        'industry',
        'skill',
        'job_category',
        'status',
        'leave_type',
        'fee',
        'kpi_target',
        'platform_setting',
      ],
      required: true,
      index: true,
    },
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    value: { type: String },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

ConfigMasterSchema.index({ category: 1, key: 1 }, { unique: true });

export const ConfigMasterModel = mongoose.model<IConfigMaster>('ConfigMaster', ConfigMasterSchema);

export interface IWorkflowDefinition extends Document {
  entity: 'job' | 'application' | 'company_verification' | 'recruitment_submission' | 'leave';
  fromState: string;
  toState: string;
  allowedRoles: string[];
  requiresReason: boolean;
  isActive: boolean;
}

const WorkflowDefinitionSchema = new Schema<IWorkflowDefinition>(
  {
    entity: {
      type: String,
      enum: ['job', 'application', 'company_verification', 'recruitment_submission', 'leave'],
      required: true,
      index: true,
    },
    fromState: { type: String, required: true },
    toState: { type: String, required: true },
    allowedRoles: [{ type: String }],
    requiresReason: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

WorkflowDefinitionSchema.index({ entity: 1, fromState: 1, toState: 1 }, { unique: true });

export const WorkflowDefinitionModel = mongoose.model<IWorkflowDefinition>(
  'WorkflowDefinition',
  WorkflowDefinitionSchema
);

export interface IFileMetadata extends Document {
  ownerId: mongoose.Types.ObjectId;
  category: 'resume' | 'company_doc' | 'offer_letter';
  s3Key: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: 'pending_upload' | 'uploaded' | 'deleted';
}

const FileMetadataSchema = new Schema<IFileMetadata>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['resume', 'company_doc', 'offer_letter'],
      required: true,
    },
    s3Key: { type: String, required: true, unique: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending_upload', 'uploaded', 'deleted'],
      default: 'pending_upload',
      index: true,
    },
  },
  { timestamps: true }
);

export const FileMetadataModel = mongoose.model<IFileMetadata>('FileMetadata', FileMetadataSchema);
