import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { streamJson } from "@/lib/ai";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import { MAX_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "@/lib/inputLimits";

// The AI writes the properties in this order, so the verdict arrives first
const FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    is_correct_enough: { type: "boolean" },
    feedback: { type: "string" },
  },
  required: ["is_correct_enough", "feedback"],
  additionalProperties: false,
};

const isTextWithin = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max;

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

    const { question, correctAnswer, userAnswer } = await request.json();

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

    const prompt = `
You are an expert technical interviewer evaluating answers.

Question: ${question}

Correct Answer: ${correctAnswer}

User's Answer: ${userAnswer}

Task: Evaluate if the user's answer is sufficiently correct and provide constructive feedback.

Rules:
1. Consider the answer "correct enough" if it captures the key concepts, even if wording differs
2. Point out what they got right
3. Suggest specific improvements
4. Be encouraging and constructive
5. The answer may have been dictated, so ignore spelling, punctuation and technical terms that were misheard as similar-sounding words

Give the verdict (is_correct_enough) first, then the feedback as plain text without markdown.
    `;

    const pieces = await streamJson({ name: "feedback", prompt, schema: FEEDBACK_SCHEMA }).catch(
      async (error) => {
        await refundAiQuota(userId, "feedback");
        throw error;
      }
    );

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
