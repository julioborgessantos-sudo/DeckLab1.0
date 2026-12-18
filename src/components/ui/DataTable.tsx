import type { ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  mobileCardRender?: (row: T) => ReactNode;
  emptyState: ReactNode;
  caption?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  onRowClick,
  mobileCardRender,
  emptyState,
  caption,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div>
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {data.map((row) => {
            const key = getRowKey(row);
            if (onRowClick) {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onRowClick(row)}
                  className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400"
                >
                  {mobileCardRender(row)}
                </button>
              );
            }
            return (
              <div key={key} className="p-4">
                {mobileCardRender(row)}
              </div>
            );
          })}
        </div>
      )}

      <div
        className={`${
          mobileCardRender ? 'hidden md:block' : 'block'
        } overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900`}
      >
        <table className="w-full border-collapse text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                    column.align === 'right' ? 'text-right' : 'text-left'
                  } ${column.className ?? ''}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {data.map((row) => {
              const key = getRowKey(row);
              return (
                <tr
                  key={key}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={
                    onRowClick
                      ? 'hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors'
                  }
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-4 py-3.5 text-slate-800 dark:text-slate-200 ${
                        column.align === 'right'
                          ? 'text-right tabular-nums'
                          : 'text-left'
                      } ${column.className ?? ''}`}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
