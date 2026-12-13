import React, { useState } from 'react';
import { Search, ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import { motion } from 'motion/react';
import { fadeIn, staggerContainerFast } from '../../lib/motion';
import { EmptyStateIllustration } from './VidyaIllustrations';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T, index: number) => React.ReactNode;
  width?: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  searchPlaceholder?: string;
  onSearchChange?: (query: string) => void;
  toolbarActions?: React.ReactNode;
  filterComponent?: React.ReactNode;
  pageSize?: number;
  emptyState?: {
    title: string;
    description: string;
    icon?: React.ReactNode;
    illustration?: React.ReactNode;
    action?: React.ReactNode;
  };
  onRowClick?: (row: T) => void;
  className?: string;
  /** Minimum table width. Set for dense tables so columns never collapse on narrow screens. */
  minWidth?: number | string;
  /** Keeps column headings visible while scrolling long tables. */
  stickyHeader?: boolean;
  /** Optional node rendered in the footer bar between the count and the pager. */
  footerExtra?: React.ReactNode;
  /** Accessible description of the table for screen readers. */
  caption?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  searchPlaceholder = 'Search records...',
  onSearchChange,
  toolbarActions,
  filterComponent,
  pageSize = 10,
  emptyState,
  onRowClick,
  className = '',
  minWidth,
  stickyHeader = true,
  footerExtra,
  caption
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    setCurrentPage(1);
    onSearchChange?.(q);
  };

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const totalItems = data.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const currentRows = data.slice(startIndex, endIndex);

  const alignClass = (align?: Column<T>['align']) =>
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

  return (
    <div
      className={`vidya-data-table overflow-hidden rounded-[12px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-[var(--fb-shadow-xs)] ${className}`}
    >
      <div className="flex flex-col gap-3 border-b border-[var(--fb-border-subtle)] bg-[var(--fb-bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:max-w-xl">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--fb-text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearch}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-10 w-full rounded-lg border border-[var(--fb-border-strong)] bg-[var(--fb-bg-surface)] pl-9 pr-3 text-xs text-[var(--fb-text-primary)] transition-[border-color,box-shadow] placeholder:text-[var(--fb-text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)]"
            />
          </div>
          {filterComponent}
        </div>

        {toolbarActions && (
          <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
        )}
      </div>

      <div className="custom-scrollbar max-h-[72vh] overflow-auto">
        <table
          className="w-full border-collapse text-left text-[13.5px]"
          style={{ minWidth: minWidth as React.CSSProperties['minWidth'] }}
        >
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead
            className={`select-none text-xs font-semibold uppercase tracking-wide text-[var(--fb-text-secondary)] ${
              stickyHeader ? 'sticky top-0 z-10' : ''
            }`}
          >
            <tr className="border-b border-[var(--fb-border)] bg-[var(--fb-bg-app)]">
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width }}
                    aria-sort={
                      !col.sortable ? undefined : isSorted ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'
                    }
                    className={`whitespace-nowrap p-0 ${alignClass(col.align)}`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`flex h-full w-full items-center gap-1 px-4 py-2.5 font-semibold uppercase tracking-wide transition hover:text-[var(--fb-primary)] ${
                          col.align === 'right'
                            ? 'justify-end'
                            : col.align === 'center'
                              ? 'justify-center'
                              : 'justify-start'
                        }`}
                      >
                        {col.header}
                        <ArrowUpDown className="h-3 w-3 opacity-50" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-4 py-2.5">{col.header}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <motion.tbody
            key={`rows-${currentPage}-${sortKey ?? 'none'}-${sortOrder}-${searchQuery}`}
            className="divide-y divide-[var(--fb-border-subtle)]"
            initial="hidden"
            animate="visible"
            variants={staggerContainerFast}
          >
            {currentRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-10 text-center text-[var(--fb-text-secondary)]">
                  {emptyState ? (
                    <div className="mx-auto max-w-xs space-y-2">
                      {emptyState.illustration ? (
                        <div className="flex justify-center pb-1">{emptyState.illustration}</div>
                      ) : emptyState.icon ? (
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--fb-bg-app)]">
                          {emptyState.icon}
                        </div>
                      ) : (
                        <div className="flex justify-center pb-1">
                          <EmptyStateIllustration variant="generic" size={112} />
                        </div>
                      )}
                      <h4 className="text-sm font-semibold text-[var(--fb-text-primary)]">
                        {emptyState.title}
                      </h4>
                      <p className="text-xs">{emptyState.description}</p>
                      {emptyState.action && <div className="pt-1">{emptyState.action}</div>}
                    </div>
                  ) : (
                    <div className="mx-auto max-w-xs space-y-2 py-1">
                      <div className="flex justify-center pb-1">
                        <EmptyStateIllustration variant="generic" size={112} />
                      </div>
                      <h4 className="text-sm font-semibold text-[var(--fb-text-primary)]">No records found</h4>
                      <p className="text-xs">Nothing matches the current view yet. New entries will appear here.</p>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              currentRows.map((row, idx) => (
                <motion.tr
                  key={keyExtractor(row)}
                  variants={fadeIn}
                  onClick={() => onRowClick?.(row)}
                  className={`min-h-[var(--ui-row-height)] text-[var(--fb-text-primary)] transition-colors duration-100 hover:bg-[var(--fb-bg-app)] ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                >
                  {columns.map((col) => {
                    const val = (row as Record<string, unknown>)[col.key];
                    return (
                      <td key={col.key} className={`px-3.5 py-2.5 align-middle ${alignClass(col.align)}`}>
                        {col.render ? col.render(row, idx) : val !== undefined ? String(val) : '—'}
                      </td>
                    );
                  })}
                </motion.tr>
              ))
            )}
          </motion.tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--fb-border-subtle)] bg-[var(--fb-bg-app)] px-4 py-2.5 text-xs text-[var(--fb-text-secondary)] tabular-nums">
        <div>
          {totalItems > 0 ? (
            <span>
              Showing <strong className="font-semibold text-[var(--fb-text-primary)]">{startIndex + 1}</strong>–
              <strong className="font-semibold text-[var(--fb-text-primary)]">{endIndex}</strong> of{' '}
              <strong className="font-semibold text-[var(--fb-text-primary)]">{totalItems}</strong>
            </span>
          ) : (
            <span>0 records</span>
          )}
        </div>

        {footerExtra}

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--fb-border)] transition hover:bg-[var(--fb-bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Previous Page"
            aria-label="Previous Page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1 font-medium">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage >= totalPages}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--fb-border)] transition hover:bg-[var(--fb-bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Next Page"
            aria-label="Next Page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
