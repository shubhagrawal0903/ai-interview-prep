import 'server-only';
import { ApiError, FunctionCallingConfigMode, GoogleGenAI } from '@google/genai';
import models from './models.json';
import type { JsonRequest, ToolCall, ToolRequest } from './types';

const TIMEOUT_MS = 20_000;

function createRequest({ system, prompt, schema }: JsonRequest) {
  return {
    model: models.gemini,
    contents: prompt,
    config: {
      systemInstruction: system,
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    },
  };
}

const createClient = () => new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });

export async function generateWithGemini(request: JsonRequest): Promise<string> {
  const response = await createClient().models.generateContent(createRequest(request));
  return response.text ?? '';
}

export async function streamWithGemini(request: JsonRequest): Promise<AsyncGenerator<string>> {
  const chunks = await createClient().models.generateContentStream(createRequest(request));
  return (async function* () {
    for await (const chunk of chunks) {
      if (chunk.text) yield chunk.text;
    }
  })();
}

export async function callToolWithGemini({ system, prompt, tools }: ToolRequest): Promise<ToolCall> {
  const response = await createClient().models.generateContent({
    model: models.gemini,
    contents: prompt,
    config: {
      systemInstruction: system,
      tools: [
        {
          functionDeclarations: tools.map(({ name, description, parameters }) => ({
            name,
            description,
            parametersJsonSchema: parameters,
          })),
        },
      ],
      toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } },
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    },
  });
  const call = response.functionCalls?.[0];
  if (!call?.name) throw new Error('Gemini did not call a tool');
  return { name: call.name, args: call.args };
}

/** True when another provider may still succeed: limit reached, server trouble or no connection. */
export function isGeminiUnavailable(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status === 429 || error.status >= 500;
}
