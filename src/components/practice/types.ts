export interface QAPair {
  question: string;
  answer: string;
  /** Where the answer is in the user's notes. Only for questions from a document. */
  page?: number;
  userAnswer?: string;
  feedback?: string;
  is_correct_enough?: boolean;
  /** Pages of the notes to read again, chosen by the review. */
  pages?: number[];
}
