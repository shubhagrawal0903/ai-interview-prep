'use client';

import type { PointerEvent, ReactNode } from 'react';

const SAMPLE_SCORES = [
  { topic: 'React', score: 75 },
  { topic: 'SQL', score: 90 },
  { topic: 'System design', score: 60 },
];

const FEATURES: { title: string; text: string; preview: ReactNode }[] = [
  {
    title: 'Smart questions',
    text: 'Written for the topic you pick.',
    preview: <p className="text-lg leading-snug">How does useEffect decide when to run again?</p>,
  },
  {
    title: 'Instant feedback',
    text: 'See what you covered and what you missed.',
    preview: (
      <p className="leading-snug">
        <span className="text-good">Good answer.</span> You named the dependency array. Mention the cleanup function too.
      </p>
    ),
  },
  {
    title: 'Track progress',
    text: 'Every session and score in one place.',
    preview: (
      <ul className="space-y-2.5 text-sm">
        {SAMPLE_SCORES.map(({ topic, score }) => (
          <li key={topic} className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
            {topic}
            <span className="h-1 rounded-full bg-white/15">
              <span className="block h-full rounded-full bg-ink" style={{ width: `${score}%` }} />
            </span>
          </li>
        ))}
      </ul>
    ),
  },
];

/** Tilts the card towards the mouse. The list item stays flat, so it is safe to measure. */
function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const item = event.currentTarget;
  const box = item.getBoundingClientRect();
  item.style.setProperty('--tilt-x', String(((event.clientX - box.left) / box.width) * 2 - 1));
  item.style.setProperty('--tilt-y', String(((event.clientY - box.top) / box.height) * 2 - 1));
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty('--tilt-x', '0');
  event.currentTarget.style.setProperty('--tilt-y', '0');
}

export function FeatureCards() {
  return (
    <ul className="grid gap-3 text-left sm:grid-cols-3 sm:gap-5">
      {FEATURES.map(({ title, text, preview }) => (
        <li key={title} onPointerMove={tilt} onPointerLeave={resetTilt} className="tilt">
          <div className="tilt-card flex h-full flex-col justify-between gap-6 rounded-2xl border border-white/12 bg-page/55 p-5 backdrop-blur-md sm:p-6">
            {/* Sample content, so it is hidden from screen readers */}
            <div aria-hidden="true" className="hidden min-h-24 sm:block">
              {preview}
            </div>
            <div>
              <h2 className="font-medium">{title}</h2>
              <p className="mt-1 text-sm text-ink/70">{text}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
