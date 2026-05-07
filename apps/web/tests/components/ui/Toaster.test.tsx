import React from 'react';
import { render, screen } from '../../utils';
import { Toaster } from '../../../src/components/ui/Toaster';
import { useToastStore } from '../../../src/stores/toast.store';
import { describe, it, expect, beforeEach } from 'vitest';

describe('Toaster Component', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
  });

  it('renders nothing message-wise when there are no toasts', () => {
    render(<Toaster />);
    expect(screen.queryByText('Test Message')).not.toBeInTheDocument();
  });

  it('renders toast message', () => {
    useToastStore.getState().addToast('Test Message', 'success');
    render(<Toaster />);
    expect(screen.getByText('Test Message')).toBeInTheDocument();
  });
});
