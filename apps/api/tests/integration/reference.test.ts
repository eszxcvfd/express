import { describe, it, expect, vi, beforeEach } from 'vitest';
import app from '../../src/index';
import { redis } from '../../src/lib/redis';
import { verifyToken } from '../../src/lib/jwt';
import { productService } from '../../src/services/product.service';
import { supplierService } from '../../src/services/supplier.service';
import { warehouseService } from '../../src/services/warehouse.service';

// Mock dependencies
vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
}));

vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  isBlocklisted: vi.fn().mockResolvedValue(false),
}));

vi.mock('../../src/services/product.service', () => ({
  productService: {
    listProducts: vi.fn(),
  },
}));

vi.mock('../../src/services/supplier.service', () => ({
  supplierService: {
    listSuppliers: vi.fn(),
  },
}));

vi.mock('../../src/services/warehouse.service', () => ({
  warehouseService: {
    listWarehouses: vi.fn(),
  },
}));

// Mock db for auth middleware check
vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([{ status: 'active' }]),
    query: {
      users: {
        findFirst: vi.fn().mockResolvedValue({ status: 'active', id: 'user-id', role: 'quality_management_staff' }),
      }
    }
  },
}));

describe('Reference Data Routes Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockToken = 'valid-token';
  const qualityPayload = { sub: 'q1', role: 'quality_management_staff', username: 'quality', fullName: 'Quality' };
  const accountingPayload = { sub: 'a1', role: 'accounting_staff', username: 'accounting', fullName: 'Accounting' };

  describe('GET /api/v1/products', () => {
    it('should allow quality_management_staff to view products', async () => {
      vi.mocked(verifyToken).mockResolvedValue(qualityPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(productService.listProducts).mockResolvedValue([]);

      const res = await app.request('/api/v1/products', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
      expect(productService.listProducts).toHaveBeenCalled();
    });

    it('should allow accounting_staff to view products', async () => {
      vi.mocked(verifyToken).mockResolvedValue(accountingPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(productService.listProducts).mockResolvedValue([]);

      const res = await app.request('/api/v1/products', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/v1/suppliers', () => {
    it('should allow quality_management_staff to view suppliers', async () => {
      vi.mocked(verifyToken).mockResolvedValue(qualityPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(supplierService.listSuppliers).mockResolvedValue([]);

      const res = await app.request('/api/v1/suppliers', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
      expect(supplierService.listSuppliers).toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/warehouses', () => {
    it('should allow quality_management_staff to view warehouses', async () => {
      vi.mocked(verifyToken).mockResolvedValue(qualityPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(warehouseService.listWarehouses).mockResolvedValue([]);

      const res = await app.request('/api/v1/warehouses', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
      expect(warehouseService.listWarehouses).toHaveBeenCalled();
    });
  });
});
