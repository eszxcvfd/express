import React from 'react';
import { render, screen, fireEvent, waitFor } from '../utils';
import LoginPage from '../../src/pages/LoginPage';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

describe('LoginPage', () => {
  it('renders login form', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText('SPX Express WMS')).toBeInTheDocument();
    const loginButton = screen.getByText('Mock Login (Admin)');
    fireEvent.click(loginButton);
  });
});
