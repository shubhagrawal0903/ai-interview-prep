import 'server-only';
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { z } from 'zod';
import { callTool, generateJson } from '@/lib/ai';
import { DECIDE_RULES, PLAN_RULES, REPORT_RULES, describeInterview } from './prompts';
import { MAX_QUESTIONS, PLANNED_TOPICS, getAllowedActions, isWaitingForAnswer } from './rules';
import { RATINGS, type InterviewState, type Level, type Rating, type Report, type Turn } from './types';

const MAX_ATTEMPTS = 2;

const text = z.string().trim().min(1);

const Plan = z.strictObject({
  topics: z.array(text).min(2),
  first_question: text,
});

const ReportReply = z.strictObject({
  summary: text,
  strengths: z.array(text),
  improvements: z.array(text),
  study_next: z.array(text),
});

const review = {
  answer_rating: z.enum(RATINGS).describe('Your rating of the last answer'),
  answer_note: text.describe('One private sentence on what was right, wrong or missing'),
};

/** What a checked tool call can hold. Only a question about a new topic names the topic. */
interface ToolArgs {
  answer_rating: Rating;
  answer_note: string;
  question?: string;
  topic?: string;
}

/** The tools for this turn. Actions that would break a limit are not offered at all. */
function getTools(state: InterviewState) {
  const { canFollowUp, nextTopics, canFinish } = getAllowedActions(state);
  return [
    canFollowUp && {
      name: 'ask_follow_up',
      description: 'Ask another question about the same topic, based on the last answer',
      args: z.strictObject({ ...review, question: text }),
    },
    nextTopics.length > 0 && {
      name: 'ask_next_topic',
      description: 'Move on and ask the first question about another planned topic',
      args: z.strictObject({ ...review, topic: z.enum(nextTopics), question: text }),
    },
    canFinish && {
      name: 'finish_interview',
      description: 'End the interview, because you can judge the candidate now',
      args: z.strictObject(review),
    },
  ].filter((tool) => tool !== false);
}

/** JSON Schema without the "$schema" line, which the AI providers do not accept. */
function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const jsonSchema: Record<string, unknown> = z.toJSONSchema(schema);
  delete jsonSchema.$schema;
  return jsonSchema;
}

/** AI replies can break the rules now and then, so ask once more before giving up. */
async function withRetry<T>(ask: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask();
    } catch (error) {
      const isBadReply = error instanceof z.ZodError || error instanceof SyntaxError;
      if (!isBadReply || attempt === MAX_ATTEMPTS) throw error;
      console.warn('The AI reply did not follow the rules:', error);
    }
  }
}

const askForJson = <T>(name: string, system: string, prompt: string, schema: z.ZodType<T>) =>
  withRetry(async () =>
    schema.parse(JSON.parse(await generateJson({ name, system, prompt, schema: toJsonSchema(schema) })))
  );

const GraphState = Annotation.Root({
  target: Annotation<string>,
  level: Annotation<Level>,
  topics: Annotation<string[]>,
  turns: Annotation<Turn[]>,
  report: Annotation<Report | null>,
});

/** First run: chooses the topics and asks the opening question. */
async function plan(state: InterviewState) {
  const { target, level } = state;
  const reply = await askForJson('plan', PLAN_RULES, JSON.stringify({ target, level }), Plan);
  const topics = [...new Set(reply.topics)].slice(0, PLANNED_TOPICS);
  return { topics, turns: [{ topic: topics[0], question: reply.first_question, isFollowUp: false }] };
}

/** After each answer: rates it and lets the AI pick what happens next. */
async function decide(state: InterviewState) {
  const tools = getTools(state);
  const last = state.turns[state.turns.length - 1];

  const turns = await withRetry(async (): Promise<Turn[]> => {
    const call = await callTool({
      system: DECIDE_RULES,
      prompt: describeInterview(state, { questions_left: MAX_QUESTIONS - state.turns.length }),
      tools: tools.map(({ name, description, args }) => ({
        name,
        description,
        parameters: toJsonSchema(args),
      })),
    });
    const tool = tools.find(({ name }) => name === call.name);
    if (!tool) throw new SyntaxError(`The AI called an unknown tool: ${call.name}`);
    const { answer_rating: rating, answer_note: note, question, topic }: ToolArgs = tool.args.parse(call.args);

    const reviewed = [...state.turns.slice(0, -1), { ...last, rating, note }];
    if (!question) return reviewed;
    return [...reviewed, { topic: topic ?? last.topic, question, isFollowUp: !topic }];
  });

  return { turns };
}

async function writeReport(state: InterviewState) {
  return { report: await askForJson('report', REPORT_RULES, describeInterview(state), ReportReply) };
}

/** Where a run starts: no questions yet, a new answer to review, or nothing left to ask. */
function chooseEntry({ turns }: InterviewState) {
  if (turns.length === 0) return 'plan';
  return turns[turns.length - 1].rating ? 'write_report' : 'decide';
}

const graph = new StateGraph(GraphState)
  .addNode('plan', plan)
  .addNode('decide', decide)
  .addNode('write_report', writeReport)
  .addConditionalEdges(START, chooseEntry, ['plan', 'decide', 'write_report'])
  .addEdge('plan', END)
  // Each run ends at the next question, and the candidate's answer starts a new one
  .addConditionalEdges('decide', (state) => (isWaitingForAnswer(state) ? END : 'write_report'), [
    END,
    'write_report',
  ])
  .addEdge('write_report', END)
  .compile();

export const startInterview = (target: string, level: Level): Promise<InterviewState> =>
  graph.invoke({ target, level, topics: [], turns: [], report: null });

export function answerQuestion(state: InterviewState, answer: string): Promise<InterviewState> {
  const turns = state.turns.map((turn, i) => (i === state.turns.length - 1 ? { ...turn, answer } : turn));
  return graph.invoke({ ...state, turns });
}

/** Ends the interview at the candidate's request and leaves out the unanswered question. */
export const finishInterview = (state: InterviewState): Promise<InterviewState> =>
  graph.invoke({ ...state, turns: state.turns.filter((turn) => turn.rating) });
