'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { SessionItem } from '@/lib/sessionTypes';

export interface ScoredSession {
  id: string;
  topic: string;
  score: number;
  date: string;
  data: SessionItem[];
}

const COLLAPSED_COUNT = 8;

export function SessionTable({ scoredSessions }: { scoredSessions: ScoredSession[] }) {
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const [isShowingAll, setIsShowingAll] = useState(false);
  const visibleSessions = isShowingAll ? scoredSessions : scoredSessions.slice(0, COLLAPSED_COUNT);

  if (scoredSessions.length === 0) {
    return (
      <div className="border-t border-line pt-5">
        <p className="text-muted">No sessions yet. Get feedback on one answer and it shows up here.</p>
        <Link href="/practice" className="btn-primary mt-6">
          Start practicing
        </Link>
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {visibleSessions.map((session) => {
          const isExpanded = expandedSession === session.id;
          const answered = session.data.filter((item) => item.ai_feedback).length;
          const detailsId = `session-${session.id}`;

          return (
            <li key={session.id}>
              <h3>
                <button
                  type="button"
                  onClick={() => setExpandedSession(isExpanded ? null : session.id)}
                  aria-expanded={isExpanded}
                  aria-controls={detailsId}
                  className="group grid w-full cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-4 py-4 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{session.topic}</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {new Date(session.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                      {', '}
                      {answered} of {session.data.length} answered
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{session.score}%</span>
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={`h-4 w-4 stroke-muted transition group-hover:stroke-ink ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    strokeWidth="2"
                  >
                    <path d="M5 9l7 7 7-7" />
                  </svg>
                </button>
              </h3>

              {isExpanded && (
                <ol id={detailsId} className="appear space-y-7 pt-2 pb-9">
                  {session.data.map((item, index) => (
                    <li key={index} className="grid grid-cols-[1.75rem_1fr]">
                      <span className="text-muted tabular-nums">{index + 1}</span>
                      <div className="max-w-prose min-w-0">
                        <p className={`break-words ${item.ai_feedback ? 'font-medium' : 'text-muted'}`}>{item.question}</p>
                        {item.ai_feedback && (
                          <>
                            <p className="mt-2 break-words whitespace-pre-wrap text-muted">
                              <span className="sr-only">You wrote: </span>
                              {item.user_answer}
                            </p>
                            <p className="mt-2 break-words whitespace-pre-wrap">
                              <span className={item.ai_feedback.is_correct_enough ? 'text-good' : 'text-weak'}>
                                {item.ai_feedback.is_correct_enough ? 'Good answer. ' : 'Not there yet. '}
                              </span>
                              {item.ai_feedback.feedback}
                            </p>
                            {item.ai_feedback.pages && item.ai_feedback.pages.length > 0 && (
                              <p className="mt-2 text-sm text-muted">Notes: page {item.ai_feedback.pages.join(', ')}</p>
                            )}
                          </>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ul>
    {scoredSessions.length > COLLAPSED_COUNT && (
      <button type="button" onClick={() => setIsShowingAll(!isShowingAll)} className="btn-quiet mt-2 -ml-3">
        {isShowingAll ? 'Show fewer' : `Show all ${scoredSessions.length} sessions`}
      </button>
    )}
    </>
  );
}
