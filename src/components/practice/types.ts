export interface QAPair {
  question: string;
  answer: string;
  userAnswer?: string;
  feedback?: string;
  is_correct_enough?: boolean;
}
