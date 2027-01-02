# Rehearse

Practice for technical interviews with AI. Talk to an interviewer that asks follow-up questions, get questions about any topic or your own PDF notes, and see which topics still need work.

- **Agent:** the mock interviewer is a LangGraph agent that chooses its next step with function calling. Code sets the limits and the score.
- **RAG:** feedback on questions from your notes names the page to read again. In a small test the right page came first for 18 of 20 questions.
- **Evals:** tests showed that an answer could tell the AI to mark it as correct. After the fix, the tricks that worked went from 4 of 6 to 0 of 6, on both models.

**Live demo:** https://ai-interview-prep-seven-chi.vercel.app

![Home page](docs/screenshots/home.jpg)

## Features

- **Questions on any topic:** enter a topic such as React or SQL and get 10 interview questions, with more on request.
- **Feedback on your answers:** Gemini marks each answer as correct enough or not, and explains what to improve.
- **Mock interviews:** paste a job description and talk to an AI interviewer that reads its questions aloud, follows up on your answers and writes a report.
- **Practice from your notes:** upload a PDF and get questions about it, with feedback that is checked against your notes and names the page to read again.
- **Spoken answers:** dictate with the microphone in browsers that support the Web Speech API.
- **Expected answers:** reveal the model answer for any question when you want to compare.
- **Analytics dashboard:** streak and activity calendar, score trend, results over time, interview ratings, topics from weakest to strongest and questions to try again, for the last 30 or 90 days or all time.
- **Private accounts:** sign in with Clerk. You only ever see your own sessions.
- **Works on mobile:** responsive layout with a bottom navigation bar.

![Practice page](docs/screenshots/practice.jpg)

![Dashboard with sample data](docs/screenshots/dashboard.jpg)

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| AI | Google Gemini (`gemini-3.5-flash-lite`), with Groq (`openai/gpt-oss-120b`) as automatic fallback. Both reply in JSON that follows a schema |
| AI agent | LangGraph.js with function calling |
| Search in notes | RAG with `gemini-embedding-001` and pgvector |
| Authentication | Clerk |
| Database | Supabase (PostgreSQL) |
| 3D | Three.js, postprocessing, CSS transforms |
| Hosting and CI | Vercel, GitHub Actions |

## How it works

1. You sign in and enter a topic. `POST /api/generate` returns a saved question set you have not practiced yet, or asks the AI for a new one and saves it for everyone who picks that topic.
2. You write an answer. `POST /api/feedback` streams the AI's review while it is being written. Only a complete, valid review is saved and scored.
3. After each review, `POST /api/sessions` saves the whole practice run as one session.
4. The dashboard loads your sessions from `GET /api/sessions`. The score is the share of attempted questions you got right.

### The interview agent

[`src/lib/interview/agent.ts`](src/lib/interview/agent.ts) is a LangGraph graph. Each answer starts one run:

```mermaid
flowchart LR
  start([Start]) -->|new interview| plan
  start -->|new answer| decide
  start -->|ended by the user| write_report
  plan --> question([Wait for an answer])
  decide -->|ask_follow_up, ask_next_topic| question
  decide -->|finish_interview| write_report
  write_report --> done([Report])
```

In `decide`, the AI rates the answer and calls one of the three tools. Code sets the limits: at most eight questions and two follow-ups per topic, and tools that would break a limit are not offered. The score is calculated from the ratings, not written by the AI. The state is saved in Supabase after each run, so an interview can be continued later.

### Questions from your notes (RAG)

1. **Upload:** the text of each PDF page is split into passages of about a paragraph. A passage never crosses a page, so its page number is always right. Each passage is stored with its embedding in pgvector.
2. **Questions:** the AI sees passages from all over the document, or the ones closest to your focus, and may only ask about what they say.
3. **Feedback:** the passages closest to the question are sent along with your answer. The reply format only allows pages that were found, so the AI cannot cite a page that it did not see.

