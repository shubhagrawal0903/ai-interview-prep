'use client';

import { useState, type ReactNode } from 'react';

export interface ChartTable {
  head: string[];
  rows: (string | number)[][];
}

interface ChartCardProps {
  title: string;
  description?: string;
  /** The same data as a table, for screen readers and for exact values. */
  table?: ChartTable;
  className?: string;
  children: ReactNode;
}

export function ChartCard({ title, description, table, className = '', children }: ChartCardProps) {
  const [isTable, setIsTable] = useState(false);

  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-line bg-card p-5 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-medium">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {table && (
          <button
            type="button"
            onClick={() => setIsTable(!isTable)}
            aria-label={`Show ${title} as a ${isTable ? 'chart' : 'table'}`}
            className="-mt-1.5 -mr-2 min-h-9 shrink-0 cursor-pointer rounded-lg px-2 text-sm text-muted transition-colors hover:text-ink"
          >
            {isTable ? 'Chart' : 'Table'}
          </button>
        )}
      </div>

      {isTable && table ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-left text-muted">
              <tr>
                {table.head.map((cell, i) => (
                  <th key={cell} scope="col" className={`py-2 font-normal ${i > 0 ? 'pl-4 text-right' : ''}`}>
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line tabular-nums">
              {table.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (
                    <td key={i} className={`py-2 ${i > 0 ? 'pl-4 text-right' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </section>
  );
}
