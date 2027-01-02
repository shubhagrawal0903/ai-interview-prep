import 'server-only';
import models from './models.json';
import type { JsonRequest } from './types';

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const TIMEOUT_MS = 20_000;

export const hasGroqKey = () => Boolean(process.env.GROQ_API_KEY);

/** Groq cannot stream replies that follow a schema, so this always returns the whole reply. */
export async function generateWithGroq({ name, system, prompt, schema }: JsonRequest): Promise<string> {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: models.groq,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: prompt },
      ],
      reasoning_effort: 'low',
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`Groq returned ${response.status}: ${await response.text()}`);
  const { choices } = await response.json();
  return choices[0].message.content;
}
