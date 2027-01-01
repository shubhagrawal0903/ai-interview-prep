/** One question inside `interview_sessions.session_data`. */
export interface SessionItem {
  question: string;
  answer: string;
  user_answer?: string;
  /** Present only once the question has been attempted. */
  ai_feedback?: {
    feedback?: string;
    is_correct_enough: boolean;
  };
}

export interface InterviewSession {
  id: string;
  topic: string;
  session_data: SessionItem[];
  created_at: string;
  updated_at: string;
}
