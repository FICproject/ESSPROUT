import { describe, it, expect } from 'vitest';
import { hasPermission, PERMISSIONS } from '@essprout/permissions';
import { registerSchema } from '@essprout/schemas';

describe('ESSPROUT RBAC & Schemas', () => {
  it('enforces role permissions accurately', () => {
    expect(hasPermission('super_admin', PERMISSIONS.MANAGE_PLATFORM)).toBe(true);
    expect(hasPermission('candidate', PERMISSIONS.MANAGE_PLATFORM)).toBe(false);
    expect(hasPermission('employer_hr', PERMISSIONS.APPROVE_JOBS)).toBe(false);
    expect(hasPermission('company_owner', PERMISSIONS.APPROVE_JOBS)).toBe(true);
  });

  it('validates candidate registration payload with Indian phone', () => {
    const valid = registerSchema.safeParse({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '+91 9876543210',
      password: 'StrongPassword123',
      role: 'candidate',
    });
    expect(valid.success).toBe(true);

    const invalidPhone = registerSchema.safeParse({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '12345',
      password: 'StrongPassword123',
      role: 'candidate',
    });
    expect(invalidPhone.success).toBe(false);
  });
});
