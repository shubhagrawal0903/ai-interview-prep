'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { TopicStats } from '@/lib/analytics';

const COLLAPSED_COUNT = 6;

interface TopicMetersProps {
  topics: TopicStats[];
  getLink: (topic: string, isFromNotes: boolean) => string;
}

/** A list with one meter per topic. Every value is visible, so it needs no table or tooltip. */
export function TopicMeters({ topics, getLink }: TopicMetersProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const visible = isExpanded ? topics : topics.slice(0, COLLAPSED_COUNT);

  return (
    <div>
      <ul className="space-y-1">
        {visible.map(({ topic, correct, total, isFromNotes }) => {
          const share = Math.round((correct / total) * 100);
          return (
            <li key={topic}>
              <Link
                href={getLink(topic, isFromNotes)}
                className="group -mx-2 grid grid-cols-[1fr_3rem] items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-2 transition-colors hover:bg-page/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3rem]"
              >
                <span className="min-w-0">
                  <span className="block truncate">{topic}</span>
                  <span className="block text-sm text-muted">
                    {correct} of {total} correct
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="order-last col-span-2 h-1.5 overflow-hidden rounded-full bg-level-1/50 sm:order-none sm:col-span-1"
                >
                  <span className="block h-full rounded-full bg-practice" style={{ width: `${share}%` }} />
                </span>
                <span className="text-right tabular-nums">{share}%</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {topics.length > COLLAPSED_COUNT && (
        <button type="button" onClick={() => setIsExpanded(!isExpanded)} className="btn-quiet mt-2 -ml-3">
          {isExpanded ? 'Show fewer' : `Show all ${topics.length} topics`}
        </button>
      )}
    </div>
  );
}
