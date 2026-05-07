import { renderHook, waitFor } from '@testing-library/react';
import { useStatuses } from '../../src/hooks/useStatuses';
import { describe, it, expect } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const queryClient = new QueryClient();
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    {children}
  </QueryClientProvider>
);

describe('useStatuses hook', () => {
  it('fetches statuses', async () => {
    const { result } = renderHook(() => useStatuses(), { wrapper });
    
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
      expect(result.current.data?.length).toBeGreaterThan(0);
    });
  });
});
