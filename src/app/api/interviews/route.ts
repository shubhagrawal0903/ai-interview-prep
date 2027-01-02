import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import { createInterview, listInterviews } from "@/lib/db/interviews";
import { MAX_TARGET_LENGTH } from "@/lib/inputLimits";
import { startInterview } from "@/lib/interview/agent";
import { LEVELS } from "@/lib/interview/types";

export const maxDuration = 120;

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to see your interviews." }, { status: 401 });
    }
    return NextResponse.json({ interviews: await listInterviews(userId) });
  } catch (error) {
    console.error("Error in list interviews API:", error);
    return NextResponse.json({ error: "Failed to load interviews." }, { status: 500 });
  }
}

/** Starts an interview and returns its ID. */
export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to start an interview." }, { status: 401 });
    }

    const { target, level } = await request.json();
    if (typeof target !== "string" || !target.trim() || target.length > MAX_TARGET_LENGTH) {
      return NextResponse.json(
        { error: `The topic or job description must be text of at most ${MAX_TARGET_LENGTH} characters` },
        { status: 400 }
      );
    }
    if (!LEVELS.includes(level)) {
      return NextResponse.json({ error: "Unknown level" }, { status: 400 });
    }

    if (!(await spendAiQuota(userId, "interview"))) {
      return NextResponse.json({ error: DAILY_LIMIT_MESSAGE }, { status: 429 });
    }

    try {
      const state = await startInterview(target.trim(), level);
      return NextResponse.json({ id: await createInterview(userId, state) });
    } catch (error) {
      await refundAiQuota(userId, "interview");
      throw error;
    }
  } catch (error) {
    console.error("Error in start interview API:", error);
    return NextResponse.json(
      { error: "The interview could not start. Please try again." },
      { status: 500 }
    );
  }
}
