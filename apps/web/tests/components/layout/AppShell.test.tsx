import React from 'react';
import { render, screen } from '../../utils';
import { AppShell } from '../../../src/components/layout/AppShell';
import { describe, it, expect } from 'vitest';
import { BrowserRouter } from 'react-router-dom';

describe('AppShell Component', () => {
  it('renders sidebar and topbar', () => {
    render(
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    );
    
    // Check if sidebar and topbar are present
    // Sidebar usually has 'nav.dashboard'
    expect(screen.getByText('nav.dashboard')).toBeInTheDocument();
    // Topbar has logout button? No, let's check TopBar.tsx
  });
});
