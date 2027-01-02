import { Legend } from './Legend';

interface Part {
  label: string;
  value: number;
  color: string;
  /** Text on top of the color. */
  textClassName: string;
}

/** One whole split into parts, with the share printed on each part that has room for it. */
export function SplitBar({ label, parts }: { label: string; parts: Part[] }) {
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const visible = parts.filter(({ value }) => value > 0);

  return (
    <div>
      <div
        role="img"
        aria-label={`${label}: ${parts.map((part) => `${part.label} ${part.value}`).join(', ')}`}
        className="flex h-7 gap-0.5"
      >
        {visible.map(({ label: name, value, color, textClassName }) => {
          const share = Math.round((value / total) * 100);
          return (
            <div
              key={name}
              title={`${name}: ${value} of ${total}`}
              style={{ flexGrow: value, background: color }}
              className={`flex min-w-1 basis-0 items-center rounded-sm text-sm font-medium ${textClassName}`}
            >
              {share >= 18 && <span className="pl-2">{share}%</span>}
            </div>
          );
        })}
      </div>
      <Legend items={parts} />
    </div>
  );
}
