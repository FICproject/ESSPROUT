import bcrypt from 'bcryptjs';
import { PERMISSIONS, getRolePermissions } from '@essprout/permissions';
import { UserModel } from '../database/models/User.js';
import { JOB_CATEGORIES } from '@essprout/constants';
import type { UserRole } from '@essprout/types';
import { PermissionModel, RoleModel } from '../database/models/Identity.js';
import { ConfigMasterModel, WorkflowDefinitionModel, type IConfigMaster, type IWorkflowDefinition } from '../database/models/MasterData.js';
import { ServiceCatalogueModel } from '../database/models/Finance.js';
import { NotificationTemplateModel } from '../database/models/Notifications.js';
import { LocationModel } from '../database/models/Location.js';

export const BASELINE_ROLES: Array<{ code: UserRole; name: string; description: string }> = [
  { code: 'super_admin', name: 'Super Admin', description: 'Full platform governance and oversight' },
  { code: 'admin', name: 'Admin', description: 'Platform operations administrator' },
  { code: 'hr_head', name: 'HR Head', description: 'Head of internal HR and managed recruitment' },
  { code: 'recruitment_manager', name: 'Recruitment Manager', description: 'Manages recruitment teams and pipelines' },
  { code: 'hr_operations_manager', name: 'HR Operations Manager', description: 'Manages internal HRMS operations' },
  { code: 'hr_coordinator', name: 'HR Coordinator', description: 'Coordinates recruitment and HRMS workflows' },
  { code: 'team_leader', name: 'Team Leader', description: 'Leads a recruitment delivery pod' },
  { code: 'recruiter', name: 'Recruiter', description: 'Sources and manages candidate submissions' },
  { code: 'counsellor', name: 'Counsellor', description: 'Conducts candidate counselling sessions' },
  { code: 'screening_executive', name: 'Screening Executive', description: 'Screens and verifies candidate profiles' },
  { code: 'interview_coordinator', name: 'Interview Coordinator', description: 'Schedules and tracks interviews' },
  { code: 'placement_executive', name: 'Placement Executive', description: 'Handles offers and joining confirmation' },
  { code: 'company_owner', name: 'Employer Admin', description: 'Company owner / employer admin' },
  { code: 'employer_hr', name: 'Employer Recruiter', description: 'Employer HR / recruiter' },
  { code: 'candidate', name: 'Candidate', description: 'Job seeker on Essprout' },
];

