import { useUIStore } from '../../src/stores/ui.store';
import { describe, it, expect, beforeEach } from 'vitest';

describe('UI Store', () => {
  beforeEach(() => {
    useUIStore.getState().setSidebarOpen(true);
  });

  it('toggles sidebar', () => {
    expect(useUIStore.getState().sidebarOpen).toBe(true);
    useUIStore.getState().toggleSidebar();
    expect(useUIStore.getState().sidebarOpen).toBe(false);
  });

  it('sets sidebar open', () => {
    useUIStore.getState().setSidebarOpen(false);
    expect(useUIStore.getState().sidebarOpen).toBe(false);
    useUIStore.getState().setSidebarOpen(true);
    expect(useUIStore.getState().sidebarOpen).toBe(true);
  });
});
