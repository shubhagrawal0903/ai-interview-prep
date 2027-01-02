/** Input limits shared by the forms and the AI routes; they keep prompts small. */
export const MAX_TOPIC_LENGTH = 200;
export const MAX_TARGET_LENGTH = 4000;
export const MAX_QUESTION_LENGTH = 2000;
export const MAX_ANSWER_LENGTH = 5000;

/** Vercel accepts request bodies up to 4.5 MB. */
export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const MAX_PDF_PAGES = 50;
/** About 25,000 tokens, which fits in the free embedding limit per minute. */
export const MAX_PDF_CHARACTERS = 100_000;
export const MAX_DOCUMENTS = 5;
