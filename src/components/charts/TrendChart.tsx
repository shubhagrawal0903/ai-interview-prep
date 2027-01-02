'use client';

import type { PointerEvent } from 'react';
import { Tooltip } from './Tooltip';
import { useCursor, useWidth } from './useChart';

export interface TrendSeries {
  label: string;
  color: string;
  /** One value from 0 to 100 per position, or null where there is no data. */
  values: (number | null)[];
  /** Extra words for the tooltip, such as "3 of 4". */
  details: string[];
}

interface TrendChartProps {
  label: string;
  /** Names of the positions: short ones for the axis, long ones for the tooltip. */
  ticks: string[];
  titles: string[];
  series: TrendSeries[];
}

const HEIGHT = 240;
const MARGIN = { top: 12, right: 14, bottom: 26, left: 40 };
const GRID = [0, 25, 50, 75, 100];
const TICK_SPACING = 64;

/** Percentages over time. The cursor snaps to the nearest position that has data. */
export function TrendChart({ label, ticks, titles, series }: TrendChartProps) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const positions = ticks.map((_, i) => i).filter((i) => series.some(({ values }) => values[i] !== null));
  const { active, setActive, cursorProps } = useCursor(positions.length);

  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (i: number) => MARGIN.left + (ticks.length > 1 ? (i / (ticks.length - 1)) * plotWidth : plotWidth / 2);
  const y = (value: number) => MARGIN.top + (1 - value / 100) * plotHeight;
  const tickEvery = Math.max(Math.ceil(ticks.length / Math.max(plotWidth / TICK_SPACING, 1)), 1);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distances = positions.map((i) => Math.abs(x(i) - pointerX));
    setActive(distances.indexOf(Math.min(...distances)));
  };

  const position = active === null ? null : positions[active];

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
          {GRID.map((value) => (
            <g key={value}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(value)} y2={y(value)} className="stroke-line" />
              {value % 50 === 0 && (
                <text x={MARGIN.left - 8} y={y(value) + 4} textAnchor="end" className="fill-muted text-xs tabular-nums">
                  {value}%
                </text>
              )}
            </g>
          ))}
          {ticks.map(
            (tick, i) =>
              // Counted from the end, so the latest date always has a label
              (ticks.length - 1 - i) % tickEvery === 0 && (
                <text
                  key={i}
                  x={x(i)}
                  y={HEIGHT - 6}
                  textAnchor={i === ticks.length - 1 && ticks.length > 1 ? 'end' : 'middle'}
                  className="fill-muted text-xs"
                >
                  {tick}
                </text>
              )
          )}
          {position !== null && (
            <line x1={x(position)} x2={x(position)} y1={MARGIN.top} y2={y(0)} className="stroke-muted/60" />
          )}
          {series.map(({ label: name, color, values }) => {
            const points = values.flatMap((value, i) => (value === null ? [] : [{ i, value }]));
            return (
              <g key={name}>
                <polyline
                  points={points.map(({ i, value }) => `${x(i)},${y(value)}`).join(' ')}
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {points.map(({ i, value }) => (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(value)}
                    r={i === position ? 6 : 4}
                    fill={color}
                    strokeWidth="2"
                    className="stroke-card"
                  />
                ))}
              </g>
            );
          })}
        </svg>
      )}
      {position !== null && (
        <Tooltip
          x={x(position)}
          y={Math.min(...series.flatMap(({ values }) => (values[position] === null ? [] : [y(values[position])])))}
          chartWidth={width}
          title={titles[position]}
          rows={series.flatMap(({ label: name, color, values, details }) =>
            values[position] === null
              ? []
              : [{ label: `${name}, ${details[position]}`, value: `${values[position]}%`, color }]
          )}
        />
      )}
    </div>
  );
}
