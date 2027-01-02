import 'server-only';
import { callToolWithGemini, generateWithGemini, isGeminiUnavailable, streamWithGemini } from './gemini';
import { callToolWithGroq, generateWithGroq, hasGroqKey } from './groq';
import type { JsonRequest, ToolCall, ToolRequest } from './types';

const RETRY_DELAY_MS = 1500;

/**
 * Asks Gemini first. If it is overloaded, out of quota or unreachable, asks Groq,
 * and if that fails too, tries Gemini one last time.
 */
async function withFallback<T>(askGemini: () => Promise<T>, askGroq: () => Promise<T>): Promise<T> {
  try {
    return await askGemini();
  } catch (error) {
    if (!isGeminiUnavailable(error)) throw error;
    console.warn('Gemini is unavailable:', error);
  }

  if (hasGroqKey()) {
    try {
      return await askGroq();
    } catch (error) {
      console.warn('Groq is unavailable:', error);
    }
  }

  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return askGemini();
}

/** Returns the whole reply as JSON text that follows the request's schema. */
export function generateJson(request: JsonRequest): Promise<string> {
  return withFallback(
    () => generateWithGemini(request),
    () => generateWithGroq(request)
  );
}

/** Lets the AI choose one of the tools, and returns its choice without running it. */
export function callTool(request: ToolRequest): Promise<ToolCall> {
  return withFallback(
    () => callToolWithGemini(request),
    () => callToolWithGroq(request)
  );
}

/** Yields the reply in pieces while it is written. Joined together they are JSON text. */
export function streamJson(request: JsonRequest): Promise<AsyncGenerator<string>> {
  return withFallback(
    () => streamWithGemini(request),
    async () => {
      const reply = await generateWithGroq(request);
      return (async function* () {
        yield reply;
      })();
    }
  );
}
