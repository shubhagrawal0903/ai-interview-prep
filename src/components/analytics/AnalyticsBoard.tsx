'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ActivityCalendar } from '@/components/charts/ActivityCalendar';
import { ChartCard } from '@/components/charts/ChartCard';
import { Legend } from '@/components/charts/Legend';
import { SplitBar } from '@/components/charts/SplitBar';
import { StackedColumns } from '@/components/charts/StackedColumns';
import { TrendChart } from '@/components/charts/TrendChart';
import {
  addDays, average, chooseBucketSize, getQuestionsToRetry, getStreak, percent, startOfDay, toActivity, toBuckets,
  toTopicStats, type AnswerRecord, type BucketSize, type InterviewRecord,
} from '@/lib/analytics';
import { TopicMeters } from './TopicMeters';

const PERIODS = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: 'All time', days: null },
] as const;

const CALENDAR_WEEKS = 26;
/** A trend needs some room, even for someone who started today. */
const MIN_DAYS = 14;
const MAX_RETRIES = 5;

const shortDate = (date: Date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const monthName = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

const nameBucket = (start: Date, size: BucketSize) => ({
  tick: size === 'month' ? start.toLocaleDateString(undefined, { month: 'short' }) : shortDate(start),
  title: size === 'month' ? monthName(start) : size === 'week' ? `Week of ${shortDate(start)}` : shortDate(start),
});

/** Questions from notes can only be asked from the notes page, which knows the file. */
const practiceLink = (topic: string, isFromNotes: boolean) =>
  isFromNotes ? '/notes' : `/practice?topic=${encodeURIComponent(topic)}`;

/** Compares with the period of the same length before. Returns null if there is nothing to compare. */
function describeChange(now: number | null, before: number | null, unit: string, period: string): ReactNode {
  if (now === null || before === null) return null;
  const change = now - before;
  if (change === 0) return <>Same as the {period} before</>;
  return (
    <>
      <span aria-hidden="true">{change > 0 ? '↑' : '↓'}</span> {Math.abs(change)}
      {unit} {change > 0 ? 'more' : 'less'} than the {period} before
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-3xl font-medium tracking-tight">{value}</dd>
      {note && <dd className="mt-1 text-sm text-muted">{note}</dd>}
    </div>
  );
}

interface AnalyticsBoardProps {
  answers: AnswerRecord[];
  interviews: InterviewRecord[];
}

export function AnalyticsBoard({ answers, interviews }: AnalyticsBoardProps) {
  const [periodIndex, setPeriodIndex] = useState(0);
  // Fixed while the page is open, so the charts do not shift at midnight
  const [now] = useState(() => new Date());
  const { days, label: periodLabel } = PERIODS[periodIndex];

  const activity = useMemo(() => {
    // An interview counts once per answered question, like practice
    const dates = [
      ...answers.map(({ date }) => date),
      ...interviews.flatMap(({ date, ratings }) =>
        Array<Date>(ratings.strong + ratings.partial + ratings.weak).fill(date)
      ),
    ];
    return {
      streak: getStreak(dates, now),
      total: dates.length,
      days: toActivity(dates, addDays(now, -7 * (CALENDAR_WEEKS - 1)), now),
    };
  }, [answers, interviews, now]);

  const view = useMemo(() => {
    const today = startOfDay(now);
    const oldest = Math.min(...[...answers, ...interviews].map(({ date }) => date.getTime()), now.getTime());
    const periodStart = days === null ? null : addDays(today, 1 - days);
    // Skip the empty time before the first answer, which would squeeze the data into a corner
    const firstDay = new Date(Math.min(startOfDay(new Date(oldest)).getTime(), addDays(today, 1 - MIN_DAYS).getTime()));
    const from = periodStart && periodStart > firstDay ? periodStart : firstDay;

    const within = <T extends { date: Date }>(items: T[], start: Date, end?: Date) =>
      items.filter(({ date }) => date >= start && (!end || date < end));

    const current = { answers: within(answers, from), interviews: within(interviews, from) };
    const before = periodStart && days !== null ? within(answers, addDays(periodStart, -days), periodStart) : null;
    const size = chooseBucketSize(from, now);
    const countCorrect = (items: AnswerRecord[]) => items.filter(({ isCorrect }) => isCorrect).length;

    return {
      ...current,
      size,
      buckets: toBuckets(current.answers, current.interviews, from, now, size),
      correct: percent(countCorrect(current.answers), current.answers.length),
      correctBefore: before && percent(countCorrect(before), before.length),
      countBefore: before && before.length > 0 ? before.length : null,
      interviewAverage: average(current.interviews.map(({ score }) => score)),
      topics: toTopicStats(current.answers),
      retry: getQuestionsToRetry(current.answers),
      ratings: current.interviews.reduce(
        (sum, { ratings }) => ({
          strong: sum.strong + ratings.strong,
          partial: sum.partial + ratings.partial,
          weak: sum.weak + ratings.weak,
        }),
        { strong: 0, partial: 0, weak: 0 }
      ),
    };
  }, [answers, interviews, days, now]);

  const names = view.buckets.map(({ start }) => nameBucket(start, view.size));
  const hasTrend = view.answers.length + view.interviews.length > 0;
  const hasRatings = view.ratings.strong + view.ratings.partial + view.ratings.weak > 0;
  const emptyNote = <p className="my-auto py-10 text-center text-muted">Nothing in this period.</p>;

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-[1fr_2.6fr]">
        <div className="flex flex-col justify-center rounded-xl border border-line bg-card p-5">
          <p className="text-6xl font-medium tracking-tight">{activity.streak}</p>
          <p className="mt-2 font-medium">{activity.streak === 1 ? 'day in a row' : 'days in a row'}</p>
          <p className="mt-1 text-sm text-muted">
            {activity.streak > 0 ? 'Answer one question a day to keep it going.' : 'Answer one question today to start a streak.'}
          </p>
        </div>
        <ChartCard
          title="Your last six months"
          description={`${activity.total} ${activity.total === 1 ? 'answer' : 'answers'} in practice and interviews so far`}
          table={{
            head: ['Day', 'Answers'],
            rows: activity.days.filter(({ count }) => count > 0).reverse().map(({ date, count }) => [shortDate(date), count]),
          }}
        >
          <ActivityCalendar days={activity.days} />
        </ChartCard>
      </div>

      <fieldset className="mt-12 flex flex-wrap items-center gap-2">
        <legend className="sr-only">Period for the numbers and charts below</legend>
        {PERIODS.map(({ label }, index) => (
          <label
            key={label}
            className="flex min-h-10 cursor-pointer items-center rounded-lg border border-line px-3.5 text-sm text-muted transition-colors hover:text-ink has-checked:border-ink has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name="period"
              checked={periodIndex === index}
              onChange={() => setPeriodIndex(index)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Correct in practice"
          value={view.correct === null ? 'None yet' : `${view.correct}%`}
          note={describeChange(view.correct, view.correctBefore, ' points', periodLabel)}
        />
        <Stat
          label="Practice answers"
          value={view.answers.length.toLocaleString()}
          note={describeChange(view.answers.length, view.countBefore, '', periodLabel)}
        />
        <Stat label="Mock interviews" value={view.interviews.length.toLocaleString()} />
        <Stat
          label="Average interview score"
          value={view.interviewAverage === null ? 'None yet' : `${view.interviewAverage}%`}
        />
      </dl>

      <div className="mt-4 grid gap-4 lg:grid-cols-6">
        <ChartCard
          title="Are you getting better?"
          description={`Correct practice answers and interview scores per ${view.size}`}
          className="lg:col-span-4"
          table={{
            head: ['Date', 'Practice', 'Interviews'],
            rows: view.buckets.flatMap(({ correct, total, interviewScore }, i) =>
              total === 0 && interviewScore === null
                ? []
                : [[
                    names[i].title,
                    total ? `${percent(correct, total)}% (${correct} of ${total})` : 'None',
                    interviewScore === null ? 'None' : `${interviewScore}%`,
                  ]]
            ),
          }}
        >
          {hasTrend ? (
            <>
              <TrendChart
                label="Scores over time"
                ticks={names.map(({ tick }) => tick)}
                titles={names.map(({ title }) => title)}
                series={[
                  {
                    label: 'practice',
                    color: 'var(--color-practice)',
                    values: view.buckets.map(({ correct, total }) => percent(correct, total)),
                    details: view.buckets.map(({ correct, total }) => `${correct} of ${total}`),
                  },
                  {
                    label: 'interviews',
                    color: 'var(--color-interview)',
                    values: view.buckets.map(({ interviewScore }) => interviewScore),
                    details: view.buckets.map(({ interviews: count }) => `${count} taken`),
                  },
                ]}
              />
              <Legend
                mark="line"
                items={[
                  { label: 'Practice', color: 'var(--color-practice)' },
                  { label: 'Interviews', color: 'var(--color-interview)' },
                ]}
              />
            </>
          ) : (
            emptyNote
          )}
        </ChartCard>

        <ChartCard
          title="Interview answers"
          description="How the interviewer rated them"
          className="lg:col-span-2"
          table={{
            head: ['Rating', 'Answers'],
            rows: [['Strong', view.ratings.strong], ['Partial', view.ratings.partial], ['Weak', view.ratings.weak]],
          }}
        >
          {hasRatings ? (
            <div className="my-auto">
              <SplitBar
                label="Ratings of interview answers"
                parts={[
                  { label: 'Strong', value: view.ratings.strong, color: 'var(--color-level-4)', textClassName: 'text-page' },
                  { label: 'Partial', value: view.ratings.partial, color: 'var(--color-level-2)', textClassName: 'text-white' },
                  { label: 'Weak', value: view.ratings.weak, color: 'var(--color-level-1)', textClassName: 'text-white' },
                ]}
              />
              <Link href="/interview" className="btn-quiet mt-5 -ml-3">
                Start an interview
              </Link>
            </div>
          ) : (
            <div className="my-auto py-6">
              <p className="text-muted">No finished interview in this period.</p>
              <Link href="/interview" className="btn-quiet mt-2 -ml-3 text-ink">
                Start an interview
              </Link>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="How much you practice"
          description={`Practice answers per ${view.size}`}
          className="lg:col-span-3"
          table={{
            head: ['Date', 'Correct', 'Not there yet'],
            rows: view.buckets.flatMap(({ correct, total }, i) =>
              total === 0 ? [] : [[names[i].title, correct, total - correct]]
            ),
          }}
        >
          {view.answers.length > 0 ? (
            <>
              <StackedColumns
                label="Practice answers"
                partLabel="correct"
                restLabel="not there yet"
                columns={view.buckets.map(({ correct, total }, i) => ({ ...names[i], part: correct, total }))}
              />
              <Legend
                items={[
                  { label: 'Correct', color: 'var(--color-practice)' },
                  { label: 'Not there yet', color: 'var(--color-rest)' },
                ]}
              />
            </>
          ) : (
            emptyNote
          )}
        </ChartCard>

        <ChartCard title="Topics" description="Share of correct answers, weakest first" className="lg:col-span-3">
          {view.topics.length > 0 ? <TopicMeters topics={view.topics} getLink={practiceLink} /> : emptyNote}
        </ChartCard>

        {view.retry.length > 0 && (
          <ChartCard
            title="Questions to try again"
            description="Your latest answer was not there yet"
            className="lg:col-span-6"
          >
            <ul className="divide-y divide-line border-t border-line">
              {view.retry.slice(0, MAX_RETRIES).map(({ question, topic, isFromNotes }) => (
                <li key={question} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="break-words">{question}</p>
                    <p className="mt-0.5 truncate text-sm text-muted">{topic}</p>
                  </div>
                  <Link href={practiceLink(topic, isFromNotes)} className="btn-quiet -ml-3 sm:-mr-3">
                    Practice topic
                  </Link>
                </li>
              ))}
            </ul>
            {view.retry.length > MAX_RETRIES && (
              <p className="mt-3 text-sm text-muted">
                And {view.retry.length - MAX_RETRIES} more in your practice sessions below.
              </p>
            )}
          </ChartCard>
        )}
      </div>
    </div>
  );
}
