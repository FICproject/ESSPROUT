import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { formatDateTimeIST } from '@essprout/utils';
import { adminApi } from '../lib/api';

interface AdminUserRow {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  assignedRoles?: string[];
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export function UsersView() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);
  const [selectedUser, setSelectedUser] = useState<Record<string, any> | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'recruiter',
    department: 'Recruitment',
    designation: 'Recruiter',
  });

  const loadUsers = () => {
    setLoading(true);
    setError('');
    const params: Record<string, string> = {};
    if (search) params.q = search;
    if (roleFilter) params.role = roleFilter;
    if (activeFilter) params.isActive = activeFilter;

    adminApi
      .get('/admin/users', { params })
      .then((res) => setUsers((res.data?.data ?? []).filter((u: AdminUserRow) => u.role !== 'super_admin')))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load users.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter, activeFilter]);

  const inspectUser = async (id: string) => {
    try {
      const { data } = await adminApi.get(`/admin/users/${id}`);
      setSelectedUser(data.data);
    } catch {
      setError('Failed to load user details & history.');
    }
  };

  const toggleStatus = async (u: AdminUserRow) => {
    try {
      await adminApi.patch(`/admin/users/${u._id}/status`, {
        isActive: !u.isActive,
        reason: u.isActive ? 'Suspended by Admin' : 'Activated by Admin',
      });
      setFeedback(`User ${u.email} ${u.isActive ? 'suspended' : 'activated'}.`);
      loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update user status.');
    }
  };

  const toggleVerify = async (u: AdminUserRow) => {
    try {
      await adminApi.patch(`/admin/users/${u._id}/verify`, { isVerified: !u.isVerified });
      setFeedback(`User ${u.email} verification updated.`);
      loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update verification.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.post('/admin/users', {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
        isVerified: true,
        employee: !['candidate', 'company_owner', 'employer_hr', 'admin', 'super_admin'].includes(form.role)
          ? { department: form.department, designation: form.designation }
          : undefined,
      });
      setFeedback(`User ${form.email} created.`);
      setShowCreate(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        role: 'recruiter',
        department: 'Recruitment',
        designation: 'Recruiter',
      });
      loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create user.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#151515]">User Management</h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Manage Candidates, Employers, and Internal Essprout staff with activation, verification, and audit history.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="rounded-xl bg-[#A6101E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7A0C16]"
        >
          {showCreate ? 'Close Form' : '+ Create User'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] px-4 py-3 text-xs text-[#7A0C16]">
          {feedback}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateUser} className="grid gap-3 rounded-2xl border border-[#E2E6E3] bg-white p-5 sm:grid-cols-3">
          <input
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Phone (+91)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
          />
          <div className="relative">
            <input
              required
              type={showPassword ? 'text' : 'password'}
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm"
          >
            <option value="recruiter">Internal Recruiter</option>
            <option value="team_leader">Internal Team Leader</option>
            <option value="recruitment_manager">Internal Recruitment Manager</option>
            <option value="hr_head">Internal HR Head</option>
            <option value="hr_operations_manager">Internal HR Ops Manager</option>
            <option value="admin">Platform Admin</option>
            <option value="candidate">Candidate</option>
            <option value="company_owner">Company Owner</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#A6101E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7A0C16]"
          >
            Save User
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="flex-1 rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          >
            <option value="">All Roles</option>
            <option value="candidate">Candidate</option>
            <option value="company_owner">Company Owner</option>
            <option value="employer_hr">Employer HR</option>
            <option value="hr_head">HR Head</option>
            <option value="recruitment_manager">Recruitment Manager</option>
            <option value="team_leader">Team Leader</option>
            <option value="recruiter">Recruiter</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
          <button
            onClick={loadUsers}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-sm font-medium hover:border-[#A6101E]"
          >
            Search
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-xs font-semibold uppercase text-[#5C6460]">
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Verified</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-[#5C6460]">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-[#5C6460]">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="border-b border-[#E2E6E3] last:border-0">
                    <td className="px-3 py-3 font-medium">{u.fullName}</td>
                    <td className="px-3 py-3 text-xs text-[#5C6460]">{u.email}</td>
                    <td className="px-3 py-3 text-xs">{(u.assignedRoles ?? [u.role]).join(', ')}</td>
                    <td className="px-3 py-3 text-xs">
                      {u.isVerified ? (
                        <span className="rounded-full bg-[#FBECEE] px-2 py-0.5 text-[#7A0C16]">Verified</span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Unverified</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {u.isActive ? (
                        <span className="rounded-full bg-[#FBECEE] px-2 py-0.5 text-[#7A0C16]">Active</span>
                      ) : (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">Suspended</span>
                      )}
                    </td>
                    <td className="px-3 py-3 space-x-2 text-xs">
                      <button
                        onClick={() => inspectUser(u._id)}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 hover:border-[#A6101E]"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => toggleVerify(u)}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 hover:border-[#A6101E]"
                      >
                        {u.isVerified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        onClick={() => toggleStatus(u)}
                        className="rounded-lg border border-[#E2E6E3] px-2.5 py-1 hover:border-red-400"
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedUser && (
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">
              User Details: {selectedUser.fullName} ({selectedUser.email})
            </h2>
            <button
              onClick={() => setSelectedUser(null)}
              className="text-xs font-semibold text-[#5C6460] hover:text-[#151515]"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs text-[#5C6460]">
            Roles: {(selectedUser.assignedRoles ?? [selectedUser.role]).join(', ')} • Phone:{' '}
            {selectedUser.phone || '—'}
          </p>
          {selectedUser.company && (
            <p className="mt-1 text-xs text-[#5C6460]">
              Company: {selectedUser.company.name} ({selectedUser.company.verificationStatus})
            </p>
          )}
          {selectedUser.employee && (
            <p className="mt-1 text-xs text-[#5C6460]">
              Employee: {selectedUser.employee.employeeCode} • {selectedUser.employee.department} /{' '}
              {selectedUser.employee.designation}
            </p>
          )}
          <h3 className="mt-4 text-xs font-semibold uppercase text-[#5C6460]">Recent Audit History</h3>
          <div className="mt-2 space-y-1.5 text-xs">
            {(selectedUser.auditHistory ?? []).length === 0 ? (
              <p className="text-[#5C6460]">No audit entries recorded.</p>
            ) : (
              selectedUser.auditHistory.map((a: any) => (
                <div key={a._id} className="flex justify-between border-b border-[#E2E6E3] pb-1">
                  <span>{a.action}</span>
                  <span className="text-[#5C6460]">{formatDateTimeIST(a.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
