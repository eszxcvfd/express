import { Hono } from 'hono';
import { runPeriodCheck } from '../../scheduler/period-check';

const router = new Hono();

// Middleware to protect internal routes
router.use('*', async (c, next) => {
  const secret = c.req.header('x-internal-secret');
  const expectedSecret = process.env.INTERNAL_SCHEDULER_SECRET;
  
  // Also check for loopback (simplified for node server)
  const isLoopback = c.req.header('host')?.includes('localhost') || c.req.header('host')?.includes('127.0.0.1');

  if (expectedSecret && secret === expectedSecret) {
    return await next();
  }

  if (isLoopback) {
    return await next();
  }

  return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } }, 401);
});

// POST /api/v1/internal/scheduler/send-purchase-orders
router.post('/send-purchase-orders', async (c) => {
  try {
    const { sent } = await runPeriodCheck();
    return c.json({ ok: true, data: { sent } });
  } catch (error: any) {
    return c.json({ ok: false, error: { code: 'INTERNAL_SERVER_ERROR', message: error.message } }, 500);
  }
});

export default router;
