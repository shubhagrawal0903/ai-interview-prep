'use client';

import type { PointerEvent } from 'react';
import type { DayActivity } from '@/lib/analytics';
import { Tooltip } from './Tooltip';
import { useCursor, useWidth } from './useChart';

const GAP = 3;
const MAX_CELL = 24;
const LEFT = 32;
const TOP = 20;
const WEEKDAYS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

/** Upper limits of the lower levels. Anything above the last one is the top level. */
const LEVEL_LIMITS = [0, 2, 5, 10];
const LEVEL_COLORS = ['var(--color-line)', 'var(--color-level-1)', 'var(--color-level-2)', 'var(--color-level-3)', 'var(--color-level-4)'];

const levelOf = (count: number) => {
  const level = LEVEL_LIMITS.findIndex((limit) => count <= limit);
  return level === -1 ? LEVEL_LIMITS.length : level;
};

/** One square per day and one column per week. `days` must start on a Monday. */
export function ActivityCalendar({ days }: { days: DayActivity[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const { active, setActive, cursorProps } = useCursor(days.length, {
    ArrowLeft: -7,
    ArrowRight: 7,
    ArrowUp: -1,
    ArrowDown: 1,
  });

  const weeks = Math.ceil(days.length / 7);
  const cell = Math.max(Math.min(Math.floor((width - LEFT) / weeks) - GAP, MAX_CELL), 4);
  const pitch = cell + GAP;
  const height = TOP + 7 * pitch;
  const x = (i: number) => LEFT + Math.floor(i / 7) * pitch;
  const y = (i: number) => TOP + (i % 7) * pitch;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const week = Math.floor((event.clientX - box.left - LEFT) / pitch);
    const weekday = Math.floor((event.clientY - box.top - TOP) / pitch);
    const index = week * 7 + weekday;
    const isInside = week >= 0 && weekday >= 0 && weekday < 7 && index < days.length;
    setActive(isInside ? index : null);
  };

  return (
    <div>
      <div
        ref={ref}
        {...cursorProps}
        onPointerDown={point}
        onPointerMove={point}
        role="group"
        aria-label="Answers per day. Use the arrow keys to read the values."
        className="relative rounded-sm"
        style={{ height }}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true" className="block">
            {WEEKDAYS.map(
              (name, i) =>
                name && (
                  <text key={name} x={0} y={TOP + i * pitch + cell / 2 + 4} className="fill-muted text-[11px]">
                    {name}
                  </text>
                )
            )}
            {days.map(({ date }, i) => {
              // A month is named above its first full week, if the name fits
              const isFirstWeek = i % 7 === 0 && date.getDate() <= 7;
              return isFirstWeek && x(i) + 28 <= width ? (
                <text key={i} x={x(i)} y={12} className="fill-muted text-[11px]">
                  {date.toLocaleDateString(undefined, { month: 'short' })}
                </text>
              ) : null;
            })}
            {days.map(({ count }, i) => (
              <rect
                key={i}
                x={x(i)}
                y={y(i)}
                width={cell}
                height={cell}
                rx={Math.min(3, cell / 4)}
                fill={LEVEL_COLORS[levelOf(count)]}
                strokeWidth="1.5"
                className={i === active ? 'stroke-ink' : ''}
              />
            ))}
          </svg>
        )}
        {active !== null && (
          <Tooltip
            x={x(active) + cell / 2}
            y={y(active)}
            chartWidth={width}
            title={days[active].date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            rows={[{ value: String(days[active].count), label: days[active].count === 1 ? 'answer' : 'answers' }]}
          />
        )}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
        Less
        {LEVEL_COLORS.map((color) => (
          <span key={color} aria-hidden="true" className="h-2.5 w-2.5 rounded-xs" style={{ background: color }} />
        ))}
        More
      </p>
    </div>
  );
}
