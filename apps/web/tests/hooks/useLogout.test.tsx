import { renderHook, waitFor } from '@testing-library/react';
import { useLogout } from '../../src/hooks/useLogout';
import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const queryClient = new QueryClient();
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <MemoryRouter>
      {children}
    </MemoryRouter>
  </QueryClientProvider>
);

describe('useLogout hook', () => {
  it('calls logout API and clears auth', async () => {
    const { result } = renderHook(() => useLogout(), { wrapper });
    
    result.current.mutate();
    
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });
});
