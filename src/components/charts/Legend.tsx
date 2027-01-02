interface LegendProps {
  items: { label: string; color: string }[];
  /** Looks like the mark it explains. */
  mark?: 'line' | 'block';
}

export function Legend({ items, mark = 'block' }: LegendProps) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
      {items.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={mark === 'line' ? 'h-0.5 w-4' : 'h-2.5 w-2.5 rounded-xs'}
            style={{ background: color }}
          />
          {label}
        </li>
      ))}
    </ul>
  );
}
