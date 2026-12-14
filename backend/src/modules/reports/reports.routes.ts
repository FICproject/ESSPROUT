import { Router } from 'express';
import { PERMISSIONS } from '@essprout/permissions';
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
import { PlacementModel } from '../../database/models/OfferPlacement.js';
import { Attendance, Employee, HrmsTask, LeaveRequest } from '../../database/models/Hrms.js';
import { Payment } from '../../database/models/Payment.js';
import { EmployerInvoiceModel, RefundModel } from '../../database/models/Finance.js';
import { CareerServiceOrder } from '../../database/models/Subscription.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS));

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
      const [publishedJobs, hotJobs, totalApplications] = await Promise.all([
        JobModel.countDocuments({ status: 'published', isDeleted: false, ...locFilter, ...createdFilter }),
        JobModel.countDocuments({ status: 'published', classification: 'hot', isDeleted: false, ...locFilter }),
        ApplicationModel.countDocuments(createdFilter),
      ]);
      return { publishedJobs, hotJobs, totalApplications };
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

reportsRouter.get('/:module', async (req, res, next) => {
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

reportsRouter.get('/:module/export', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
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
