import { z } from 'zod';

export const USER_ROLES = [
  'system_administrator',
  'hr_manager',
  'warehouse_director',
  'accounting_staff',
  'quality_management_staff',
  'warehouse_operations_manager',
  'warehouse_operator',
  'supplier_portal',
] as const;

export const USER_STATUSES = ['active', 'inactive', 'locked', 'deleted'] as const;

export const UserRoleSchema = z.enum(USER_ROLES);
export const UserStatusSchema = z.enum(USER_STATUSES);

export const LoginRequestSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const UserResponseSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  fullName: z.string(),
  employeeCode: z.string(),
  role: UserRoleSchema,
  status: UserStatusSchema,
  email: z.string().email().nullable(),
  supplierId: z.string().optional().nullable(),
  createdAt: z.string(),
});

export const CreateUserSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8),
  fullName: z.string().min(1),
  employeeCode: z.string().min(1),
  role: UserRoleSchema,
  email: z.union([z.string().email(), z.literal('')]).optional().transform(v => v === '' ? undefined : v),
  supplierId: z.string().optional().nullable(),
});

export const UpdateUserSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().email().nullable().optional(),
  supplierId: z.string().optional().nullable(),
});

export const ChangeStatusSchema = z.object({
  status: UserStatusSchema,
});

export const ChangeRoleSchema = z.object({
  role: UserRoleSchema,
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type UserResponse = z.infer<typeof UserResponseSchema>;
export type CreateUserRequest = z.infer<typeof CreateUserSchema>;
export type UpdateUserRequest = z.infer<typeof UpdateUserSchema>;
export type ChangeStatusRequest = z.infer<typeof ChangeStatusSchema>;
export type ChangeRoleRequest = z.infer<typeof ChangeRoleSchema>;
export type ChangePasswordRequest = z.infer<typeof ChangePasswordSchema>;
export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
