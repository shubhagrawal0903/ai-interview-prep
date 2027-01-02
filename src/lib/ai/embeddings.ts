import 'server-only';
import { ApiError, GoogleGenAI } from '@google/genai';
import models from './models.json';

/** Must match the vector column in supabase-documents.sql. */
const DIMENSIONS = 768;
const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 8000;

async function embedBatch(texts: string[], taskType: string): Promise<number[][]> {
  const client = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });

  for (let attempt = 1; ; attempt++) {
    try {
      const { embeddings } = await client.models.embedContent({
        model: models.embedding,
        contents: texts,
        config: { outputDimensionality: DIMENSIONS, taskType },
      });
      const vectors = embeddings?.map(({ values }) => values ?? []) ?? [];
      if (vectors.length !== texts.length || vectors.some((vector) => vector.length !== DIMENSIONS)) {
        throw new Error('The embedding reply does not match the request');
      }
      return vectors;
    } catch (error) {
      const isBusy = error instanceof ApiError && (error.status === 429 || error.status >= 500);
      if (!isBusy || attempt === MAX_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
    }
  }
}

/** Turns passages into vectors, in the same order. */
export async function embedPassages(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    vectors.push(...(await embedBatch(texts.slice(i, i + BATCH_SIZE), 'RETRIEVAL_DOCUMENT')));
  }
  return vectors;
}

/** Turns a search into a vector that can be compared with the passages. */
export async function embedQuery(text: string): Promise<number[]> {
  return (await embedBatch([text], 'RETRIEVAL_QUERY'))[0];
}
