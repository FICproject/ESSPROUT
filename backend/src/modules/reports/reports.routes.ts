import { Router } from 'express';
import { PERMISSIONS, INTERNAL_ROLES } from '@essprout/permissions';
import { UserModel } from '../../database/models/User.js';
import { CompanyModel } from '../../database/models/Company.js';
import { JobModel } from '../../database/models/Job.js';
import { ApplicationModel } from '../../database/models/Application.js';
import {
  CandidateSubmission,
  CounsellingSession,
  ManagedClient,
  ManagedRequirement,
  ScreeningReview,
} from '../../database/models/ManagedRecruitment.js';
import { Interview } from '../../database/models/Interview.js';
import { OfferModel, PlacementModel } from '../../database/models/OfferPlacement.js';
import { Attendance, Employee, HrmsTask, LeaveRequest, TargetModel } from '../../database/models/Hrms.js';
import { Payment } from '../../database/models/Payment.js';
import { EmployerInvoiceModel, RefundModel } from '../../database/models/Finance.js';
import { CareerServiceOrder } from '../../database/models/Subscription.js';
import { RecruitmentRequestModel } from '../../database/models/RecruitmentRequest.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { getScopedInternalUserIds } from '../../services/rbac.service.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

const REPORT_DEFINITIONS: Record<string, string> = {
  marketplace: 'Published jobs, hot jobs, direct applications, and application-to-publish ratio.',
  employer: 'Employer onboarding counts by verification status and location filter.',
  recruitment_funnel: 'Managed recruitment submissions across pipeline stages and closed placements.',
  hr_performance: 'Aggregated internal HR activity counts (no personal candidate PII).',
  client_service: 'Managed clients, active agreements, and open vs filled vacancies.',
  hrms: 'Employee headcount, attendance check-ins, leave requests, and task completion.',
  finance: 'Candidate career services sales, employer invoicing, GST, refunds, collections, and outstanding INR.',
  career_services: 'Optional career service order volumes, completion counts, and INR revenue.',
};

