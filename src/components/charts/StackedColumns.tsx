'use client';

import type { PointerEvent } from 'react';
import { Tooltip } from './Tooltip';
import { useCursor, useWidth } from './useChart';

interface Column {
  tick: string;
  title: string;
  part: number;
  total: number;
}

interface StackedColumnsProps {
  label: string;
  partLabel: string;
  restLabel: string;
  columns: Column[];
}

const HEIGHT = 300;
const MARGIN = { top: 12, right: 4, bottom: 26, left: 32 };
const MAX_THICKNESS = 24;
const GAP = 2;
const TICK_SPACING = 64;

/** A round step that gives two to four grid lines of whole numbers. */
function getStep(max: number) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
  return steps.find((step) => max / step <= 4) ?? Math.ceil(max / 4);
}

/** A column that is round at the top and square where it stands on something. */
function columnPath(x: number, y: number, width: number, height: number) {
  const r = Math.min(4, height, width / 2);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

export function StackedColumns({ label, partLabel, restLabel, columns }: StackedColumnsProps) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const { active, setActive, cursorProps } = useCursor(columns.length);

  const step = getStep(Math.max(...columns.map(({ total }) => total), 1));
  const max = Math.max(Math.ceil(Math.max(...columns.map(({ total }) => total), 1) / step), 2) * step;
  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = plotWidth / columns.length;
  const thickness = Math.max(Math.min(band - GAP, MAX_THICKNESS), 1);
  const center = (i: number) => MARGIN.left + band * (i + 0.5);
  const y = (value: number) => MARGIN.top + (1 - value / max) * plotHeight;
  const tickEvery = Math.max(Math.ceil(TICK_SPACING / Math.max(band, 1)), 1);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left - MARGIN.left;
    setActive(Math.min(Math.max(Math.floor(pointerX / band), 0), columns.length - 1));
  };

  return (
    <div
      ref={ref}
      {...cursorProps}
      onPointerDown={point}
      onPointerMove={point}
      role="group"
      aria-label={`${label}. Use the arrow keys to read the values.`}
      className="relative rounded-sm"
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true" className="block">
          {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((value) => (
            <g key={value}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(value)} y2={y(value)} className="stroke-line" />
              <text x={MARGIN.left - 8} y={y(value) + 4} textAnchor="end" className="fill-muted text-xs tabular-nums">
                {value}
              </text>
            </g>
          ))}
          {columns.map(({ tick, part, total }, i) => {
            const left = center(i) - thickness / 2;
            const rest = total - part;
            // The gap is taken from the upper part, so the total height stays true
            const restHeight = y(part) - y(total) - (part > 0 ? GAP : 0);
            return (
              <g key={i} className={`transition-opacity ${active !== null && active !== i ? 'opacity-45' : ''}`}>
                {part > 0 &&
                  (rest > 0 ? (
                    <rect x={left} y={y(part)} width={thickness} height={y(0) - y(part)} className="fill-practice" />
                  ) : (
                    <path d={columnPath(left, y(part), thickness, y(0) - y(part))} className="fill-practice" />
                  ))}
                {rest > 0 && <path d={columnPath(left, y(total), thickness, restHeight)} className="fill-rest" />}
                {(columns.length - 1 - i) % tickEvery === 0 && (
                  <text
                    // The last label would stick out of the chart if it were centered
                    x={i === columns.length - 1 ? width : center(i)}
                    y={HEIGHT - 6}
                    textAnchor={i === columns.length - 1 ? 'end' : 'middle'}
                    className="fill-muted text-xs"
                  >
                    {tick}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {active !== null && (
        <Tooltip
          x={center(active)}
          y={y(columns[active].total)}
          chartWidth={width}
          title={columns[active].title}
          rows={[
            { label: partLabel, value: String(columns[active].part), color: 'var(--color-practice)' },
            {
              label: restLabel,
              value: String(columns[active].total - columns[active].part),
              color: 'var(--color-rest)',
            },
          ]}
        />
      )}
    </div>
  );
}
