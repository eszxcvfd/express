import React from 'react';
import { render, screen } from '../utils';
import { StatusBadge } from '../../src/components/data/StatusBadge';
import { describe, it, expect } from 'vitest';

describe('StatusBadge Component', () => {
  it('renders ACTIVE status', () => {
    render(<StatusBadge status="true" />);
    expect(screen.getByText('status.ACTIVE')).toBeInTheDocument();
  });

  it('renders INACTIVE status', () => {
    render(<StatusBadge status="false" />);
    expect(screen.getByText('status.INACTIVE')).toBeInTheDocument();
  });

  it('renders other statuses', () => {
    render(<StatusBadge status="DRAFT" />);
    expect(screen.getByText('status.DRAFT')).toBeInTheDocument();
  });
});
