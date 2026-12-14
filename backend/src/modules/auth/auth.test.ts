import { describe, it, expect } from 'vitest';
import { hasPermission } from '@essprout/permissions';
import { registerCandidateSchema } from '@essprout/schemas';

describe('ESSPROUT RBAC & Schemas', () => {
  it('enforces role permissions accurately', () => {
    expect(hasPermission('SUPER_ADMIN', 'platform:manage')).toBe(true);
    expect(hasPermission('CANDIDATE', 'platform:manage')).toBe(false);
    expect(hasPermission('EMPLOYER_HR', 'job:approve')).toBe(false);
    expect(hasPermission('COMPANY_OWNER', 'job:approve')).toBe(true);
  });

  it('validates candidate registration payload', () => {
    const valid = registerCandidateSchema.safeParse({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9876543210',
      password: 'StrongPassword123',
    });
    expect(valid.success).toBe(true);
  });
});
