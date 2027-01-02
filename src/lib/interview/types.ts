export const LEVELS = ['Junior', 'Mid-level', 'Senior'] as const;
export type Level = (typeof LEVELS)[number];

export const RATINGS = ['strong', 'partial', 'weak'] as const;
export type Rating = (typeof RATINGS)[number];

/** One question and, once given, its answer and the interviewer's private opinion of it. */
export interface Turn {
  topic: string;
  question: string;
  isFollowUp: boolean;
  answer?: string;
  rating?: Rating;
  note?: string;
}

export interface Report {
  summary: string;
  strengths: string[];
  improvements: string[];
  study_next: string[];
}

export interface InterviewState {
  /** A topic, a role or a whole job description. */
  target: string;
  level: Level;
  /** The topics the interviewer planned to cover. */
  topics: string[];
  turns: Turn[];
  report: Report | null;
}

/** What the candidate may see. Ratings and notes appear only after the interview. */
export interface InterviewView {
  id: string;
  target: string;
  level: Level;
  isFinished: boolean;
  maxQuestions: number;
  turns: Turn[];
  report: Report | null;
  score: number | null;
  topicScores: { topic: string; score: number }[];
}

export interface InterviewListItem {
  id: string;
  target: string;
  level: Level;
  score: number | null;
  /** How many answers got each rating. Null until the interview is finished. */
  ratings: Record<Rating, number> | null;
  created_at: string;
}
