import { useToastStore } from '../../src/stores/toast.store';
import { describe, it, expect, beforeEach } from 'vitest';

describe('Toast Store', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
  });

  it('adds a toast', () => {
    useToastStore.getState().addToast('Message', 'success');
    expect(useToastStore.getState().toasts.length).toBe(1);
    expect(useToastStore.getState().toasts[0].message).toBe('Message');
  });

  it('removes a toast', () => {
    useToastStore.getState().addToast('Message', 'success');
    const id = useToastStore.getState().toasts[0].id;
    useToastStore.getState().removeToast(id);
    expect(useToastStore.getState().toasts.length).toBe(0);
  });
});
