import mongoose, { Schema, type Document } from 'mongoose';
import type { LeaveStatus } from '@essprout/types';

export interface IBranch extends Document {
  name: string;
  code: string;
  location: string;
  isActive: boolean;
}

const BranchSchema = new Schema<IBranch>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    location: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Branch = mongoose.model<IBranch>('Branch', BranchSchema);

export interface IDepartment extends Document {
  name: string;
  code: string;
  headUserId?: mongoose.Types.ObjectId;
  isActive: boolean;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    headUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const DepartmentModel = mongoose.model<IDepartment>('Department', DepartmentSchema);

export interface ITeam extends Document {
  name: string;
  departmentId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  leaderUserId?: mongoose.Types.ObjectId;
  isActive: boolean;
}

const TeamSchema = new Schema<ITeam>(
  {
    name: { type: String, required: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    leaderUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TeamModel = mongoose.model<ITeam>('Team', TeamSchema);

export interface IEmployee extends Document {
  userId: mongoose.Types.ObjectId;
  employeeCode: string;
  department: string;
  designation: string;
  team?: string;
  teamId?: mongoose.Types.ObjectId;
  departmentId?: mongoose.Types.ObjectId;
  reportingManagerId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  monthlyTargetPlacements: number;
  achievedPlacements: number;
  leaveBalances: {
    casual: number;
    sick: number;
    earned: number;
  };
  onboardingDocs: Array<{
    title: string;
    s3Key: string;
    acknowledgedAt: Date;
  }>;
  policyAcknowledgements: Array<{
    policyName: string;
    acknowledgedAt: Date;
  }>;
  transferHistory: Array<{
    fromBranch?: string;
    toBranch?: string;
    fromTeam?: string;
    toTeam?: string;
    fromDesignation?: string;
    toDesignation?: string;
    effectiveAt: Date;
    changedBy: mongoose.Types.ObjectId;
    reason?: string;
  }>;
  resignation?: {
    status: 'none' | 'submitted' | 'approved' | 'rejected' | 'completed';
    submittedAt?: Date;
    lastWorkingDate?: Date;
    handoverNotes?: string;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
  };
  status: 'active' | 'on_leave' | 'exited' | 'inactive';
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    employeeCode: { type: String, required: true, unique: true, trim: true },
    department: { type: String, required: true, index: true },
    designation: { type: String, required: true },
    team: { type: String, index: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    reportingManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    monthlyTargetPlacements: { type: Number, default: 2 },
    achievedPlacements: { type: Number, default: 0 },
    leaveBalances: {
      casual: { type: Number, default: 12 },
      sick: { type: Number, default: 8 },
      earned: { type: Number, default: 15 },
    },
    onboardingDocs: [
      {
        title: { type: String, required: true },
        s3Key: { type: String, required: true },
        acknowledgedAt: { type: Date, default: Date.now },
      },
    ],
    policyAcknowledgements: [
      {
        policyName: { type: String, required: true },
        acknowledgedAt: { type: Date, default: Date.now },
      },
    ],
    transferHistory: [
      {
        fromBranch: { type: String },
        toBranch: { type: String },
        fromTeam: { type: String },
        toTeam: { type: String },
        fromDesignation: { type: String },
        toDesignation: { type: String },
        effectiveAt: { type: Date, default: Date.now },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String },
      },
    ],
    resignation: {
      status: {
        type: String,
        enum: ['none', 'submitted', 'approved', 'rejected', 'completed'],
        default: 'none',
      },
      submittedAt: { type: Date },
      lastWorkingDate: { type: Date },
      handoverNotes: { type: String },
      approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      approvedAt: { type: Date },
    },
    status: {
      type: String,
      enum: ['active', 'on_leave', 'exited', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export const Employee = mongoose.model<IEmployee>('Employee', EmployeeSchema);

export interface IAttendance extends Document {
  userId: mongoose.Types.ObjectId;
  dateKey: string;
  checkInAt: Date;
  checkOutAt?: Date;
  status: 'present' | 'half_day' | 'absent';
  correctionRequest?: {
    requestedCheckInAt?: Date;
    requestedCheckOutAt?: Date;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    reviewedBy?: mongoose.Types.ObjectId;
    reviewedAt?: Date;
  };
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    checkInAt: { type: Date, required: true },
    checkOutAt: { type: Date },
    status: { type: String, enum: ['present', 'half_day', 'absent'], default: 'present' },
    correctionRequest: {
      requestedCheckInAt: { type: Date },
      requestedCheckOutAt: { type: Date },
      reason: { type: String },
      status: { type: String, enum: ['pending', 'approved', 'rejected'] },
      reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      reviewedAt: { type: Date },
    },
  },
  { timestamps: true }
);

AttendanceSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

export const Attendance = mongoose.model<IAttendance>('Attendance', AttendanceSchema);

export interface ILeaveRequest extends Document {
  userId: mongoose.Types.ObjectId;
  leaveType: 'casual' | 'sick' | 'earned' | 'emergency';
  isEmergency: boolean;
  permissionHours?: number;
  startDate: Date;
  endDate: Date;
  daysCount: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: mongoose.Types.ObjectId;
  decisionReason?: string;
}

const LeaveRequestSchema = new Schema<ILeaveRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leaveType: { type: String, enum: ['casual', 'sick', 'earned', 'emergency'], required: true },
    isEmergency: { type: Boolean, default: false },
    permissionHours: { type: Number },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    daysCount: { type: Number, default: 1 },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decisionReason: { type: String },
  },
  { timestamps: true }
);

export const LeaveRequest = mongoose.model<ILeaveRequest>('LeaveRequest', LeaveRequestSchema);

export interface IHrmsTask extends Document {
  title: string;
  description?: string;
  vacancyId?: mongoose.Types.ObjectId;
  candidateId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  assignedTo: mongoose.Types.ObjectId;
  assignedBy: mongoose.Types.ObjectId;
  dueDate?: Date;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'completed';
  comments: Array<{
    authorId: mongoose.Types.ObjectId;
    text: string;
    createdAt: Date;
  }>;
}

const HrmsTaskSchema = new Schema<IHrmsTask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String },
    vacancyId: { type: Schema.Types.ObjectId, ref: 'ManagedRequirement' },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User' },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['todo', 'in_progress', 'completed'], default: 'todo', index: true },
    comments: [
      {
        authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const HrmsTask = mongoose.model<IHrmsTask>('HrmsTask', HrmsTaskSchema);

export interface ITarget extends Document {
  roleCode?: string;
  team?: string;
  employeeUserId?: mongoose.Types.ObjectId;
  periodKey: string; // e.g., 2026-12
  metricKey: string;
  targetValue: number;
  unit: string;
  createdBy: mongoose.Types.ObjectId;
}

const TargetSchema = new Schema<ITarget>(
  {
    roleCode: { type: String, index: true },
    team: { type: String, index: true },
    employeeUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    periodKey: { type: String, required: true, index: true },
    metricKey: { type: String, required: true },
    targetValue: { type: Number, required: true },
    unit: { type: String, default: 'count' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const TargetModel = mongoose.model<ITarget>('Target', TargetSchema);

export interface IPerformanceReview extends Document {
  employeeUserId: mongoose.Types.ObjectId;
  reviewerId: mongoose.Types.ObjectId;
  periodKey: string;
  computedMetrics: Record<string, number>;
  managerComments: string;
  rating: number;
}

const PerformanceReviewSchema = new Schema<IPerformanceReview>(
  {
    employeeUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    periodKey: { type: String, required: true, index: true },
    computedMetrics: { type: Schema.Types.Mixed, required: true },
    managerComments: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
  },
  { timestamps: true }
);

export const PerformanceReviewModel = mongoose.model<IPerformanceReview>(
  'PerformanceReview',
  PerformanceReviewSchema
);

export interface ISalaryStructure extends Document {
  employeeUserId: mongoose.Types.ObjectId;
  basicINR: number;
  hraINR: number;
  allowances: Array<{ name: string; amountINR: number }>;
  deductions: Array<{ name: string; amountINR: number }>;
  incentiveRuleNote?: string;
  effectiveFrom: Date;
}

const SalaryStructureSchema = new Schema<ISalaryStructure>(
  {
    employeeUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    basicINR: { type: Number, required: true },
    hraINR: { type: Number, default: 0 },
    allowances: [{ name: { type: String, required: true }, amountINR: { type: Number, required: true } }],
    deductions: [{ name: { type: String, required: true }, amountINR: { type: Number, required: true } }],
    incentiveRuleNote: { type: String },
    effectiveFrom: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const SalaryStructureModel = mongoose.model<ISalaryStructure>(
  'SalaryStructure',
  SalaryStructureSchema
);

export interface IPayrollPeriod extends Document {
  periodKey: string;
  startDate: Date;
  endDate: Date;
  status: 'draft' | 'locked' | 'processed';
  entries: Array<{
    employeeUserId: mongoose.Types.ObjectId;
    attendanceDays: number;
    leaveDays: number;
    grossINR: number;
    deductionsINR: number;
    netINR: number;
  }>;
}

const PayrollPeriodSchema = new Schema<IPayrollPeriod>(
  {
    periodKey: { type: String, required: true, unique: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['draft', 'locked', 'processed'], default: 'draft' },
    entries: [
      {
        employeeUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        attendanceDays: { type: Number, default: 0 },
        leaveDays: { type: Number, default: 0 },
        grossINR: { type: Number, required: true },
        deductionsINR: { type: Number, required: true },
        netINR: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

export const PayrollPeriodModel = mongoose.model<IPayrollPeriod>(
  'PayrollPeriod',
  PayrollPeriodSchema
);
