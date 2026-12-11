import { useState, useMemo } from 'react';

export type SortDirection = 'asc' | 'desc' | null;

export function useTableSort<T>(data: T[], defaultSortField?: keyof T, defaultSortDirection: SortDirection = 'asc') {
  const [sortField, setSortField] = useState<keyof T | undefined>(defaultSortField);
  const [sortDirection, setSortDirection] = useState<SortDirection>(defaultSortDirection);

  const handleSort = (field: keyof T) => {
    if (sortField === field) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else if (sortDirection === 'desc') {
        setSortDirection(null);
        setSortField(undefined);
      } else setSortDirection('asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!data || !Array.isArray(data)) return [];
    if (!sortField || !sortDirection) return data;

    return [...data].sort((a, b) => {
      let aValue: any = a;
      let bValue: any = b;
      
      if (typeof sortField === 'string') {
        const fields = sortField.split('.');
        for (const f of fields) {
          aValue = aValue ? aValue[f as keyof typeof aValue] : null;
          bValue = bValue ? bValue[f as keyof typeof bValue] : null;
        }
      } else {
        aValue = a[sortField];
        bValue = b[sortField];
      }

      if (aValue === bValue) return 0;
      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc' 
          ? aValue.localeCompare(bValue) 
          : bValue.localeCompare(aValue);
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      
      return 0;
    });
  }, [data, sortField, sortDirection]);

  return {
    sortedData,
    items: sortedData,
    sortField,
    sortDirection,
    sortConfig: { key: sortField, direction: sortDirection },
    handleSort,
    requestSort: handleSort
  };
}
