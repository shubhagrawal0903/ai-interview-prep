import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, chooseBucketSize, getQuestionsToRetry, getStreak, startOfWeek, toActivity, toBuckets, toTopicStats,
  type AnswerRecord,
} from './analytics.ts';

const day = (d: number, hour = 12) => new Date(2027, 0, d, hour);
const answer = (d: number, isCorrect: boolean, topic = 'SQL', question = `Q${Math.random()}`): AnswerRecord => ({
  question, topic, isCorrect, date: day(d), isFromNotes: false,
});

test('buckets cover the whole span and include empty days', () => {
  const interview = { score: 80, ratings: { strong: 1, partial: 0, weak: 0 }, date: day(3) };
  const buckets = toBuckets(
    [answer(1, true), answer(1, false), answer(3, true)],
    [interview, { ...interview, score: 41 }],
    day(1), day(4), 'day'
  );
  assert.deepEqual(buckets.map((b) => [b.correct, b.total]), [[1, 2], [0, 0], [1, 1], [0, 0]]);
  assert.deepEqual(buckets.map((b) => b.interviewScore), [null, null, 61, null]);
});

test('an answer just before midnight belongs to its own day', () => {
  const late = { ...answer(1, true), date: new Date(2027, 0, 1, 23, 59, 59) };
  assert.deepEqual(toBuckets([late], [], day(1), day(2), 'day').map((b) => b.total), [1, 0]);
});

test('weeks start on Monday, and no answer is lost between buckets', () => {
  assert.equal(startOfWeek(new Date(2027, 0, 3)).getDate(), 28); // Sunday
  assert.equal(startOfWeek(new Date(2027, 0, 4)).getDate(), 4); // Monday
  const answers = Array.from({ length: 90 }, (_, i) => ({ ...answer(1, true), date: addDays(day(1), i) }));
  for (const size of ['day', 'week', 'month'] as const) {
    const buckets = toBuckets(answers, [], day(1), addDays(day(1), 89), size);
    assert.equal(buckets.reduce((sum, b) => sum + b.total, 0), 90, size);
  }
});

test('longer spans use larger buckets', () => {
  assert.equal(chooseBucketSize(day(1), addDays(day(1), 29)), 'day');
  assert.equal(chooseBucketSize(day(1), addDays(day(1), 89)), 'week');
  assert.equal(chooseBucketSize(day(1), addDays(day(1), 400)), 'month');
});

test('topics merge spelling differences and come weakest first', () => {
  const stats = toTopicStats([
    answer(1, true, 'React'), answer(1, false, 'sql'), answer(2, true, ' SQL  '), answer(2, false, 'Docker'),
  ]);
  assert.deepEqual(stats.map((s) => [s.topic, s.correct, s.total]), [['Docker', 0, 1], ['sql', 1, 2], ['React', 1, 1]]);
});

test('a streak survives until the end of the next day', () => {
  assert.equal(getStreak([day(1), day(2), day(3)], day(3)), 3);
  assert.equal(getStreak([day(1), day(2), day(3)], day(4)), 3);
  assert.equal(getStreak([day(1), day(2), day(3)], day(5)), 0);
  assert.equal(getStreak([day(1), day(3), day(3)], day(3)), 1);
  assert.equal(getStreak([], day(3)), 0);
});

test('activity starts on a Monday and counts every day once', () => {
  const activity = toActivity([day(1), day(1), day(6)], day(1), day(6));
  assert.equal(activity[0].date.getDay(), 1);
  assert.equal(activity.length, 10);
  assert.equal(activity.reduce((sum, { count }) => sum + count, 0), 3);
});

test('a question answered well later is not offered again', () => {
  const retry = getQuestionsToRetry([
    answer(1, false, 'SQL', 'fixed'), answer(2, true, 'SQL', 'fixed'),
    answer(1, true, 'SQL', 'forgotten'), answer(3, false, 'SQL', 'forgotten'),
    answer(2, false, 'SQL', 'open'),
  ]);
  assert.deepEqual(retry.map((a) => a.question), ['forgotten', 'open']);
});
