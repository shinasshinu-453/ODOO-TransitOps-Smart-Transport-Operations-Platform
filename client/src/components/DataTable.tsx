import { useState } from 'react';
import { ChevronUp, ChevronDown, Search } from 'lucide-react';
import { cn } from '../lib/utils';

export interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyField: keyof T;
  searchPlaceholder?: string;
  onSearch?: (q: string) => void;
  loading?: boolean;
  emptyMessage?: string;
  actions?: (row: T) => React.ReactNode;
}

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  keyField,
  searchPlaceholder = 'Search...',
  onSearch,
  loading,
  emptyMessage = 'No records found',
  actions,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [localSearch, setLocalSearch] = useState('');

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const handleSearch = (val: string) => {
    setLocalSearch(val);
    onSearch?.(val);
  };

  let displayed = [...data];
  if (sortKey) {
    displayed.sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (av == null) return 1;
      if (bv == null) return -1;
      const res = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === 'asc' ? res : -res;
    });
  }

  // Local search fallback if no onSearch provided
  if (!onSearch && localSearch) {
    const q = localSearch.toLowerCase();
    displayed = displayed.filter(row =>
      Object.values(row).some(v => String(v ?? '').toLowerCase().includes(q))
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          className="input pl-10"
          placeholder={searchPlaceholder}
          value={localSearch}
          onChange={e => handleSearch(e.target.value)}
        />
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              {columns.map(col => (
                <th
                  key={col.key as string}
                  className={cn(col.sortable ? 'cursor-pointer select-none hover:text-slate-200' : '', col.className)}
                  onClick={() => col.sortable && handleSort(col.key as string)}
                >
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && sortKey === col.key && (
                      sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                    )}
                  </div>
                </th>
              ))}
              {actions && <th className="w-32">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length + (actions ? 1 : 0)} className="text-center py-12 text-slate-500">
                <div className="flex items-center justify-center gap-2">
                  <div className="spinner" />
                  Loading...
                </div>
              </td></tr>
            ) : displayed.length === 0 ? (
              <tr><td colSpan={columns.length + (actions ? 1 : 0)} className="text-center py-12 text-slate-500">
                {emptyMessage}
              </td></tr>
            ) : (
              displayed.map(row => (
                <tr key={String(row[keyField])}>
                  {columns.map(col => (
                    <td key={col.key as string} className={col.className}>
                      {col.render ? col.render(row) : String(row[col.key as string] ?? '—')}
                    </td>
                  ))}
                  {actions && <td><div className="flex items-center gap-1">{actions(row)}</div></td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">{displayed.length} record{displayed.length !== 1 ? 's' : ''}</p>
    </div>
  );
}
