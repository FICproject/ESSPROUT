import React, { useEffect, useState } from 'react';
import { formatDate } from '@essprout/utils';
import { employerApi } from '../lib/api';

export function HrmsAdminView() {
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [attendanceReport, setAttendanceReport] = useState<any[]>([]);
  const [branchForm, setBranchForm] = useState({ name: '', code: '', location: '' });
  const [targetForm, setTargetForm] = useState({
    roleCode: 'recruiter',
    periodKey: new Date().toISOString().slice(0, 7),
    metricKey: 'placements',
    targetValue: 2,
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    Promise.allSettled([
      employerApi.get('/hrms/branches'),
      employerApi.get('/hrms/departments'),
      employerApi.get('/hrms/teams'),
      employerApi.get('/hrms/employees'),
      employerApi.get('/hrms/leaves/calendar'),
      employerApi.get('/hrms/targets'),
      employerApi.get('/hrms/performance/reviews'),
      employerApi.get('/hrms/attendance/report'),
    ]).then(([b, d, t, e, l, tg, rv, att]) => {
      if (b.status === 'fulfilled') setBranches(b.value.data?.data ?? []);
      if (d.status === 'fulfilled') setDepartments(d.value.data?.data ?? []);
      if (t.status === 'fulfilled') setTeams(t.value.data?.data ?? []);
      if (e.status === 'fulfilled') setEmployees(e.value.data?.data ?? []);
      if (l.status === 'fulfilled') setLeaves(l.value.data?.data ?? []);
      if (tg.status === 'fulfilled') setTargets(tg.value.data?.data ?? []);
      if (rv.status === 'fulfilled') setReviews(rv.value.data?.data ?? []);
      if (att.status === 'fulfilled') setAttendanceReport(att.value.data?.data ?? []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const createBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await employerApi.post('/hrms/branches', branchForm);
      setFeedback('Branch created.');
      setBranchForm({ name: '', code: '', location: '' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create branch.');
    }
  };

  const createTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await employerApi.post('/hrms/targets', {
        ...targetForm,
        targetValue: Number(targetForm.targetValue),
      });
      setFeedback('Target configured.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not configure target.');
    }
  };

  const decideLeave = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await employerApi.patch(`/hrms/leaves/${id}/decision`, { status, reason: `${status} by HR` });
      setFeedback(`Leave ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update leave.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold">Internal HRMS &amp; Organisation Structure</h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          Manage Essprout branches, departments, teams, leave calendar, attendance reports, and performance targets.
        </p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {feedback && <div className="rounded-xl border border-[#3C1053]/30 bg-[#F2EBF6] p-3 text-xs text-[#2A0B3B]">{feedback}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={createBranch} className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">
            Org Structure: Branches ({branches.length}), Depts ({departments.length}), Teams ({teams.length})
          </h2>
          <div className="grid grid-cols-3 gap-2">
            <input required placeholder="Branch Name" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
            <input required placeholder="Code (BLR)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
            <input required placeholder="Location" value={branchForm.location} onChange={(e) => setBranchForm({ ...branchForm, location: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
          </div>
          <button type="submit" className="rounded-xl bg-[#3C1053] px-4 py-2 font-semibold text-white">+ Add Branch</button>
          <div className="space-y-1 pt-2">
            {employees.slice(0, 6).map((emp) => (
              <div key={emp._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                <span>{emp.userId?.fullName || emp.employeeCode} ({emp.designation})</span>
                <span className="text-[#5C6460]">{emp.branchId?.name || emp.department}</span>
              </div>
            ))}
          </div>
        </form>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">Team Leave Calendar &amp; Approvals ({leaves.length})</h2>
          <div className="max-h-56 overflow-y-auto space-y-2">
            {leaves.map((l) => (
              <div key={l._id} className="flex items-center justify-between border-b border-[#E2E6E3] pb-1.5">
                <span>
                  {l.userId?.fullName || 'Employee'} • {l.leaveType} ({formatDate(l.startDate)}) — <strong>{l.status}</strong>
                </span>
                {l.status === 'pending' && (
                  <div className="space-x-1">
                    <button onClick={() => decideLeave(l._id, 'approved')} className="rounded border border-[#3C1053] px-2 py-0.5 text-[#3C1053]">Approve</button>
                    <button onClick={() => decideLeave(l._id, 'rejected')} className="rounded border border-red-300 px-2 py-0.5 text-red-700">Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={createTarget} className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3 text-xs">
          <h2 className="font-serif text-lg font-bold">Targets ({targets.length}) &amp; Performance Reviews ({reviews.length})</h2>
          <div className="grid grid-cols-3 gap-2">
            <input required placeholder="Role Code" value={targetForm.roleCode} onChange={(e) => setTargetForm({ ...targetForm, roleCode: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
            <input required placeholder="Metric" value={targetForm.metricKey} onChange={(e) => setTargetForm({ ...targetForm, metricKey: e.target.value })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
            <input required type="number" min={1} value={targetForm.targetValue} onChange={(e) => setTargetForm({ ...targetForm, targetValue: Number(e.target.value) })} className="rounded-xl border border-[#E2E6E3] px-3 py-2" />
          </div>
          <button type="submit" className="rounded-xl bg-[#3C1053] px-4 py-2 font-semibold text-white">Configure Target</button>
        </form>

        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-2 text-xs">
          <h2 className="font-serif text-lg font-bold">Attendance Report ({attendanceReport.length} records)</h2>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {attendanceReport.slice(0, 10).map((a) => (
              <div key={a._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                <span>{a.userId?.fullName || 'Employee'} — {a.dateKey}</span>
                <span className="capitalize">{a.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
