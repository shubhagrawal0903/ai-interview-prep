'use client';

import { useId, useState } from 'react';
import { FlipCard } from '@/components/FlipCard';
import { MAX_ANSWER_LENGTH } from '@/lib/inputLimits';
import type { QAPair } from './types';

interface QuestionCardProps {
  qa: QAPair;
  number: number;
  onFeedbackReceived: (userAnswer: string, feedback: string, isCorrectEnough: boolean) => void;
}

const SIGNED_OUT_MESSAGE = 'You are signed out. Please sign in and try again.';

export function QuestionCard({ qa, number, onFeedbackReceived }: QuestionCardProps) {
  const answerId = useId();
  const [userAnswer, setUserAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isGettingFeedback, setIsGettingFeedback] = useState(false);

  const handleFeedback = async () => {
    setIsGettingFeedback(true);
    setError(null);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: qa.question, correctAnswer: qa.answer, userAnswer }),
      });

      if (response.status === 401) {
        setError(SIGNED_OUT_MESSAGE);
        return;
      }
      if (!response.ok) throw new Error();

      const data = await response.json();
      onFeedbackReceived(userAnswer, data.feedback, data.is_correct_enough);
    } catch {
      setError('Failed to get feedback. Please try again.');
    } finally {
      setIsGettingFeedback(false);
    }
  };

  return (
    <FlipCard
      showBackLabel="Show expected answer"
      showFrontLabel="Back to your answer"
      faceClassName="flex min-h-[26rem] flex-col rounded-xl border border-line bg-card p-5 sm:p-8"
      front={(flip) => (
        <>
          <h2 className="text-xl leading-snug font-medium text-pretty break-words sm:text-2xl">
            <span className="sr-only">Question {number}: </span>
            {qa.question}
          </h2>

          <label htmlFor={answerId} className="sr-only">
            Your answer
          </label>
          <textarea
            id={answerId}
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            placeholder="Write your answer the way you would say it."
            maxLength={MAX_ANSWER_LENGTH}
            rows={6}
            disabled={isGettingFeedback}
            className="mt-6 w-full flex-1 resize-none rounded-lg border border-line bg-page p-4 leading-relaxed placeholder:text-muted focus:border-muted focus:outline-none disabled:opacity-60"
          />

          <div className="mt-5 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={handleFeedback}
              disabled={isGettingFeedback || !userAnswer.trim()}
              className="btn-primary"
            >
              {isGettingFeedback ? 'Reading your answer…' : qa.feedback ? 'Check again' : 'Get feedback'}
            </button>
            {flip}
          </div>

          <div aria-live="polite">
            {error && (
              <p className="appear mt-5 text-weak">{error}</p>
            )}
            {qa.feedback && !isGettingFeedback && !error && (
              <div className="appear mt-6 border-t border-line pt-5">
                <p className={`font-medium ${qa.is_correct_enough ? 'text-good' : 'text-weak'}`}>
                  {qa.is_correct_enough ? 'Good answer' : 'Not there yet'}
                </p>
                <p className="mt-1.5 max-w-prose leading-relaxed whitespace-pre-wrap">{qa.feedback}</p>
              </div>
            )}
          </div>
        </>
      )}
      back={(flip) => (
        <>
          <p className="text-muted">Expected answer</p>
          <p className="mt-3 mb-6 max-w-prose text-lg leading-relaxed break-words">{qa.answer}</p>
          <div className="-ml-3">{flip}</div>
        </>
      )}
    />
  );
}
