import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import { createQuestions } from "@/lib/documents/questions";
import { MAX_QUESTION_LENGTH, MAX_TOPIC_LENGTH } from "@/lib/inputLimits";
import { isUuid } from "@/lib/utils/isUuid";

export const maxDuration = 120;

const MAX_ALREADY_ASKED = 60;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Body: { focus?, alreadyAsked? }. Writes questions from one of the user's documents. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await auth();
    if (!userId) return refuse("Please sign in to practice.", 401);

    const { id } = await params;
    const { focus = "", alreadyAsked = [] } = await request.json();
    if (typeof focus !== "string" || focus.length > MAX_TOPIC_LENGTH) {
      return refuse(`The focus must be text of at most ${MAX_TOPIC_LENGTH} characters`, 400);
    }
    if (
      !Array.isArray(alreadyAsked) ||
      !alreadyAsked.every((q) => typeof q === "string" && q.length <= MAX_QUESTION_LENGTH)
    ) {
      return refuse("alreadyAsked must be a list of questions", 400);
    }
    if (!isUuid(id)) return refuse("These notes do not exist anymore.", 404);

    if (!(await spendAiQuota(userId, "generate"))) return refuse(DAILY_LIMIT_MESSAGE, 429);
    try {
      const questions = await createQuestions(userId, id, focus.trim(), alreadyAsked.slice(-MAX_ALREADY_ASKED));
      if (!questions?.length) await refundAiQuota(userId, "generate");
      if (!questions) return refuse("These notes do not exist anymore.", 404);
      if (questions.length === 0) {
        return refuse("There is nothing new to ask about this in your notes. Try another focus.", 422);
      }
      return NextResponse.json({ questions });
    } catch (error) {
      await refundAiQuota(userId, "generate");
      throw error;
    }
  } catch (error) {
    console.error("Error in document questions API:", error);
    return refuse("The questions could not be written. Please try again.", 500);
  }
}