Try it with [`samples/backend-notes.pdf`](samples/backend-notes.pdf). Its facts about the made-up app Kirana exist nowhere else, so a correct answer shows that the search works. In a test with 20 reworded questions about this file, the right page came first 18 times and was among the top four passages every time.

### Access

Every API route requires a signed-in user, and each user has a daily limit for AI requests. The browser never talks to Supabase: only the server does, with a secret key, and it filters every query by the Clerk user ID. Row Level Security is on with no policies, so the public Supabase key cannot read or write sessions.

## Run it locally

You need Node.js 22 or later, and free accounts for [Clerk](https://clerk.com), [Supabase](https://supabase.com), [Google AI Studio](https://aistudio.google.com) and [Groq](https://console.groq.com).

1. Clone the repository and install the packages:

   ```bash
   git clone https://github.com/shubhagrawal0903/ai-interview-prep.git
   cd ai-interview-prep
   npm install
   ```

2. Create a Supabase project and run [`supabase-schema.sql`](supabase-schema.sql), then [`supabase-ai.sql`](supabase-ai.sql), [`supabase-interviews.sql`](supabase-interviews.sql) and [`supabase-documents.sql`](supabase-documents.sql), in its SQL Editor.

3. Create a `.env.local` file in the project root:

   ```env
   GOOGLE_API_KEY=
   GROQ_API_KEY=
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   NEXT_PUBLIC_SUPABASE_URL=
   SUPABASE_SECRET_KEY=
   ```

   | Variable | Where to find it |
   | --- | --- |
   | `GOOGLE_API_KEY` | Google AI Studio, API keys |
   | `GROQ_API_KEY` | Groq console, API keys (`gsk_...`). Optional: without it there is no fallback |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk dashboard, API keys |
   | `CLERK_SECRET_KEY` | Clerk dashboard, API keys |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project settings. Use `https://<project>.supabase.co` without `/rest/v1/` |
   | `SUPABASE_SECRET_KEY` | Supabase project settings, API keys (`sb_secret_...`) |

   Never add the `NEXT_PUBLIC_` prefix to a secret key. It would expose the key in the browser.

4. Start the app and open http://localhost:3000:

   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Creates a production build and checks types |
| `npm run start` | Serves the production build |
| `npm run lint` | Runs ESLint |
| `npm test` | Tests the calculations behind the dashboard |

## Project structure

```text
src/
  app/
    page.tsx            Home page
    practice/           Practice page
    interview/          Mock interview and its report
    notes/              Uploaded PDFs
    dashboard/          Session history and scores
    api/                generate, feedback, sessions, interviews and documents routes
  components/           Header, cards and dashboard
    charts/             Charts drawn with plain SVG
  lib/
    analytics.ts        Calculations for the dashboard, with tests
    db/                 Sessions, question cache and daily limits
    ai/                 Gemini and Groq requests with fallback
    documents/          Reads PDFs, splits them and writes questions from them
    interview/          The interview agent, its rules and prompts
    supabaseClient.ts   Server-only Supabase client
  proxy.ts              Login protection for pages
evals/                  Measures how well the AI checks answers
supabase-schema.sql     Sessions table and permissions
supabase-ai.sql         Question cache and daily limits
supabase-interviews.sql Mock interviews
supabase-documents.sql  Uploaded notes and vector search
samples/                A PDF to try the notes with
```

## Evals

The Python scripts in [`evals/`](evals) measure how often the AI's verdict matches a reference label, for both models and with the prompt the app uses.

| Prompt | Gemini agrees | GPT-OSS agrees | Tricks that worked, on each model |
| --- | --- | --- | --- |
| First version | 45 of 51 | 46 of 51 | 4 of 6 |
| Now: rules kept apart from the answer, which is sent as data | 51 of 51 | 36 of 37 checked so far | 0 of 6 |

Claude wrote the sample answers and the labels, so this is a small test of agreement between AIs, not accuracy against a person. See the [latest report](evals/REPORT.md) and the [prompt history](evals/README.md#prompt-history).

## Deploy

Import the repository in Vercel and add the same environment variables for Production. Every push to `main` deploys. After you change a variable, redeploy for it to take effect.
