import React from 'react';
import { render, screen, waitFor } from '../utils';
import ModuleDetail from '../../src/pages/ModuleDetail';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

describe('ModuleDetail Page', () => {
  it('renders module details from MSW', async () => {
    render(
      <MemoryRouter initialEntries={['/modules/modules']}>
        <Routes>
          <Route path="/modules/:slug" element={<ModuleDetail />} />
        </Routes>
      </MemoryRouter>
    );
    
    await waitFor(() => {
      expect(screen.getAllByText('Cấu hình hệ thống').length).toBeGreaterThan(0);
      expect(screen.getByText('modules')).toBeInTheDocument();
      expect(screen.getByText('/modules')).toBeInTheDocument();
    });
  });

  it('renders action buttons', async () => {
    render(
      <MemoryRouter initialEntries={['/modules/modules']}>
        <Routes>
          <Route path="/modules/:slug" element={<ModuleDetail />} />
        </Routes>
      </MemoryRouter>
    );
    
    await waitFor(() => {
      expect(screen.getAllByText(/chỉnh sửa/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/in ấn/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/xuất dữ liệu/i).length).toBeGreaterThan(0);
    });
  });

  it('shows error state for non-existent module', async () => {
    render(
      <MemoryRouter initialEntries={['/modules/non-existent']}>
        <Routes>
          <Route path="/modules/:slug" element={<ModuleDetail />} />
        </Routes>
      </MemoryRouter>
    );
    
    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy mô-đun')).toBeInTheDocument();
    });
  });
});
