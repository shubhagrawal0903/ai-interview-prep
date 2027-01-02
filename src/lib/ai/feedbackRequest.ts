import type { Passage } from '@/lib/documents/types';
import config from './feedbackPrompt.json';
import type { JsonRequest } from './types';

interface FeedbackInput {
  question: string;
  correctAnswer: string;
  userAnswer: string;
}

/** Fills in the prompt that evals/ also uses, so the measured prompt is the one in production. */
export function createFeedbackRequest(input: FeedbackInput): JsonRequest {
  // JSON strings, so an answer cannot end its own field and add lines to the prompt.
  // One pass, so a {{placeholder}} typed by the user is left as plain text.
  const prompt = config.prompt
    .join('\n')
    .replace(/\{\{(\w+)\}\}/g, (_, name: keyof FeedbackInput) => JSON.stringify(input[name]));

  // The AI writes the properties in schema order, so the verdict arrives first
  return { name: 'feedback', system: config.system.join('\n'), prompt, schema: config.schema };
}

/** The same review, checked against passages from the user's notes, with the pages to read again. */
export function createGroundedFeedbackRequest(input: FeedbackInput, passages: Passage[]): JsonRequest {
  const request = createFeedbackRequest(input);
  return {
    ...request,
    system: [...config.system, ...config.groundedRules].join('\n'),
    prompt: `${request.prompt}\nPassages: ${JSON.stringify(passages.map(({ page, content }) => ({ page, content })))}`,
    schema: {
      ...config.schema,
      properties: {
        ...config.schema.properties,
        // Only pages that were found can be cited
        pages: {
          type: 'array',
          items: { type: 'string', enum: [...new Set(passages.map(({ page }) => String(page)))] },
        },
      },
      required: [...config.schema.required, 'pages'],
    },
  };
}
