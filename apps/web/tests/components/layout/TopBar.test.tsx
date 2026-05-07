import React from 'react';
import { render, screen } from '../../utils';
import { TopBar } from '../../../src/components/layout/TopBar';
import { describe, it, expect } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { useAuthStore } from '../../../src/stores/auth.store';

describe('TopBar Component', () => {
  it('renders page title from path', () => {
    useAuthStore.getState().setAuth('token', { id: '1', name: 'Test User', email: 'test@example.com' });
    render(
      <BrowserRouter>
        <TopBar />
      </BrowserRouter>
    );
    expect(screen.getByText('page.dashboard')).toBeInTheDocument();
  });

  it('renders notification bell', () => {
    render(
      <BrowserRouter>
        <TopBar />
      </BrowserRouter>
    );
    expect(document.querySelector('svg.lucide-bell')).toBeInTheDocument();
  });

  it('renders user info', () => {
    render(
      <BrowserRouter>
        <TopBar />
      </BrowserRouter>
    );
    expect(screen.getByText('Test User')).toBeInTheDocument();
  });
});