async function computeReport(moduleName: string, query: Record<string, unknown>) {
  const { startDate, endDate, location } = query;
  const dateFilter: Record<string, Date> = {};
  if (startDate) dateFilter.$gte = new Date(String(startDate));
  if (endDate) dateFilter.$lte = new Date(String(endDate));
  const createdFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};
  const locFilter = location ? { location: { $regex: String(location), $options: 'i' } } : {};

  switch (moduleName) {
    case 'marketplace': {
      const [candidateRegistrations, totalJobs, publishedJobs, rejectedJobs, hotJobs, totalApplications] =
        await Promise.all([
          UserModel.countDocuments({ role: 'candidate', isDeleted: false, ...createdFilter }),
          JobModel.countDocuments({ isDeleted: false, ...locFilter, ...createdFilter }),
          JobModel.countDocuments({ status: 'published', isDeleted: false, ...locFilter, ...createdFilter }),
          JobModel.countDocuments({ status: 'rejected', isDeleted: false, ...locFilter, ...createdFilter }),
          JobModel.countDocuments({ status: 'published', classification: 'hot', isDeleted: false, ...locFilter }),
          ApplicationModel.countDocuments(createdFilter),
        ]);
      return {
        candidateRegistrations,
        totalJobs,
        publishedJobs,
        rejectedJobs,
        hotJobs,
        totalApplications,
      };
    }
    case 'employer': {
      const [totalCompanies, approvedCompanies, pendingCompanies, suspendedCompanies] = await Promise.all([
        CompanyModel.countDocuments({ isDeleted: false, ...locFilter, ...createdFilter }),
        CompanyModel.countDocuments({ verificationStatus: 'approved', isDeleted: false, ...locFilter }),
        CompanyModel.countDocuments({ verificationStatus: 'pending', isDeleted: false, ...locFilter }),
        CompanyModel.countDocuments({ verificationStatus: 'suspended', isDeleted: false, ...locFilter }),
      ]);
      return { totalCompanies, approvedCompanies, pendingCompanies, suspendedCompanies };
    }
    case 'recruitment_funnel': {
      const [totalSubmissions, submittedToClient, closedPlacements] = await Promise.all([
        CandidateSubmission.countDocuments(createdFilter),
        CandidateSubmission.countDocuments({ stage: { $in: ['submitted', 'interview', 'selected', 'offer', 'joined'] } }),
        PlacementModel.countDocuments({ hiringChannel: 'managed', status: 'closed' }),
      ]);
      return { totalSubmissions, submittedToClient, closedPlacements };
    }
    case 'hr_performance': {
      const [counsellingSessions, screeningReviews, tasksCompleted] = await Promise.all([
        CounsellingSession.countDocuments(createdFilter),
        ScreeningReview.countDocuments(createdFilter),
        HrmsTask.countDocuments({ status: 'completed', ...createdFilter }),
      ]);
      return { counsellingSessions, screeningReviews, tasksCompleted };
    }
    case 'client_service': {
      const [activeClients, openVacancies, filledVacancies] = await Promise.all([
        ManagedClient.countDocuments({ agreementStatus: 'active', ...locFilter }),
        ManagedRequirement.countDocuments({ status: 'open', ...locFilter }),
        ManagedRequirement.countDocuments({ status: 'filled', ...locFilter }),
      ]);
      return { activeClients, openVacancies, filledVacancies };
    }
    case 'hrms': {
      const [activeEmployees, attendanceRecords, pendingLeaves, completedTasks] = await Promise.all([
        Employee.countDocuments({ status: 'active' }),
        Attendance.countDocuments(createdFilter),
        LeaveRequest.countDocuments({ status: 'pending' }),
        HrmsTask.countDocuments({ status: 'completed' }),
      ]);
      return { activeEmployees, attendanceRecords, pendingLeaves, completedTasks };
    }
    case 'finance': {
      const [invoices, refunds, candidatePaid] = await Promise.all([
        EmployerInvoiceModel.find(createdFilter).lean(),
        RefundModel.aggregate([
          { $match: { status: { $in: ['approved', 'processed'] } } },
          { $group: { _id: null, totalINR: { $sum: '$amountINR' } } },
        ]),
        Payment.aggregate([
          { $match: { purpose: { $in: ['career_service', 'candidate_premium'] }, status: 'paid' } },
          { $group: { _id: null, totalINR: { $sum: '$amountINR' } } },
        ]),
      ]);
      const employerInvoicedINR = invoices.reduce((a, b) => a + b.totalINR, 0);
      const gstTotalINR = invoices.reduce((a, b) => a + b.gstINR, 0);
      const collectedINR = invoices.reduce((a, b) => a + b.paidINR, 0);
      return {
        candidateSalesINR: candidatePaid[0]?.totalINR ?? 0,
        employerInvoicedINR,
        gstTotalINR,
        collectedINR,
        outstandingINR: Math.max(0, employerInvoicedINR - collectedINR),
        refundedINR: refunds[0]?.totalINR ?? 0,
      };
    }
    case 'career_services': {
      const [totalOrders, completedOrders, revenue] = await Promise.all([
        CareerServiceOrder.countDocuments(createdFilter),
        CareerServiceOrder.countDocuments({ status: 'completed', ...createdFilter }),
        Payment.aggregate([
          { $match: { purpose: 'career_service', status: 'paid' } },
          { $group: { _id: null, totalINR: { $sum: '$amountINR' } } },
        ]),
      ]);
      return { totalOrders, completedOrders, revenueINR: revenue[0]?.totalINR ?? 0 };
    }
    default:
      return null;
  }
}

