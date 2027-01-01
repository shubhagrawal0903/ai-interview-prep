import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { MAX_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "@/lib/inputLimits";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || "");

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Parses the model's reply, and throws if it is not the JSON we asked for. */
function parseFeedback(text: string): { feedback: string; is_correct_enough: boolean } {
  const json = text.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  const { feedback, is_correct_enough } = JSON.parse(json);

  if (typeof feedback !== "string" || !feedback || typeof is_correct_enough !== "boolean") {
    throw new Error("AI feedback has an unexpected shape");
  }
  return { feedback, is_correct_enough };
}

export async function POST(request: Request) {
  try {
    // Every call spends Gemini quota, so only signed-in users may make one
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to get feedback." }, { status: 401 });
    }

    const body = await request.json();
    const { question, correctAnswer, userAnswer } = body;

    if (!question || !correctAnswer || !userAnswer) {
      return NextResponse.json(
        { error: "Missing required fields (question, correctAnswer, userAnswer)" },
        { status: 400 }
      );
    }

    const isTextWithin = (value: unknown, max: number) =>
      typeof value === "string" && value.length <= max;
    if (
      !isTextWithin(question, MAX_QUESTION_LENGTH) ||
      !isTextWithin(correctAnswer, MAX_ANSWER_LENGTH) ||
      !isTextWithin(userAnswer, MAX_ANSWER_LENGTH)
    ) {
      return NextResponse.json({ error: "A field is not text or is too long" }, { status: 400 });
    }
    
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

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

CRITICAL: Respond ONLY with valid JSON in this exact format (no extra text, no markdown):
{"is_correct_enough": true, "feedback": "Your detailed feedback here"}

or

{"is_correct_enough": false, "feedback": "Your detailed feedback here"}
    `;

    const MAX_RETRIES = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        return NextResponse.json(parseFeedback(result.response.text()));
      } catch (error) {
        const isOverloaded = error instanceof Error && error.message.includes("503");
        if (!isOverloaded || attempt === MAX_RETRIES) throw error;
        await sleep(Math.random() * 1000 + 1000);
      }
    }
  } catch (error) {
    // Never invent a verdict here: it would be saved and counted in the score
    console.error("Error in feedback API:", error);
    return NextResponse.json(
      { error: "Failed to get feedback. Please try again." },
      { status: 500 }
    );
  }
}
