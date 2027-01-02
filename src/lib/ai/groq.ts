import 'server-only';
import models from './models.json';
import type { JsonRequest, ToolCall, ToolRequest } from './types';

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const TIMEOUT_MS = 20_000;

export const hasGroqKey = () => Boolean(process.env.GROQ_API_KEY);

/** Sends one chat request and returns the message that Groq answers with. */
async function complete(system: string | undefined, prompt: string, options: Record<string, unknown>) {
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
      ...options,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`Groq returned ${response.status}: ${await response.text()}`);
  const { choices } = await response.json();
  return choices[0].message;
}

/** Groq cannot stream replies that follow a schema, so this always returns the whole reply. */
export async function generateWithGroq({ name, system, prompt, schema }: JsonRequest): Promise<string> {
  const message = await complete(system, prompt, {
    response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
  });
  return message.content;
}

export async function callToolWithGroq({ system, prompt, tools }: ToolRequest): Promise<ToolCall> {
  const message = await complete(system, prompt, {
    tools: tools.map((tool) => ({ type: 'function', function: tool })),
    tool_choice: 'required',
    parallel_tool_calls: false,
  });
  const call = message.tool_calls?.[0]?.function;
  if (!call) throw new Error('Groq did not call a tool');
  return { name: call.name, args: JSON.parse(call.arguments) };
}
