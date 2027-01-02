/** The AI's review of one answer. The feedback route streams it as JSON text. */
export interface Feedback {
  is_correct_enough: boolean;
  feedback: string;
  /** Pages of the user's notes to read again. Only for questions from a document. */
  pages?: number[];
}

/** Parses a complete reply, and throws if anything is missing. */
export function parseFeedback(json: string): Feedback {
  const { feedback, is_correct_enough, pages } = JSON.parse(json);
  if (typeof feedback !== 'string' || !feedback || typeof is_correct_enough !== 'boolean') {
    throw new Error('AI feedback has an unexpected shape');
  }
  return { feedback, is_correct_enough, ...(Array.isArray(pages) && { pages: [...new Set(pages.map(Number))] }) };
}

/** Reads what has arrived so far from a reply that is still being written. */
export function readPartialFeedback(json: string): Partial<Feedback> {
  const verdict = /"is_correct_enough"\s*:\s*(true|false)/.exec(json)?.[1];
  // Matches whole characters and escapes only, so a cut-off escape is left out
  const text = /"feedback"\s*:\s*"((?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)/.exec(json)?.[1];
  return {
    is_correct_enough: verdict === undefined ? undefined : verdict === 'true',
    feedback: text === undefined ? undefined : JSON.parse(`"${text}"`),
  };
}
