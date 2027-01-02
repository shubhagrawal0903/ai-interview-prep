# AI Interview Prep

Practice technical interviews on any topic. The app generates questions with Google Gemini, reviews your written answers, and keeps your scores so you can see how you are doing.

**Live demo:** https://ai-interview-prep-seven-chi.vercel.app

![Home page](docs/screenshots/home.jpg)

## Features

- **Questions on any topic:** enter a topic such as React or SQL and get 10 interview questions, with more on request.
- **Feedback on your answers:** Gemini marks each answer as correct enough or not, and explains what to improve.
- **Mock interviews:** paste a job description and talk to an AI interviewer that reads its questions aloud, follows up on your answers and writes a report.
- **Spoken answers:** dictate with the microphone in browsers that support the Web Speech API.
- **Expected answers:** reveal the model answer for any question when you want to compare.
- **Dashboard:** see your past sessions, average score, answers and feedback.
- **Private accounts:** sign in with Clerk. You only ever see your own sessions.
- **Works on mobile:** responsive layout with a bottom navigation bar.

![Practice page](docs/screenshots/practice.jpg)

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| AI | Google Gemini (`gemini-3.5-flash-lite`), with Groq (`openai/gpt-oss-120b`) as automatic fallback. Both reply in JSON that follows a schema |
| AI agent | LangGraph.js with function calling |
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

2. Create a Supabase project and run [`supabase-schema.sql`](supabase-schema.sql), then [`supabase-ai.sql`](supabase-ai.sql) and [`supabase-interviews.sql`](supabase-interviews.sql), in its SQL Editor.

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

## Project structure

```text
src/
  app/
    page.tsx            Home page
    practice/           Practice page
    interview/          Mock interview and its report
    dashboard/          Session history and scores
    api/                generate, feedback, sessions and interviews routes
  components/           Header, cards and dashboard
  lib/
    db/                 Sessions, question cache and daily limits
    ai/                 Gemini and Groq requests with fallback
    interview/          The interview agent, its rules and prompts
    supabaseClient.ts   Server-only Supabase client
  proxy.ts              Login protection for pages
evals/                  Measures how well the AI checks answers
supabase-schema.sql     Sessions table and permissions
supabase-ai.sql         Question cache and daily limits
supabase-interviews.sql Mock interviews
```

## Evals

The Python scripts in [`evals/`](evals) measure how often the AI's verdict matches a reference label, for both models and with the prompt the app uses. See the [latest report](evals/REPORT.md).

## Deploy

Import the repository in Vercel and add the same environment variables for Production. Every push to `main` deploys. After you change a variable, redeploy for it to take effect.
