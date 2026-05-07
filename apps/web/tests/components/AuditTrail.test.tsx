import React from 'react';
import { render, screen, waitFor } from '../utils';
import { AuditTrail } from '../../src/components/records/AuditTrail';
import { describe, it, expect, vi } from 'vitest';

describe('AuditTrail Component', () => {
  it('renders loading state', () => {
    render(<AuditTrail table="modules" recordId="123" />);
    const pulses = document.querySelectorAll('.animate-pulse');
    expect(pulses.length).toBeGreaterThan(0);
  });

  it('renders audit entries from MSW', async () => {
    render(<AuditTrail table="modules" recordId="00000000-0000-0000-0000-000000000002" />);
    
    await waitFor(() => {
      // In mockData.ts, audit entries have actionType 'created' or 'updated'
      // Translations in vi.json: created -> Đã tạo, updated -> Đã cập nhật
      expect(screen.getByText('Đã tạo')).toBeInTheDocument();
      expect(screen.getByText('Đã cập nhật')).toBeInTheDocument();
      expect(screen.getAllByText('Quản trị viên').length).toBeGreaterThan(0);
    });
  });

  it('renders empty state when no entries found', async () => {
    // record-not-found will return empty array in handlers.ts
    render(<AuditTrail table="modules" recordId="record-not-found" />);
    
    await waitFor(() => {
      expect(screen.getByText('Không có nhật ký')).toBeInTheDocument();
    });
  });
});
