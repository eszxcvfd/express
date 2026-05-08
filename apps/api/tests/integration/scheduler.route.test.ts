import { describe, it, expect, beforeAll } from 'vitest';
import app from '../../src/index';
import { bootstrap } from '../../src/db';

describe('Internal Scheduler Route Integration', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.INTERNAL_SCHEDULER_SECRET = 'test-secret';
    await bootstrap();
  });

  it('should return 401 if secret is missing and not from loopback', async () => {
    // In test environment, host might be 127.0.0.1, so we need to ensure it fails if we don't mock it.
    // However, Hono app.request() might not set host properly.
    const res = await app.request('/api/v1/internal/scheduler/send-purchase-orders', {
      method: 'POST',
      headers: {
        'Host': 'external-host.com'
      }
    });

    expect(res.status).toBe(401);
  });

  it('should return 200 with correct secret', async () => {
    const res = await app.request('/api/v1/internal/scheduler/send-purchase-orders', {
      method: 'POST',
      headers: {
        'x-internal-secret': 'test-secret'
      }
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toHaveProperty('sent');
  });

  it('should return 200 from localhost without secret', async () => {
    const res = await app.request('/api/v1/internal/scheduler/send-purchase-orders', {
      method: 'POST',
      headers: {
        'Host': 'localhost:3000'
      }
    });

    expect(res.status).toBe(200);
  });
});
