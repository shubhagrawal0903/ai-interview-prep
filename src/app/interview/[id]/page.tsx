'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { InterviewReport } from '@/components/interview/InterviewReport';
import { InterviewRoom } from '@/components/interview/InterviewRoom';
import type { InterviewView } from '@/lib/interview/types';

const CONNECTION_ERROR = 'The interviewer did not respond. Please try again.';

export default function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [interview, setInterview] = useState<InterviewView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/interviews/${id}`);
      const data = await response.json();
      if (response.ok) setInterview(data);
      else setLoadError(data.error);
    } catch {
      setLoadError('The interview could not be loaded. Refresh the page to try again.');
    }
  }, [id]);

  useEffect(() => {
    // State changes only after the request, never while the effect runs
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const send = async (body: Record<string, unknown>): Promise<boolean> => {
    setIsThinking(true);
    setError(null);
    try {
      const response = await fetch(`/api/interviews/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (response.ok) {
        setInterview(data);
        return true;
      }
      setError(data.error);
      // Answered in another tab, so show where the interview is now
      if (response.status === 409) await load();
      return false;
    } catch {
      setError(CONNECTION_ERROR);
      return false;
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <main className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-3xl px-5 pt-10 pb-28 sm:pt-14 md:pb-20">
      {loadError && (
        <>
          <p role="alert">{loadError}</p>
          <Link href="/interview" className="btn-primary mt-6">
            Start a new interview
          </Link>
        </>
      )}
      {!interview && !loadError && (
        <p role="status" className="text-muted">
          Loading your interview…
        </p>
      )}
      {interview?.isFinished && <InterviewReport interview={interview} />}
      {interview && !interview.isFinished && (
        <InterviewRoom
          interview={interview}
          isThinking={isThinking}
          error={error}
          onAnswer={(answer) => send({ questionNumber: interview.turns.length, answer })}
          onFinish={() => send({ finish: true })}
        />
      )}
    </main>
  );
}
