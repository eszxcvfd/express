import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { startScheduler, runPeriodCheck } from '../../src/scheduler/period-check';

describe('Scheduler Guard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should NOT start interval if NODE_ENV is test', () => {
    const setIntervalSpy = vi.spyOn(global, 'setInterval');
    
    // Ensure NODE_ENV is test (it should be in vitest by default)
    expect(process.env.NODE_ENV).toBe('test');
    
    startScheduler();
    
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it('should start interval if NODE_ENV is NOT test', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    
    const setIntervalSpy = vi.spyOn(global, 'setInterval');
    
    try {
      startScheduler();
      expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 5 * 60 * 1000);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});
