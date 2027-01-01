# AI Interview Prep

Practice technical interviews on any topic. The app generates questions with Google Gemini, reviews your written answers, and keeps your scores so you can see how you are doing.

**Live demo:** https://ai-interview-prep-seven-chi.vercel.app

![Home page](docs/screenshots/home.jpg)

## Features

- **Questions on any topic:** enter a topic such as React or SQL and get 10 interview questions, with more on request.
- **Feedback on your answers:** Gemini marks each answer as correct enough or not, and explains what to improve.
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
| AI | Google Gemini (`gemini-2.5-flash`) |
| Authentication | Clerk |
| Database | Supabase (PostgreSQL) |
| 3D background | Three.js, postprocessing |
| Hosting and CI | Vercel, GitHub Actions |

## How it works

1. You sign in and enter a topic. `POST /api/generate` asks Gemini for questions and answers.
2. You write an answer. `POST /api/feedback` asks Gemini to review it against the expected answer.
3. After each review, `POST /api/sessions` saves the whole practice run as one session.
4. The dashboard loads your sessions from `GET /api/sessions`. The score is the share of attempted questions you got right.

Every API route requires a signed-in user. The browser never talks to Supabase: only the server does, with a secret key, and it filters every query by the Clerk user ID. Row Level Security is on with no policies, so the public Supabase key cannot read or write sessions.

## Run it locally

You need Node.js 20.9 or later, and free accounts for [Clerk](https://clerk.com), [Supabase](https://supabase.com) and [Google AI Studio](https://aistudio.google.com).

1. Clone the repository and install the packages:

   ```bash
   git clone https://github.com/shubhagrawal0903/ai-interview-prep.git
   cd ai-interview-prep
   npm install
   ```

2. Create a Supabase project and run [`supabase-schema.sql`](supabase-schema.sql) in its SQL Editor.

3. Create a `.env.local` file in the project root:

   ```env
   GOOGLE_API_KEY=
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   NEXT_PUBLIC_SUPABASE_URL=
   SUPABASE_SECRET_KEY=
   ```

   | Variable | Where to find it |
   | --- | --- |
   | `GOOGLE_API_KEY` | Google AI Studio, API keys |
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
    dashboard/          Session history and scores
    api/                generate, feedback and sessions routes
  components/           Dashboard and background components
  lib/
    db/                 Saves and loads sessions
    supabaseClient.ts   Server-only Supabase client
  proxy.ts              Login protection for pages
supabase-schema.sql     Database table and permissions
```

## Deploy

Import the repository in Vercel and add the same five environment variables for Production. Every push to `main` deploys. After you change a variable, redeploy for it to take effect.
