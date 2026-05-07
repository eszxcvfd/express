import React from 'react';
import { render, screen, waitFor } from '../utils';
import Dashboard from '../../src/pages/Dashboard';
import { describe, it, expect, vi } from 'vitest';
import { BrowserRouter } from 'react-router-dom';

describe('Dashboard Page', () => {
  it('renders metrics cards with correct labels', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    
    expect(screen.getByText('Tổng tồn kho')).toBeInTheDocument();
    expect(screen.getByText('Giao dịch hôm nay')).toBeInTheDocument();
    expect(screen.getByText('Đơn hàng chờ xử lý')).toBeInTheDocument();
    expect(screen.getByText('Đã hoàn thành')).toBeInTheDocument();
  });

  it('renders module grid with data from MSW', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    
    // Wait for the modules to load from MSW
    await waitFor(() => {
      const titles = screen.getAllByText('Bảng điều khiển');
      expect(titles.length).toBeGreaterThan(0);
      expect(screen.getByText('Cấu hình hệ thống')).toBeInTheDocument();
    });
  });

  it('shows coming soon badge for disabled modules', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    
    await waitFor(() => {
      // 'Quản lý tồn kho' is disabled in mockData.ts
      expect(screen.getByText('Quản lý tồn kho')).toBeInTheDocument();
      const comingSoonBadges = screen.getAllByText('Sắp ra mắt');
      expect(comingSoonBadges.length).toBeGreaterThan(0);
    });
  });
});
