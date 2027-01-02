'use client';

import { useEffect, useId, useState } from 'react';
import { FlipCard } from '@/components/FlipCard';
import { DictationStatus, MicButton } from '@/components/speech/Dictation';
import { useDictatedText } from '@/hooks/useDictatedText';
import { parseFeedback, readPartialFeedback, type Feedback } from '@/lib/feedback';
import { MAX_ANSWER_LENGTH } from '@/lib/inputLimits';
import type { QAPair } from './types';

interface QuestionCardProps {
  qa: QAPair;
  number: number;
  isActive: boolean;
  documentId?: string;
  onFeedbackReceived: (userAnswer: string, feedback: Feedback) => void;
}

const SIGNED_OUT_MESSAGE = 'You are signed out. Please sign in and try again.';

export function QuestionCard({ qa, number, isActive, documentId, onFeedbackReceived }: QuestionCardProps) {
  const answerId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isGettingFeedback, setIsGettingFeedback] = useState(false);
  /** What has arrived so far of the feedback that is being written. */
  const [partial, setPartial] = useState<Partial<Feedback>>({});

  const { text: userAnswer, setText: setUserAnswer, hasText, speech, finish } = useDictatedText(MAX_ANSWER_LENGTH);

  // Never keep the microphone on for a card that is out of view
  const { stop: stopListening } = speech;
  useEffect(() => {
    if (!isActive) stopListening();
  }, [isActive, stopListening]);

  const handleFeedback = async () => {
    const finalAnswer = finish();
    setIsGettingFeedback(true);
    setPartial({});
    setError(null);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: qa.question, correctAnswer: qa.answer, userAnswer: finalAnswer, documentId }),
      });

      if (response.status === 401) {
        setError(SIGNED_OUT_MESSAGE);
        return;
      }
      if (response.status === 429) {
        setError((await response.json()).error);
        return;
      }
      if (!response.ok || !response.body) throw new Error();

      let json = '';
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        json += chunk.value;
        setPartial(readPartialFeedback(json));
      }

      // Only a complete review is saved and scored
      onFeedbackReceived(finalAnswer, parseFeedback(json));
    } catch {
      setError('Failed to get feedback. Please try again.');
    } finally {
      setIsGettingFeedback(false);
    }
  };

  const review: Partial<Feedback> = isGettingFeedback ? partial : qa;

  return (
    <FlipCard
      onFlip={stopListening}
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

          <DictationStatus speech={speech} />

          <div className="mt-4 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={handleFeedback}
              disabled={isGettingFeedback || !hasText}
              className="btn-primary"
            >
              {isGettingFeedback ? 'Reading your answer…' : qa.feedback ? 'Check again' : 'Get feedback'}
            </button>
            <MicButton speech={speech} disabled={isGettingFeedback} />
            {flip}
          </div>

          <div aria-live="polite" aria-busy={isGettingFeedback}>
            {error && (
              <p className="appear mt-5 text-weak">{error}</p>
            )}
            {review.feedback && !error && (
              <div className="appear mt-6 border-t border-line pt-5">
                <p className={`font-medium ${review.is_correct_enough ? 'text-good' : 'text-weak'}`}>
                  {review.is_correct_enough ? 'Good answer' : 'Not there yet'}
                </p>
                <p className="mt-1.5 max-w-prose leading-relaxed whitespace-pre-wrap">{review.feedback}</p>
                {review.pages && review.pages.length > 0 && (
                  <p className="mt-3 text-muted">
                    Read again in your notes: page {review.pages.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
      back={(flip) => (
        <>
          <p className="text-muted">Expected answer{qa.page && `, from page ${qa.page} of your notes`}</p>
          <p className="mt-3 mb-6 max-w-prose text-lg leading-relaxed break-words">{qa.answer}</p>
          <div className="-ml-3">{flip}</div>
        </>
      )}
    />
  );
}
