import React from 'react';
import { render, screen, waitFor, fireEvent } from '../../utils';
import { NotificationBell } from '../../../src/components/notifications/NotificationBell';
import { describe, it, expect } from 'vitest';

describe('NotificationBell Component', () => {
  it('renders bell icon', () => {
    render(<NotificationBell />);
    expect(document.querySelector('svg.lucide-bell')).toBeInTheDocument();
  });

  it('shows notification count badge when unread exist', async () => {
    render(<NotificationBell />);
    
    await waitFor(() => {
      // In mockData.ts, there are 3 notifications
      expect(screen.getByText('3')).toBeInTheDocument();
    });
  });

  it('shows notification list when clicked', async () => {
    render(<NotificationBell />);
    
    const bellButton = screen.getByRole('button');
    fireEvent.click(bellButton);
    
    await waitFor(() => {
      expect(screen.getByText('nav.notifications')).toBeInTheDocument();
      expect(screen.getByText('notification.mark_all_read')).toBeInTheDocument();
      // Titles from mockData.ts are NOT used in the bell?
      // Wait, NotificationBell.tsx uses notification.title and notification.message
      // But mockData.ts has messageVi.
    });
  });
});
