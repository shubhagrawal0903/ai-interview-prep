interface TooltipProps {
  /** Position of the mark inside the chart. */
  x: number;
  y: number;
  /** Width of the chart, to keep the tooltip inside it. */
  chartWidth: number;
  title: string;
  rows: { label: string; value: string; color?: string }[];
}

const WIDTH = 184;

export function Tooltip({ x, y, chartWidth, title, rows }: TooltipProps) {
  const left = Math.min(Math.max(x - WIDTH / 2, 0), Math.max(chartWidth - WIDTH, 0));

  return (
    <div
      role="status"
      style={{ left, top: y, width: WIDTH }}
      className="pointer-events-none absolute z-10 -translate-y-[calc(100%+10px)] rounded-lg border border-line bg-page px-3 py-2 text-sm shadow-xl"
    >
      <p className="text-muted">{title}</p>
      {rows.map(({ label, value, color }) => (
        <p key={label} className="mt-1 flex items-center gap-2">
          {color && <span aria-hidden="true" className="h-0.5 w-3 shrink-0" style={{ background: color }} />}
          <span className="font-medium">{value}</span>
          <span className="text-muted">{label}</span>
        </p>
      ))}
    </div>
  );
}
