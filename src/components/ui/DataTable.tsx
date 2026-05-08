'use client';
// src/components/ui/DataTable.tsx
// Bảng dữ liệu hoàn chỉnh: search realtime, filter, pagination, loading state

import React, { useState, useMemo } from 'react';
import { Search, Plus, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';

type Column = {
  key: string;
  label: string;
  render?: (value: any, row: any) => React.ReactNode;
};

interface DataTableProps {
  title: string;
  columns: Column[];
  data: any[];
  loading?: boolean;
  searchKeys?: string[];          // Các field dùng để tìm kiếm
  filterKey?: string;             // Field dùng để filter (ví dụ: "status")
  filterOptions?: string[];       // Các option của filter dropdown
  dateRangeKey?: string;          // Field dùng để filter theo khoảng thời gian (VD: "ngay_den")
  selectable?: boolean;           // Hiển thị cột checkbox
  initialSearch?: string;         // Giá trị tìm kiếm ban đầu từ URL
  pageSize?: number;
  onAdd?: () => void;
  addLabel?: string;
  actions?: (row: any) => React.ReactNode;
  toolbarChildren?: React.ReactNode;
}

export const DataTable: React.FC<DataTableProps> = ({
  title,
  columns,
  data,
  loading = false,
  searchKeys = [],
  filterKey,
  filterOptions = [],
  dateRangeKey,
  selectable = false,
  initialSearch = '',
  pageSize = 10,
  onAdd,
  addLabel = 'Thêm mới',
  actions,
  toolbarChildren,
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [filterValue, setFilterValue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Sync initialSearch if it changes
  React.useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  // Lọc dữ liệu realtime theo search và filter
  const filtered = useMemo(() => {
    let result = data;

    // Filter theo dropdown
    if (filterValue && filterKey) {
      result = result.filter(row => row[filterKey] === filterValue);
    }

    // Filter theo khoảng thời gian
    if (dateRangeKey) {
      if (startDate) {
        result = result.filter(row => row[dateRangeKey] >= startDate);
      }
      if (endDate) {
        result = result.filter(row => row[dateRangeKey] <= endDate);
      }
    }

    // Search realtime theo nhiều field
    if (search.trim() && searchKeys.length > 0) {
      const q = search.toLowerCase();
      result = result.filter(row =>
        searchKeys.some(key => String(row[key] ?? '').toLowerCase().includes(q))
      );
    }

    return result;
  }, [data, search, filterValue, filterKey, searchKeys, startDate, endDate, dateRangeKey]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Reset về trang 1 khi search/filter thay đổi
  React.useEffect(() => { setPage(1); }, [search, filterValue, startDate, endDate]);

  const toggleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(paginated.map(r => r.id));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(item => item !== id));
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-1 gap-3 items-center flex-wrap">
          {/* Search */}
          {searchKeys && searchKeys.length > 0 && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Tìm kiếm..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500/40 transition-all"
              />
            </div>
          )}

          {/* Filter Dropdown */}
          {filterKey && filterOptions.length > 0 && (
            <select
              value={filterValue}
              onChange={e => setFilterValue(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-600"
            >
              <option value="">Tất cả trạng thái</option>
              {filterOptions.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          )}

          {/* Date Range Picker */}
          {dateRangeKey && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-600"
                title="Từ ngày"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-600"
                title="Đến ngày"
              />
            </div>
          )}

          {/* Custom Toolbar Elements */}
          {toolbarChildren}

          {/* Nút Xóa bộ lọc */}
          {(search || filterValue || startDate || endDate) && (
            <button
              onClick={() => {
                setSearch('');
                setFilterValue('');
                setStartDate('');
                setEndDate('');
              }}
              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1 text-sm font-medium ml-2"
              title="Xóa lọc"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Xóa lọc</span>
            </button>
          )}
        </div>

        {/* Add Button */}
        {onAdd && (
          <button
            onClick={onAdd}
            className="flex items-center gap-2 px-4 py-2 bg-[#4EB5C3] text-white rounded-lg text-sm font-semibold hover:bg-[#3da4b2] transition-colors shadow-sm flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            {addLabel}
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto w-full">
        <table className="min-w-full whitespace-nowrap table-dense">
          <thead>
            <tr>
              {selectable && (
                <th className="w-12 text-center">
                  <input
                    type="checkbox"
                    className="rounded text-[#4EB5C3] focus:ring-[#4EB5C3]"
                    onChange={toggleSelectAll}
                    checked={paginated.length > 0 && selectedIds.length === paginated.length}
                  />
                </th>
              )}
              {columns.map(col => (
                <th key={col.key}>{col.label}</th>
              ))}
              {actions && <th className="text-right">Hành động</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length + (actions ? 1 : 0) + (selectable ? 1 : 0)} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    <span className="text-sm">Đang tải dữ liệu...</span>
                  </div>
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (actions ? 1 : 0) + (selectable ? 1 : 0)} className="py-16 text-center text-slate-400 text-sm">
                  Không tìm thấy dữ liệu nào.
                </td>
              </tr>
            ) : (
              paginated.map((row, i) => (
                <tr key={row.id || i} className="group hover:bg-slate-50 transition-colors">
                  {selectable && (
                    <td className="w-12 text-center">
                      <input
                        type="checkbox"
                        className="rounded text-[#4EB5C3] focus:ring-[#4EB5C3]"
                        checked={selectedIds.includes(row.id)}
                        onChange={(e) => toggleSelectRow(row.id, e.target.checked)}
                      />
                    </td>
                  )}
                  {columns.map(col => (
                    <td key={col.key}>
                      {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                    </td>
                  ))}
                  {actions && (
                    <td className="text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {actions(row)}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>
          Hiển thị {paginated.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filtered.length)} / {filtered.length} bản ghi
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
            const pageNum = totalPages <= 5 ? i + 1 : Math.max(1, currentPage - 2) + i;
            if (pageNum > totalPages) return null;
            return (
              <button
                key={pageNum}
                onClick={() => setPage(pageNum)}
                className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                  pageNum === currentPage
                    ? 'bg-[#4EB5C3] text-white'
                    : 'border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {pageNum}
              </button>
            );
          })}
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
