import type { InterviewState, InterviewView, Rating, Turn } from './types';

export const MAX_QUESTIONS = 8;
export const MAX_FOLLOW_UPS_PER_TOPIC = 2;
/** The interviewer may not end the interview earlier than this, but the candidate may. */
export const MIN_QUESTIONS = 4;
export const PLANNED_TOPICS = 4;

const POINTS: Record<Rating, number> = { strong: 100, partial: 50, weak: 0 };

export const isWaitingForAnswer = ({ turns }: Pick<InterviewState, 'turns'>) =>
  turns.length > 0 && turns[turns.length - 1].answer === undefined;

/** What the interviewer may do after an answer. The AI chooses, but only within these limits. */
export function getAllowedActions({ topics, turns }: Pick<InterviewState, 'topics' | 'turns'>) {
  const current = turns[turns.length - 1];
  const hasQuestionsLeft = turns.length < MAX_QUESTIONS;
  const followUps = turns.filter((turn) => turn.topic === current.topic && turn.isFollowUp).length;
  const nextTopics = hasQuestionsLeft
    ? topics.filter((topic) => !turns.some((turn) => turn.topic === topic))
    : [];
  const canFollowUp = hasQuestionsLeft && followUps < MAX_FOLLOW_UPS_PER_TOPIC;

  return {
    canFollowUp,
    nextTopics,
    canFinish: turns.length >= MIN_QUESTIONS || (!canFollowUp && nextTopics.length === 0),
  };
}

/** Average of the ratings, from 0 to 100. Calculated here, so the AI cannot make up a score. */
export function getScore(turns: Turn[]): number | null {
  const ratings = turns.flatMap((turn) => (turn.rating ? [POINTS[turn.rating]] : []));
  if (ratings.length === 0) return null;
  return Math.round(ratings.reduce((sum, points) => sum + points, 0) / ratings.length);
}

/** How many answers got each rating. */
export function countRatings(turns: Turn[]): Record<Rating, number> {
  const counts = { strong: 0, partial: 0, weak: 0 };
  for (const { rating } of turns) if (rating) counts[rating] += 1;
  return counts;
}

export function toView(id: string, state: InterviewState): InterviewView {
  const isFinished = state.report !== null;
  const topics = [...new Set(state.turns.map((turn) => turn.topic))];

  return {
    id,
    target: state.target,
    level: state.level,
    isFinished,
    maxQuestions: MAX_QUESTIONS,
    turns: isFinished
      ? state.turns
      : state.turns.map(({ topic, question, isFollowUp, answer }) => ({ topic, question, isFollowUp, answer })),
    report: state.report,
    score: isFinished ? getScore(state.turns) : null,
    topicScores: isFinished
      ? topics.map((topic) => ({
          topic,
          score: getScore(state.turns.filter((turn) => turn.topic === topic)) ?? 0,
        }))
      : [],
  };
}
