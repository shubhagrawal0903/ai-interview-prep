'use client';

import type { CSSProperties } from 'react';
import type { Feedback } from '@/lib/feedback';
import { QuestionCard } from './QuestionCard';
import type { QAPair } from './types';

interface QuestionDeckProps {
  sessionId: string;
  /** Set when the questions come from the user's notes. */
  documentId?: string;
  qaPairs: QAPair[];
  activeIndex: number;
  isLoadingMore: boolean;
  onSelect: (index: number) => void;
  onLoadMore: () => void;
  onFeedbackReceived: (index: number, userAnswer: string, feedback: Feedback) => void;
}

const CARDS_IN_VIEW = 2;

/** Waiting cards sit behind the current one; finished ones move towards the viewer. */
function cardStyle(offset: number): CSSProperties {
  if (offset < 0) {
    return { transform: 'translate3d(0, 2rem, 160px) rotateX(-6deg)', opacity: 0, zIndex: 20 };
  }
  return {
    transform: offset === 0 ? 'none' : `translate3d(0, ${offset * -0.9}rem, ${offset * -60}px)`,
    opacity: offset > CARDS_IN_VIEW ? 0 : 1 - offset * 0.3,
    zIndex: 10 - Math.min(offset, 9),
  };
}

function statusOf(qa: QAPair): { label: string; className: string } {
  if (!qa.feedback) return { label: 'not answered', className: 'bg-line' };
  return qa.is_correct_enough
    ? { label: 'good answer', className: 'bg-good' }
    : { label: 'not there yet', className: 'bg-weak' };
}

export function QuestionDeck({
  sessionId,
  documentId,
  qaPairs,
  activeIndex,
  isLoadingMore,
  onSelect,
  onLoadMore,
  onFeedbackReceived,
}: QuestionDeckProps) {
  const isLast = activeIndex === qaPairs.length - 1;

  return (
    <div>
      <ol className="flex flex-wrap gap-x-1" aria-label="Questions">
        {qaPairs.map((qa, index) => {
          const status = statusOf(qa);
          const isActive = index === activeIndex;
          return (
            <li key={index} className="min-w-7 flex-1">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`Question ${index + 1}, ${status.label}`}
                className="group flex h-11 w-full min-w-0 cursor-pointer items-center"
              >
                <span
                  className={`h-1 w-full rounded-full transition-colors ${
                    isActive && !qa.feedback ? 'bg-ink' : status.className
                  } ${isActive ? '' : 'opacity-60 group-hover:opacity-100'}`}
                />
              </button>
            </li>
          );
        })}
      </ol>

      <div className="deck mt-8">
        {qaPairs.map((qa, index) => {
          const offset = index - activeIndex;
          return (
            <div
              key={`${sessionId}-${index}`}
              inert={offset !== 0}
              data-waiting={offset > 0}
              style={cardStyle(offset)}
              className={`deck-card ${offset === 0 ? 'relative' : 'pointer-events-none absolute inset-0 overflow-hidden rounded-xl'}`}
            >
              <QuestionCard
                qa={qa}
                number={index + 1}
                isActive={offset === 0}
                documentId={documentId}
                onFeedbackReceived={(...result) => onFeedbackReceived(index, ...result)}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onSelect(activeIndex - 1)}
          disabled={activeIndex === 0}
          className="btn-quiet -ml-3"
        >
          Previous
        </button>
        <p className="text-muted tabular-nums">
          {activeIndex + 1} of {qaPairs.length}
        </p>
        {isLast ? (
          <button type="button" onClick={onLoadMore} disabled={isLoadingMore} className="btn-quiet -mr-3">
            {isLoadingMore ? 'Loading…' : 'Load more'}
          </button>
        ) : (
          <button type="button" onClick={() => onSelect(activeIndex + 1)} className="btn-quiet -mr-3">
            Next
          </button>
        )}
      </div>
    </div>
  );
}
