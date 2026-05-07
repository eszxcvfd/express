import React from 'react';
import { render, screen, fireEvent, waitFor } from '../utils';
import { ModuleFormModal } from '../../src/components/forms/ModuleFormModal';
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('ModuleFormModal', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    mockOnClose.mockClear();
  });

  it('renders create title when no module is provided', () => {
    render(<ModuleFormModal isOpen={true} onClose={mockOnClose} />);
    expect(screen.getByText('module.create_title')).toBeInTheDocument();
  });

  it('renders edit title when module is provided', () => {
    const mockModule = {
      id: '123',
      slug: 'test-module',
      displayNameVi: 'Test Module',
      navOrder: 1,
      enabled: true,
      routePath: '/test',
      createdAt: new Date().toISOString(),
    };
    render(<ModuleFormModal isOpen={true} onClose={mockOnClose} module={mockModule} />);
    expect(screen.getByText('module.edit_title')).toBeInTheDocument();
  });

  it('populates form with module data', () => {
    const mockModule = {
      id: '123',
      slug: 'test-module',
      displayNameVi: 'Test Module',
      navOrder: 5,
      enabled: false,
      routePath: '/test-route',
      createdAt: new Date().toISOString(),
    };
    render(<ModuleFormModal isOpen={true} onClose={mockOnClose} module={mockModule} />);
    
    expect(screen.getByDisplayValue('test-module')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Module')).toBeInTheDocument();
    expect(screen.getByDisplayValue('/test-route')).toBeInTheDocument();
    expect(screen.getByDisplayValue('5')).toBeInTheDocument();
  });

  it('calls onClose when cancel button is clicked', () => {
    render(<ModuleFormModal isOpen={true} onClose={mockOnClose} />);
    const cancelButton = screen.getByText('common.cancel');
    fireEvent.click(cancelButton);
    expect(mockOnClose).toHaveBeenCalled();
  });
});
