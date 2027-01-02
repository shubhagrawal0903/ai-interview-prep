'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnalyticsBoard } from '@/components/analytics/AnalyticsBoard';
import { InterviewList } from '@/components/interview/InterviewList';
import { SessionTable } from '@/components/SessionTable';
import type { AnswerRecord, InterviewRecord } from '@/lib/analytics';
import type { InterviewListItem } from '@/lib/interview/types';
import type { InterviewSession } from '@/lib/sessionTypes';
import { calculateSessionScore } from '@/lib/utils/scoreCalculator';

const toAnswers = (sessions: InterviewSession[]): AnswerRecord[] =>
  sessions.flatMap(({ topic, created_at, session_data }) => {
    const isFromNotes = session_data.some(({ page }) => page !== undefined);
    return session_data.flatMap(({ question, ai_feedback }) =>
      ai_feedback
        ? [{ question, topic, isCorrect: ai_feedback.is_correct_enough, date: new Date(created_at), isFromNotes }]
        : []
    );
  });

const toInterviewRecords = (interviews: InterviewListItem[]): InterviewRecord[] =>
  interviews.flatMap(({ score, ratings, created_at }) =>
    score === null || ratings === null ? [] : [{ score, ratings, date: new Date(created_at) }]
  );

export default function DashboardPage() {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  // null when they could not be loaded, which must not hide the practice sessions
  const [interviews, setInterviews] = useState<InterviewListItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSessions() {
      try {
        // The APIs return only what belongs to the signed-in user
        const [response, interviewsResponse] = await Promise.all([
          fetch('/api/sessions'),
          fetch('/api/interviews'),
        ]);
        if (interviewsResponse.ok) setInterviews((await interviewsResponse.json()).interviews);
        if (!response.ok) throw new Error(`Sessions API returned ${response.status}`);
        setSessions((await response.json()).sessions);
      } catch (err) {
        console.error('Error loading sessions:', err);
        setError('Failed to load session history');
      } finally {
        setIsLoading(false);
      }
    }

    loadSessions();
  }, []);

  const answers = useMemo(() => toAnswers(sessions), [sessions]);
  const interviewRecords = useMemo(() => toInterviewRecords(interviews ?? []), [interviews]);

  return (
    <main className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-5xl px-5 pt-10 pb-28 sm:pt-14 md:pb-20">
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
          {answers.length + interviewRecords.length > 0 && (
            <div className="mt-8">
              <AnalyticsBoard answers={answers} interviews={interviewRecords} />
            </div>
          )}
          <div className="mt-14 grid gap-x-12 gap-y-14 lg:grid-cols-2">
            <section className="min-w-0">
              <h2 className="mb-3 text-lg font-medium">Practice sessions</h2>
              <SessionTable
                scoredSessions={sessions.map(({ id, topic, created_at, session_data }) => ({
                  id,
                  topic,
                  score: calculateSessionScore(session_data),
                  date: created_at,
                  data: session_data,
                }))}
              />
            </section>
            {interviews && (
              <section className="min-w-0">
                <h2 className="mb-3 text-lg font-medium">Mock interviews</h2>
                <InterviewList interviews={interviews} />
              </section>
            )}
          </div>
        </>
      )}
    </main>
  );
}