export async function seedBaselineRbacAndMasterData(): Promise<void> {
  // 1. Seed Permissions
  const permOps = Object.entries(PERMISSIONS).map(([name, code]) => ({
    updateOne: {
      filter: { code },
      update: {
        $setOnInsert: {
          code,
          name,
          module: code.split(':')[1] || 'platform',
          description: `Permission to ${code.replace(':', ' ')}`,
        },
      },
      upsert: true,
    },
  }));
  await PermissionModel.bulkWrite(permOps);

  // 2. Seed 15 Baseline Roles
  const roleOps = BASELINE_ROLES.map((r) => ({
    updateOne: {
      filter: { code: r.code },
      update: {
        $set: {
          name: r.name,
          description: r.description,
          permissions: getRolePermissions(r.code),
          isSystem: true,
        },
      },
      upsert: true,
    },
  }));
  await RoleModel.bulkWrite(roleOps);

  // 3. Seed ConfigMaster (Industries, Skills, Job Categories, Statuses, Leave Types)
  const configSeeds: Array<{
    category: IConfigMaster['category'];
    key: string;
    label: string;
    sortOrder: number;
  }> = [
    ...JOB_CATEGORIES.map((c, i) => ({
      category: 'job_category' as const,
      key: c.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      label: c,
      sortOrder: i,
    })),
    { category: 'industry', key: 'it_software', label: 'IT & Software', sortOrder: 1 },
    { category: 'industry', key: 'bfsi', label: 'Banking & Financial Services', sortOrder: 2 },
    { category: 'industry', key: 'healthcare', label: 'Healthcare & Pharma', sortOrder: 3 },
    { category: 'industry', key: 'manufacturing', label: 'Manufacturing & Engineering', sortOrder: 4 },
    { category: 'skill', key: 'typescript', label: 'TypeScript', sortOrder: 1 },
    { category: 'skill', key: 'react', label: 'React', sortOrder: 2 },
    { category: 'skill', key: 'nodejs', label: 'Node.js', sortOrder: 3 },
    { category: 'skill', key: 'mongodb', label: 'MongoDB', sortOrder: 4 },
    { category: 'leave_type', key: 'casual', label: 'Casual Leave', sortOrder: 1 },
    { category: 'leave_type', key: 'sick', label: 'Sick Leave', sortOrder: 2 },
    { category: 'leave_type', key: 'earned', label: 'Earned Leave', sortOrder: 3 },
  ];

  await ConfigMasterModel.bulkWrite(
    configSeeds.map((item) => ({
      updateOne: {
        filter: { category: item.category, key: item.key },
        update: { $setOnInsert: item },
        upsert: true,
      },
    }))
  );

  // 4. Seed WorkflowDefinitions
  const workflowSeeds: Array<{
    entity: IWorkflowDefinition['entity'];
    fromState: string;
    toState: string;
    allowedRoles: string[];
    requiresReason: boolean;
  }> = [
    {
      entity: 'job',
      fromState: 'pending_approval',
      toState: 'published',
      allowedRoles: ['company_owner', 'super_admin', 'hr_head'],
      requiresReason: false,
    },
    {
      entity: 'job',
      fromState: 'pending_approval',
      toState: 'rejected',
      allowedRoles: ['company_owner', 'super_admin', 'hr_head'],
      requiresReason: true,
    },
    {
      entity: 'company_verification',
      fromState: 'pending',
      toState: 'approved',
      allowedRoles: ['super_admin', 'admin'],
      requiresReason: false,
    },
  ];
  await WorkflowDefinitionModel.bulkWrite(
    workflowSeeds.map((w) => ({
      updateOne: {
        filter: { entity: w.entity, fromState: w.fromState, toState: w.toState },
        update: { $setOnInsert: w },
        upsert: true,
      },
    }))
  );

  // 5. Seed baseline India Location Master entries if empty
  const locCount = await LocationModel.countDocuments();
  if (locCount === 0) {
    await LocationModel.insertMany([
      {
        country: 'India',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        cityTown: 'Bengaluru',
        pincode: '560001',
        displayLabel: 'Bengaluru, Bengaluru Urban, Karnataka - 560001',
      },
      {
        country: 'India',
        state: 'Maharashtra',
        district: 'Mumbai Suburban',
        cityTown: 'Mumbai',
        pincode: '400001',
        displayLabel: 'Mumbai, Mumbai Suburban, Maharashtra - 400001',
      },
      {
        country: 'India',
        state: 'Telangana',
        district: 'Hyderabad',
        cityTown: 'Hyderabad',
        pincode: '500001',
        displayLabel: 'Hyderabad, Hyderabad, Telangana - 500001',
      },
      {
        country: 'India',
        state: 'Maharashtra',
        district: 'Pune',
        cityTown: 'Pune',
        pincode: '411001',
        displayLabel: 'Pune, Pune, Maharashtra - 411001',
      },
    ]);
  }
  // 6. Seed Career Services Catalogue
  const serviceSeeds = [
    {
      code: 'resume_writing',
      title: 'ATS Resume Writing',
      description: 'Expert-crafted, ATS-optimized resume tailored for Indian recruiters.',
      inclusions: ['1:1 Discovery Call', 'ATS Keyword Optimization', '2 Revisions'],
      deliveryDays: 4,
      priceINR: 999,
    },
    {
      code: 'resume_review',
      title: 'Resume Review & Score',
      description: 'Detailed line-by-line feedback on your existing resume.',
      inclusions: ['ATS Score Report', 'Section-wise Action Plan'],
      deliveryDays: 2,
      priceINR: 499,
    },
    {
      code: 'mock_interview',
      title: '1:1 Mock Interview',
      description: '45-minute technical & HR mock interview with detailed feedback.',
      inclusions: ['45-min Live Session', 'Structured Scorecard'],
      deliveryDays: 3,
      priceINR: 1499,
    },
    {
      code: 'career_counselling',
      title: 'Career Counselling Session',
      description: 'Personalized career roadmap and salary benchmarking with an advisor.',
      inclusions: ['30-min Strategy Call', 'Role & City Benchmarking'],
      deliveryDays: 2,
      priceINR: 799,
    },
    {
      code: 'linkedin_optimization',
      title: 'LinkedIn Profile Optimization',
      description: 'Headline, summary, and keyword revamp for higher recruiter visibility.',
      inclusions: ['Headline & About Rewrite', 'Skill Endorsement Checklist'],
      deliveryDays: 3,
      priceINR: 699,
    },
  ];
  await ServiceCatalogueModel.bulkWrite(
    serviceSeeds.map((s) => ({
      updateOne: {
        filter: { code: s.code },
        update: { $setOnInsert: s },
        upsert: true,
      },
    }))
  );

  // 7. Seed Notification Templates
  const templateSeeds = [
    {
      eventKey: 'CANDIDATE_REGISTERED',
      channel: 'in_app' as const,
      language: 'en',
      subject: 'Welcome to ESSPROUT',
      bodyTemplate: 'Your free candidate account is ready. Complete your profile to start applying.',
    },
    {
      eventKey: 'EMPLOYER_VERIFIED',
      channel: 'in_app' as const,
      language: 'en',
      subject: 'Company Verification Updated',
      bodyTemplate: 'Your company verification status has been updated.',
    },
    {
      eventKey: 'APPLICATION_SUBMITTED',
      channel: 'in_app' as const,
      language: 'en',
      subject: 'Application Submitted',
      bodyTemplate: 'Your free application has been submitted.',
    },
  ];
  await NotificationTemplateModel.bulkWrite(
    templateSeeds.map((t) => ({
      updateOne: {
        filter: { eventKey: t.eventKey, channel: t.channel, language: t.language },
        update: { $setOnInsert: t },
        upsert: true,
      },
    }))
  );

  // 8. Seed Baseline Demo Users
  const demoPasswordHash = await bcrypt.hash('Password@123', 10);
  const demoUsers = [
    { name: 'Super Admin', email: 'superadmin@essprout.com', role: 'super_admin' as const },
    { name: 'Company Owner', email: 'owner@essprout.com', role: 'company_owner' as const },
    { name: 'Employer HR', email: 'hr@essprout.com', role: 'employer_hr' as const },
    { name: 'Candidate Demo', email: 'candidate@essprout.com', role: 'candidate' as const },
  ];
  for (const u of demoUsers) {
    await UserModel.updateOne(
      { email: u.email },
      {
        $setOnInsert: {
          fullName: u.name,
          email: u.email,
          passwordHash: demoPasswordHash,
          role: u.role,
          isEmailVerified: true,
          isActive: true,
        },
      },
      { upsert: true }
    );
  }
}
