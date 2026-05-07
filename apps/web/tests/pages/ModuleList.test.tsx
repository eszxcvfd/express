import React from 'react';
import { render, screen, waitFor, fireEvent } from '../utils';
import ModuleList from '../../src/pages/ModuleList';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

describe('ModuleList Page', () => {
  it('renders page title and description', () => {
    render(
      <MemoryRouter>
        <ModuleList />
      </MemoryRouter>
    );
    expect(screen.getByText('nav.modules')).toBeInTheDocument();
  });

  it('renders data from MSW mock', async () => {
    render(
      <MemoryRouter>
        <ModuleList />
      </MemoryRouter>
    );
    
    // Wait for the mock data to be rendered in the table
    await waitFor(() => {
      expect(screen.getByText('Bảng điều khiển')).toBeInTheDocument();
    });
  });

  it('updates results when search is used', async () => {
    render(
      <MemoryRouter>
        <ModuleList />
      </MemoryRouter>
    );
    
    const searchInput = screen.getByPlaceholderText('common.search_placeholder');
    fireEvent.change(searchInput, { target: { value: 'dashboard' } });
    
    // Since it's debounced, we wait
    await waitFor(() => {
      expect(screen.getByText('Bảng điều khiển')).toBeInTheDocument();
    });
  });

  it('triggers export when button is clicked', () => {
    // Mock document.createElement and appendChild
    const createElementSpy = vi.spyOn(document, 'createElement');
    const appendChildSpy = vi.spyOn(document.body, 'appendChild');
    const removeChildSpy = vi.spyOn(document.body, 'removeChild');

    render(
      <MemoryRouter>
        <ModuleList />
      </MemoryRouter>
    );
    
    const exportButton = screen.getByText('action.export');
    fireEvent.click(exportButton);
    
    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(appendChildSpy).toHaveBeenCalled();
    expect(removeChildSpy).toHaveBeenCalled();
    
    createElementSpy.mockRestore();
    appendChildSpy.mockRestore();
    removeChildSpy.mockRestore();
  });

  it('opens modal when add button is clicked', () => {
    render(
      <MemoryRouter>
        <ModuleList />
      </MemoryRouter>
    );
    
    const addButton = screen.getByText('common.add_new');
    fireEvent.click(addButton);
    
    expect(screen.getByText('module.create_title')).toBeInTheDocument();
  });
});
