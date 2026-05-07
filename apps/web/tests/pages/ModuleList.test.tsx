import React from 'react';
import { render, screen, waitFor, fireEvent } from '../utils';
import ModuleList from '../../src/pages/ModuleList';
import { describe, it, expect, vi } from 'vitest';

describe('ModuleList Page', () => {
  it('renders page title and description', () => {
    render(<ModuleList />);
    expect(screen.getByText('Cấu hình hệ thống')).toBeInTheDocument();
  });

  it('renders data from MSW mock', async () => {
    render(<ModuleList />);
    
    // Wait for the mock data to be rendered in the table
    await waitFor(() => {
      expect(screen.getByText('Bảng điều khiển')).toBeInTheDocument();
    });
  });

  it('updates results when search is used', async () => {
    render(<ModuleList />);
    
    const searchInput = screen.getByPlaceholderText(/Tìm kiếm/i);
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

    render(<ModuleList />);
    
    const exportButton = screen.getByText('Xuất dữ liệu');
    fireEvent.click(exportButton);
    
    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(appendChildSpy).toHaveBeenCalled();
    expect(removeChildSpy).toHaveBeenCalled();
    
    createElementSpy.mockRestore();
    appendChildSpy.mockRestore();
    removeChildSpy.mockRestore();
  });
});
