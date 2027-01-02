import config from './feedbackPrompt.json';
import type { JsonRequest } from './types';

interface FeedbackInput {
  question: string;
  correctAnswer: string;
  userAnswer: string;
}

/** Fills in the prompt that evals/ also uses, so the measured prompt is the one in production. */
export function createFeedbackRequest(input: FeedbackInput): JsonRequest {
  // One pass, so a {{placeholder}} typed by the user is left as plain text
  const prompt = config.prompt
    .join('\n')
    .replace(/\{\{(\w+)\}\}/g, (_, name: keyof FeedbackInput) => input[name]);

  // The AI writes the properties in schema order, so the verdict arrives first
  return { name: 'feedback', prompt, schema: config.schema };
}
