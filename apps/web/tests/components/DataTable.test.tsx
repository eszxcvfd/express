import React from 'react';
import { render, screen } from '../utils';
import { DataTable } from '../../src/components/data/DataTable';
import { ColumnDef } from '@tanstack/react-table';
import { describe, it, expect } from 'vitest';

interface TestData {
  id: string;
  name: string;
}

const columns: ColumnDef<TestData>[] = [
  {
    accessorKey: 'id',
    header: 'ID',
  },
  {
    accessorKey: 'name',
    header: 'Name',
  },
];

const data: TestData[] = [
  { id: '1', name: 'Item 1' },
  { id: '2', name: 'Item 2' },
];

describe('DataTable', () => {
  it('renders table headers correctly', () => {
    render(<DataTable columns={columns} data={data} />);
    expect(screen.getByText('ID')).toBeInTheDocument();
    expect(screen.getByText('Name')).toBeInTheDocument();
  });

  it('renders data rows correctly', () => {
    render(<DataTable columns={columns} data={data} />);
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });

  it('shows skeleton loading state', () => {
    render(<DataTable columns={columns} data={[]} isLoading={true} />);
    // We have 5 skeleton rows by default
    const skeletons = document.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBe(5);
  });

  it('shows empty state when no data', () => {
    render(<DataTable columns={columns} data={[]} />);
    expect(screen.getByText('Không có dữ liệu')).toBeInTheDocument();
  });
});
