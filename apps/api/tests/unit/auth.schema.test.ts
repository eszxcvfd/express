import { describe, it, expect } from 'vitest';
import { 
  LoginRequestSchema, 
  UserResponseSchema, 
  USER_ROLES, 
  USER_STATUSES 
} from '@wms/shared';

describe('Auth Schemas', () => {
  describe('LoginRequestSchema', () => {
    it('should validate valid login request', () => {
      const valid = { username: 'admin', password: 'password' };
      const result = LoginRequestSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('should reject missing username', () => {
      const invalid = { password: 'password' };
      const result = LoginRequestSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject missing password', () => {
      const invalid = { username: 'admin' };
      const result = LoginRequestSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should strip unknown fields', () => {
      const withExtra = { username: 'admin', password: 'password', remember_me: true };
      const result = LoginRequestSchema.safeParse(withExtra);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).not.toHaveProperty('remember_me');
      }
    });
  });

  describe('UserResponseSchema', () => {
    it('should validate valid user response', () => {
      const valid = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        username: 'admin',
        fullName: 'System Administrator',
        employeeCode: 'ADMIN001',
        role: 'system_administrator',
        status: 'active',
        email: 'admin@example.com',
        createdAt: new Date().toISOString()
      };
      const result = UserResponseSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('should handle null email', () => {
      const valid = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        username: 'admin',
        fullName: 'System Administrator',
        employeeCode: 'ADMIN001',
        role: 'system_administrator',
        status: 'active',
        email: null,
        createdAt: new Date().toISOString()
      };
      const result = UserResponseSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });
  });

  describe('Enums', () => {
    it('should have exactly 8 roles', () => {
      expect(USER_ROLES).toHaveLength(8);
    });

    it('should have exactly 4 statuses', () => {
      expect(USER_STATUSES).toHaveLength(4);
    });
  });
});
