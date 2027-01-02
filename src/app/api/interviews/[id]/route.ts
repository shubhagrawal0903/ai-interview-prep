import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getInterview, lockInterview, unlockInterview } from "@/lib/db/interviews";
import { MAX_ANSWER_LENGTH } from "@/lib/inputLimits";
import { answerQuestion, finishInterview } from "@/lib/interview/agent";
import { toView } from "@/lib/interview/rules";
import type { InterviewState } from "@/lib/interview/types";
import { isUuid } from "@/lib/utils/isUuid";

export const maxDuration = 120;

interface Context {
  params: Promise<{ id: string }>;
}

const notFound = () => NextResponse.json({ error: "Interview not found" }, { status: 404 });

export async function GET(_request: Request, { params }: Context) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to see your interview." }, { status: 401 });
    }

    const { id } = await params;
    const state = isUuid(id) ? await getInterview(userId, id) : null;
    return state ? NextResponse.json(toView(id, state)) : notFound();
  } catch (error) {
    console.error("Error in load interview API:", error);
    return NextResponse.json({ error: "Failed to load the interview." }, { status: 500 });
  }
}

/**
 * Body { questionNumber, answer } answers the current question, and { finish: true }
 * ends the interview early. Returns the interview with the next question or the report.
 */
export async function POST(request: Request, { params }: Context) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }

    const { id } = await params;
    if (!isUuid(id)) return notFound();

    const { questionNumber, answer, finish } = await request.json();
    const isAnswer = typeof answer === "string" && answer.trim() && answer.length <= MAX_ANSWER_LENGTH;
    if (finish !== true && !isAnswer) {
      return NextResponse.json(
        { error: `The answer must be text of at most ${MAX_ANSWER_LENGTH} characters` },
        { status: 400 }
      );
    }

    const state = await lockInterview(userId, id);
    if (!state) {
      return NextResponse.json({ error: "This question was already answered." }, { status: 409 });
    }

    let next: InterviewState | undefined;
    try {
      if (finish === true) {
        if (!state.turns.some((turn) => turn.rating)) {
          return NextResponse.json({ error: "Answer at least one question first." }, { status: 400 });
        }
        next = await finishInterview(state);
      } else {
        // An old tab may still show an earlier question
        if (questionNumber !== state.turns.length) {
          return NextResponse.json({ error: "This question was already answered." }, { status: 409 });
        }
        next = await answerQuestion(state, answer.trim());
      }
    } finally {
      await unlockInterview(userId, id, next);
    }
    return NextResponse.json(toView(id, next));
  } catch (error) {
    console.error("Error in continue interview API:", error);
    return NextResponse.json(
      { error: "The interviewer did not respond. Your answer is still here, so please try again." },
      { status: 500 }
    );
  }
}