// --- Role-Specific Analytics & Reports ---
reportsRouter.get(
  '/role/hr-manager',
  authorizeRoles('super_admin', 'admin', 'hr_head', 'recruitment_manager', 'hr_operations_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { startDate, endDate, clientId, page = '1', limit = '20' } = req.query;
      const dateFilter: Record<string, Date> = {};
      if (startDate) dateFilter.$gte = new Date(String(startDate));
      if (endDate) dateFilter.$lte = new Date(String(endDate));
      const createdFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

      const scopedIds =
        ['super_admin', 'admin', 'hr_head'].includes(req.user!.role)
          ? null
          : await getScopedInternalUserIds(req.user!);

      const vacancyFilter: Record<string, unknown> = { ...createdFilter };
      const taskFilter: Record<string, unknown> = { ...createdFilter };
      const subFilter: Record<string, unknown> = { ...createdFilter };
      if (clientId) {
        vacancyFilter.clientId = String(clientId);
        subFilter.clientId = String(clientId);
      }
      if (scopedIds !== null) {
        vacancyFilter.assignedRecruiterId = { $in: scopedIds };
        taskFilter.assignedTo = { $in: scopedIds };
        subFilter.recruiterId = { $in: scopedIds };
      }

      const pageNum = Math.max(1, Number(page));
      const limitNum = Math.min(50, Math.max(1, Number(limit)));

      const [
        totalVacancies,
        openVacancies,
        totalSubmissions,
        submittedCount,
        interviewsCount,
        placementsCount,
        overdueTasks,
        completedTasks,
        vacanciesPage,
      ] = await Promise.all([
        ManagedRequirement.countDocuments(vacancyFilter),
        ManagedRequirement.countDocuments({ ...vacancyFilter, status: 'open' }),
        CandidateSubmission.countDocuments(subFilter),
        CandidateSubmission.countDocuments({
          ...subFilter,
          stage: { $in: ['submitted', 'interview', 'selected', 'offer', 'joined'] },
        }),
        CandidateSubmission.countDocuments({
          ...subFilter,
          stage: { $in: ['interview', 'selected', 'offer', 'joined'] },
        }),
        PlacementModel.countDocuments({ hiringChannel: 'managed', ...createdFilter }),
        HrmsTask.countDocuments({ ...taskFilter, status: { $ne: 'completed' }, dueDate: { $lt: new Date() } }),
        HrmsTask.countDocuments({ ...taskFilter, status: 'completed' }),
        ManagedRequirement.find(vacancyFilter)
          .select('title location status openings assignedTeam createdAt')
          .sort({ createdAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum)
          .lean(),
      ]);

      res.json({
        success: true,
        message: 'HR Manager report generated',
        data: {
          metrics: {
            totalVacancies,
            openVacancies,
            totalSubmissions,
            submittedCount,
            submissionConversionPercent: totalSubmissions
              ? Math.round((submittedCount / totalSubmissions) * 100)
              : 0,
            interviewsCount,
            placementsCount,
            overdueTasks,
            completedTasks,
          },
          vacancies: vacanciesPage,
        },
        meta: {
          page: pageNum,
          limit: limitNum,
          total: totalVacancies,
          totalPages: Math.ceil(totalVacancies / limitNum),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.get(
  '/role/hr-employee',
  authorizeRoles(...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const uid = req.user!.id;
      const [
        assignedVacancies,
        submissions,
        counsellingSessions,
        screeningReviews,
        placementsClosed,
        targets,
      ] = await Promise.all([
        ManagedRequirement.countDocuments({ assignedRecruiterId: uid }),
        CandidateSubmission.find({ recruiterId: uid }).select('contactAttempts stage nextFollowUpAt').lean(),
        CounsellingSession.countDocuments({ counsellorId: uid }),
        ScreeningReview.countDocuments({ reviewerId: uid }),
        PlacementModel.countDocuments({ closedBy: uid, status: 'closed' }),
        TargetModel.find({ $or: [{ employeeUserId: uid }, { roleCode: req.user!.role }] }).lean(),
      ]);

      const contactAttempts = submissions.reduce((acc, s) => acc + (s.contactAttempts ?? 0), 0);
      res.json({
        success: true,
        message: 'HR Employee personal report generated',
        data: {
          assignedVacancies,
          submissionsCount: submissions.length,
          contactAttempts,
          counsellingSessions,
          screeningReviews,
          placementsClosed,
          targets,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.get(
  '/role/employer',
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const cid = req.user.companyId;
      const [
        totalJobs,
        publishedJobs,
        totalApplicants,
        shortlistedApplicants,
        rejectedApplicants,
        interviewsCount,
        selectedAndJoined,
        managedRequests,
        invoices,
      ] = await Promise.all([
        JobModel.countDocuments({ companyId: cid, isDeleted: false }),
        JobModel.countDocuments({ companyId: cid, status: 'published', isDeleted: false }),
        ApplicationModel.countDocuments({ companyId: cid }),
        ApplicationModel.countDocuments({ companyId: cid, status: 'shortlisted' }),
        ApplicationModel.countDocuments({ companyId: cid, status: 'rejected' }),
        Interview.countDocuments({ companyId: cid }),
        ApplicationModel.countDocuments({
          companyId: cid,
          status: { $in: ['selected', 'offer_released', 'offer_accepted', 'joined'] },
        }),
        RecruitmentRequestModel.countDocuments({ companyId: cid }),
        EmployerInvoiceModel.find({ companyId: cid }).select('invoiceNumber totalINR paidINR status').lean(),
      ]);

      res.json({
        success: true,
        message: 'Employer report generated',
        data: {
          totalJobs,
          publishedJobs,
          totalApplicants,
          shortlistedApplicants,
          rejectedApplicants,
          interviewsCount,
          selectedAndJoined,
          managedRequests,
          invoicesCount: invoices.length,
          invoicedINR: invoices.reduce((a, b) => a + b.totalINR, 0),
          paidINR: invoices.reduce((a, b) => a + b.paidINR, 0),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.get(
  '/role/candidate',
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const uid = req.user!.id;
      const [applications, upcomingInterviews, offers, careerOrders] = await Promise.all([
        ApplicationModel.find({ candidateId: uid }).select('status').lean(),
        Interview.countDocuments({ candidateId: uid, status: { $in: ['scheduled', 'rescheduled'] } }),
        OfferModel.find({ candidateId: uid }).select('status').lean(),
        CareerServiceOrder.find({ candidateId: uid }).select('serviceType status priceINR').lean(),
      ]);

      const statusBreakdown = applications.reduce<Record<string, number>>((acc, a) => {
        acc[a.status] = (acc[a.status] ?? 0) + 1;
        return acc;
      }, {});

      res.json({
        success: true,
        message: 'Candidate analytics generated',
        data: {
          totalApplications: applications.length,
          statusBreakdown,
          upcomingInterviews,
          offersCount: offers.length,
          careerOrdersCount: careerOrders.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.get('/:module', requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), async (req, res, next) => {
  try {
    const moduleName = String(req.params.module);
    const metrics = await computeReport(moduleName, req.query as Record<string, unknown>);
    if (!metrics) {
      res.status(404).json({ success: false, message: 'Unknown reporting module' });
      return;
    }
    res.json({
      success: true,
      message: `${moduleName} report generated`,
      data: {
        module: moduleName,
        definition: REPORT_DEFINITIONS[moduleName],
        metrics,
      },
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get(
  '/:module/export',
  requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const moduleName = String(req.params.module);
    const metrics = await computeReport(moduleName, req.query as Record<string, unknown>);
    if (!metrics) {
      res.status(404).json({ success: false, message: 'Unknown reporting module' });
      return;
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'REPORT_EXPORTED',
      targetType: 'Report',
      targetId: moduleName,
      requestId: req.requestId,
      metadata: { format: 'csv' },
    });

    const header = 'metric,value\n';
    const rows = Object.entries(metrics)
      .map(([k, v]) => `${k},${v}`)
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="essprout-${moduleName}.csv"`);
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});
