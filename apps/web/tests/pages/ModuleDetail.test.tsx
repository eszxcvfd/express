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
      // module.displayNameVi is 'Cấu hình hệ thống' for slug 'modules'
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
      expect(screen.getAllByText('common.edit').length).toBeGreaterThan(0);
      expect(screen.getAllByText('action.print').length).toBeGreaterThan(0);
      expect(screen.getAllByText('action.export').length).toBeGreaterThan(0);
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
      expect(screen.getByText('module.not_found')).toBeInTheDocument();
    });
  });
});
