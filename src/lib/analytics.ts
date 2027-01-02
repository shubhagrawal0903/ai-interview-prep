import type { Rating } from './interview/types';

/** One answered practice question. */
export interface AnswerRecord {
  question: string;
  topic: string;
  isCorrect: boolean;
  /** When the session started. Single answers have no time of their own. */
  date: Date;
  isFromNotes: boolean;
}

export interface InterviewRecord {
  score: number;
  ratings: Record<Rating, number>;
  date: Date;
}

/** A day, week or month on the time axis. */
export interface Bucket {
  start: Date;
  correct: number;
  total: number;
  /** Average interview score, or null if there was none. */
  interviewScore: number | null;
  interviews: number;
}

export type BucketSize = 'day' | 'week' | 'month';

export interface TopicStats {
  topic: string;
  correct: number;
  total: number;
  isFromNotes: boolean;
}

export interface DayActivity {
  date: Date;
  count: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight in the user's own time zone. */
export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Calendar days, so the day that clocks change still counts as one. */
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);

/** Weeks start on Monday. */
export function startOfWeek(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

function startOfBucket(date: Date, size: BucketSize): Date {
  if (size === 'day') return startOfDay(date);
  if (size === 'week') return startOfWeek(date);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function nextBucket(start: Date, size: BucketSize): Date {
  if (size === 'month') return new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return addDays(start, size === 'day' ? 1 : 7);
}

export const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100));

export const average = (values: number[]) =>
  values.length === 0 ? null : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

/** Keeps the number of columns readable, whatever the time span. */
export function chooseBucketSize(from: Date, to: Date): BucketSize {
  const days = daysBetween(from, to) + 1;
  if (days <= 31) return 'day';
  return days <= 200 ? 'week' : 'month';
}

/** Splits the time span into buckets, including empty ones. */
export function toBuckets(
  answers: AnswerRecord[],
  interviews: InterviewRecord[],
  from: Date,
  to: Date,
  size: BucketSize
): Bucket[] {
  const buckets: Bucket[] = [];
  for (let start = startOfBucket(from, size); start <= to; start = nextBucket(start, size)) {
    const end = nextBucket(start, size);
    const isInside = ({ date }: { date: Date }) => date >= start && date < end;
    const inside = answers.filter(isInside);
    const scores = interviews.filter(isInside).map(({ score }) => score);
    buckets.push({
      start,
      correct: inside.filter(({ isCorrect }) => isCorrect).length,
      total: inside.length,
      interviewScore: average(scores),
      interviews: scores.length,
    });
  }
  return buckets;
}

/** Results per topic, weakest first. Spelling differences such as "SQL" and "sql " are one topic. */
export function toTopicStats(answers: AnswerRecord[]): TopicStats[] {
  const topics = new Map<string, TopicStats>();
  for (const { topic, isCorrect, isFromNotes } of answers) {
    const name = topic.trim().replace(/\s+/g, ' ');
    const stats = topics.get(name.toLowerCase()) ?? { topic: name, correct: 0, total: 0, isFromNotes };
    stats.total += 1;
    stats.correct += isCorrect ? 1 : 0;
    topics.set(name.toLowerCase(), stats);
  }
  return [...topics.values()].sort(
    (a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total || a.topic.localeCompare(b.topic)
  );
}

/** Answers and interviews per day, from the Monday of the first week until today. */
export function toActivity(dates: Date[], from: Date, to: Date): DayActivity[] {
  const counts = new Map<number, number>();
  for (const date of dates) {
    const day = startOfDay(date).getTime();
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const days: DayActivity[] = [];
  for (let date = startOfWeek(from); date <= to; date = addDays(date, 1)) {
    days.push({ date, count: counts.get(date.getTime()) ?? 0 });
  }
  return days;
}

/** Days in a row with practice. Today may still be empty without ending the streak. */
export function getStreak(dates: Date[], today: Date): number {
  const active = new Set(dates.map((date) => startOfDay(date).getTime()));
  let day = startOfDay(today);
  if (!active.has(day.getTime())) day = addDays(day, -1);

  let streak = 0;
  for (; active.has(day.getTime()); day = addDays(day, -1)) streak += 1;
  return streak;
}

/** Questions whose latest answer was not good enough, most recent first. */
export function getQuestionsToRetry(answers: AnswerRecord[]): AnswerRecord[] {
  const latest = new Map<string, AnswerRecord>();
  for (const answer of [...answers].sort((a, b) => a.date.getTime() - b.date.getTime())) {
    // Deleting first moves the question to the end, so the order stays by date
    latest.delete(answer.question);
    latest.set(answer.question, answer);
  }
  return [...latest.values()].filter(({ isCorrect }) => !isCorrect).reverse();
}
