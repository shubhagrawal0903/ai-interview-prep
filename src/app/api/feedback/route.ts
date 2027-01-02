import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { streamJson } from "@/lib/ai";
import { embedQuery } from "@/lib/ai/embeddings";
import { createFeedbackRequest, createGroundedFeedbackRequest } from "@/lib/ai/feedbackRequest";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import { searchPassages } from "@/lib/db/documents";
import type { Passage } from "@/lib/documents/types";
import { MAX_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "@/lib/inputLimits";
import { isUuid } from "@/lib/utils/isUuid";

const PASSAGES_PER_REVIEW = 4;

const isTextWithin = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max;

/** Passages from the user's notes that cover the question. Without them the review still works. */
async function findPassages(userId: string, documentId: string, question: string, correctAnswer: string): Promise<Passage[]> {
  try {
    const query = await embedQuery(`${question}\n${correctAnswer}`);
    return await searchPassages(userId, documentId, query, PASSAGES_PER_REVIEW);
  } catch (error) {
    console.error("Could not search the notes:", error);
    return [];
  }
}

/**
 * Streams the review as JSON text while the AI writes it. The browser shows the
 * text as it arrives, and only accepts the review once the JSON is complete.
 */
export async function POST(request: Request) {
  try {
    // Every call spends AI quota, so only signed-in users may make one
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to get feedback." }, { status: 401 });
    }

    // documentId is set when the question comes from the user's notes
    const { question, correctAnswer, userAnswer, documentId } = await request.json();

    if (!question || !correctAnswer || !userAnswer) {
      return NextResponse.json(
        { error: "Missing required fields (question, correctAnswer, userAnswer)" },
        { status: 400 }
      );
    }
    if (
      !isTextWithin(question, MAX_QUESTION_LENGTH) ||
      !isTextWithin(correctAnswer, MAX_ANSWER_LENGTH) ||
      !isTextWithin(userAnswer, MAX_ANSWER_LENGTH)
    ) {
      return NextResponse.json({ error: "A field is not text or is too long" }, { status: 400 });
    }

    if (!(await spendAiQuota(userId, "feedback"))) {
      return NextResponse.json({ error: DAILY_LIMIT_MESSAGE }, { status: 429 });
    }

    const input = { question, correctAnswer, userAnswer };
    const passages = isUuid(documentId) ? await findPassages(userId, documentId, question, correctAnswer) : [];
    const feedbackRequest =
      passages.length > 0 ? createGroundedFeedbackRequest(input, passages) : createFeedbackRequest(input);
    const pieces = await streamJson(feedbackRequest).catch(async (error) => {
      await refundAiQuota(userId, "feedback");
      throw error;
    });

    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await pieces.next();
          if (done) controller.close();
          else controller.enqueue(encoder.encode(value));
        } catch (error) {
          // The reply is cut off here, so the browser sees incomplete JSON and rejects it
          console.error("Feedback stream failed:", error);
          controller.error(error);
        }
      },
      async cancel() {
        await pieces.return(undefined);
      },
    });

    return new Response(body, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform" },
    });
  } catch (error) {
    // Never invent a verdict here: it would be saved and counted in the score
    console.error("Error in feedback API:", error);
    return NextResponse.json(
      { error: "Failed to get feedback. Please try again." },
      { status: 500 }
    );
  }
}
