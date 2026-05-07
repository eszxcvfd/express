import React from 'react';
import { render, screen, waitFor } from '../../utils';
import { Sidebar } from '../../../src/components/layout/Sidebar';
import { describe, it, expect } from 'vitest';
import { BrowserRouter } from 'react-router-dom';

describe('Sidebar Component', () => {
  it('renders navigation links', async () => {
    render(
      <BrowserRouter>
        <Sidebar />
      </BrowserRouter>
    );
    
    expect(screen.getByText('nav.dashboard')).toBeInTheDocument();
    
    // Wait for modules to load from MSW
    await waitFor(() => {
      // Modules from mockData.ts
      expect(screen.getByText('Cấu hình hệ thống')).toBeInTheDocument();
    });
  });

  it('renders settings link', () => {
    render(
      <BrowserRouter>
        <Sidebar />
      </BrowserRouter>
    );
    expect(screen.getByText('nav.settings')).toBeInTheDocument();
  });
});
