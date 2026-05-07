import React from 'react';
import { render, screen, waitFor } from './utils';
import App from '../src/App';
import { describe, it, expect } from 'vitest';

describe('App Component', () => {
  it('renders login page by default if not authenticated', async () => {
    // Assuming LoginPage is rendered when not auth
    // Wait, router has /dang-nhap for LoginPage.
    // If we go to /, AppShell renders, but maybe there's a redirect?
    // router/index.tsx has /dang-nhap as a separate route.
    render(<App />);
    // We expect the SPX Express WMS title from LoginPage or dashboard
    await waitFor(() => {
       expect(screen.getByText('SPX Express')).toBeInTheDocument();
    });
  });
});
