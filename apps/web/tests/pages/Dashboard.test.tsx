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
    
    expect(screen.getByText('dashboard.metrics.total_inventory')).toBeInTheDocument();
    expect(screen.getByText('dashboard.metrics.today_transactions')).toBeInTheDocument();
    expect(screen.getByText('dashboard.metrics.pending_orders')).toBeInTheDocument();
    expect(screen.getByText('dashboard.metrics.completed_today')).toBeInTheDocument();
  });

  it('renders module grid with data from MSW', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    
    // Wait for the modules to load from MSW
    await waitFor(() => {
      // nav.dashboard is the header
      expect(screen.getByText('nav.dashboard')).toBeInTheDocument();
      // Bảng điều khiển is the module name (from mockData.ts)
      expect(screen.getByText('Bảng điều khiển')).toBeInTheDocument();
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
      const comingSoonBadges = screen.getAllByText('module.coming_soon');
      expect(comingSoonBadges.length).toBeGreaterThan(0);
    });
  });
});
