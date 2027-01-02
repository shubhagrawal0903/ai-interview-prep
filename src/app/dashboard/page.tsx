'use client';

import { useEffect, useState } from 'react';
import { InterviewList } from '@/components/interview/InterviewList';
import type { InterviewListItem } from '@/lib/interview/types';
import type { InterviewSession } from '@/lib/sessionTypes';
import { calculateSessionScore } from '@/lib/utils/scoreCalculator';
import { DashboardSummary } from '@/components/DashboardSummary';
import { SessionTable, type ScoredSession } from '@/components/SessionTable';
import Link from 'next/link';

export default function DashboardPage() {
  const [scoredSessions, setScoredSessions] = useState<ScoredSession[]>([]);
  // null when they could not be loaded, which must not hide the practice sessions
  const [interviews, setInterviews] = useState<InterviewListItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSessions() {
      try {
        // The API returns only the signed-in user's sessions
        const [response, interviewsResponse] = await Promise.all([
          fetch('/api/sessions'),
          fetch('/api/interviews'),
        ]);
        if (interviewsResponse.ok) setInterviews((await interviewsResponse.json()).interviews);
        if (!response.ok) throw new Error(`Sessions API returned ${response.status}`);

        const { sessions }: { sessions: InterviewSession[] } = await response.json();

        setScoredSessions(
          sessions.map((session) => ({
            id: session.id,
            topic: session.topic,
            score: calculateSessionScore(session.session_data),
            date: session.created_at,
            data: session.session_data,
          }))
        );
      } catch (err) {
        console.error('Error loading sessions:', err);
        setError('Failed to load session history');
      } finally {
        setIsLoading(false);
      }
    }

    loadSessions();
  }, []);

  // Calculate averageScore and totalSessions from scoredSessions
  const totalSessions = scoredSessions.length;
  const averageScore = totalSessions > 0
    ? Math.round(scoredSessions.reduce((sum, session) => sum + session.score, 0) / totalSessions)
    : 0;

  const answeredQuestions = scoredSessions.reduce(
    (sum, session) => sum + session.data.filter((item) => item.ai_feedback).length,
    0
  );

  return (
    <main className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-3xl px-5 pt-10 pb-28 sm:pt-14 md:pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Dashboard</h1>
        <Link href="/practice" className="btn-primary">
          New session
        </Link>
      </div>

      {isLoading && (
        <p role="status" className="mt-12 text-muted">
          Loading your sessions…
        </p>
      )}

      {error && (
        <p role="alert" className="mt-10 text-weak">
          {error}. Refresh the page to try again.
        </p>
      )}

      {!isLoading && !error && (
        <>
          {totalSessions > 0 && (
            <div className="mt-8">
              <DashboardSummary
                averageScore={averageScore}
                totalSessions={totalSessions}
                answeredQuestions={answeredQuestions}
              />
            </div>
          )}
          {interviews && (
            <>
              <h2 className="mt-14 mb-3 text-lg font-medium">Mock interviews</h2>
              <InterviewList interviews={interviews} />
            </>
          )}
          <h2 className="mt-14 mb-3 text-lg font-medium">Practice sessions</h2>
          <SessionTable scoredSessions={scoredSessions} />
        </>
      )}
    </main>
  );
}
