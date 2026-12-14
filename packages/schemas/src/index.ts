import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const registerSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(10, 'Valid phone number is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['candidate', 'company_owner']).default('candidate'),
});

export const jobCreateSchema = z.object({
  title: z.string().min(3, 'Job title is required'),
  category: z.string().min(2, 'Category is required'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  skills: z.array(z.string()).min(1, 'At least one skill is required'),
  experienceMin: z.number().min(0),
  experienceMax: z.number().min(0),
  qualification: z.string().min(1, 'Qualification is required'),
  salaryMin: z.number().min(0).optional(),
  salaryMax: z.number().min(0).optional(),
  vacancies: z.number().int().min(1).default(1),
  location: z.string().min(2, 'Location is required'),
  jobType: z.enum(['Full-Time', 'Part-Time', 'Internship', 'Remote', 'Hybrid', 'Contract']),
  workMode: z.enum(['On-site', 'Remote', 'Hybrid']).default('On-site'),
  classification: z.enum(['normal', 'hot']).default('normal'),
  immediateJoining: z.boolean().default(false),
  applicationDeadline: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type JobCreateInput = z.infer<typeof jobCreateSchema>;
