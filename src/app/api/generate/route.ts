import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { generateJson } from "@/lib/ai";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import {
  getPracticedQuestions,
  getQuestionSets,
  saveQuestionSet,
  type Question,
  type QuestionSet,
} from "@/lib/db/questionCache";
import { MAX_TOPIC_LENGTH } from "@/lib/inputLimits";

/** Enough to avoid repeats without making the prompt long. */
const MAX_QUESTIONS_TO_AVOID = 60;

const QUESTIONS_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
        },
        required: ["question", "answer"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

async function generateQuestions(topic: string, avoid: string[]): Promise<Question[]> {
  const prompt = `
You are an expert ${topic} interviewer.
Generate 10 technical interview questions related to ${topic}.
For each question, provide a concise, accurate answer. Use plain text without markdown.
${avoid.length > 0 ? `Do not repeat or rephrase any of these questions:\n${avoid.map((q) => `- ${q}`).join("\n")}` : ""}
  `;

  const reply = await generateJson({ name: "questions", prompt, schema: QUESTIONS_SCHEMA });
  const { questions }: { questions: Question[] } = JSON.parse(reply);
  if (!Array.isArray(questions) || questions.length === 0 || !questions.every((q) => q.question && q.answer)) {
    throw new Error("AI questions have an unexpected shape");
  }
  return questions;
}

/** Saved sets for the topic, and the first one that is new to this user. */
async function readCache(userId: string, topic: string, shownSetIds: string[]) {
  const [sets, practiced] = await Promise.all([
    getQuestionSets(topic),
    getPracticedQuestions(userId, topic),
  ]);
  const unseen = sets.find(
    (set) => !shownSetIds.includes(set.id) && !set.questions.some((q) => practiced.has(q.question))
  );
  return { sets, unseen };
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to generate questions." }, { status: 401 });
    }

    // shownSetIds: sets already on screen, so "Load more" brings different ones
    const { topic, shownSetIds = [] } = await request.json();

    if (typeof topic !== "string" || !topic.trim() || topic.length > MAX_TOPIC_LENGTH) {
      return NextResponse.json(
        { error: `Topic must be text of at most ${MAX_TOPIC_LENGTH} characters` },
        { status: 400 }
      );
    }
    if (!Array.isArray(shownSetIds)) {
      return NextResponse.json({ error: "shownSetIds must be a list" }, { status: 400 });
    }

    // The cache only saves time and quota, so carry on without it if it fails
    let sets: QuestionSet[] = [];
    try {
      const cached = await readCache(userId, topic, shownSetIds);
      if (cached.unseen) {
        return NextResponse.json({ setId: cached.unseen.id, questions: cached.unseen.questions });
      }
      sets = cached.sets;
    } catch (error) {
      console.error("Could not read the question cache:", error);
    }

    // Saved sets are free; only a new one counts towards the daily limit
    if (!(await spendAiQuota(userId, "generate"))) {
      return NextResponse.json({ error: DAILY_LIMIT_MESSAGE }, { status: 429 });
    }

    // Other users will get this set too, so the prompt holds no text from this request but the topic
    const avoid = sets.flatMap((set) => set.questions.map((q) => q.question)).slice(-MAX_QUESTIONS_TO_AVOID);
    const questions = await generateQuestions(topic, avoid).catch(async (error) => {
      await refundAiQuota(userId, "generate");
      throw error;
    });

    let setId: string | null = null;
    try {
      setId = await saveQuestionSet(topic, questions);
    } catch (error) {
      console.error("Could not save the question set:", error);
    }
    return NextResponse.json({ setId, questions });
  } catch (error) {
    console.error("Error in generate API:", error);
    return NextResponse.json(
      { error: "Failed to generate questions. Please try again." },
      { status: 500 }
    );
  }
}
