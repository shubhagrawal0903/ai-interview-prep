"use client";

import React, { use, useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { QuestionDeck } from "@/components/practice/QuestionDeck";
import { TopicStack } from "@/components/practice/TopicStack";
import type { QAPair } from "@/components/practice/types";
import { MAX_TOPIC_LENGTH } from "@/lib/inputLimits";

const SIGNED_OUT_MESSAGE = "You are signed out. Please sign in and try again.";
const SUGGESTED_TOPICS = ["React", "Node.js", "Python", "Data structures", "Behavioral"];

interface PracticePageProps {
  searchParams: Promise<{ topic?: string | string[] }>;
}

export default function PracticePage({ searchParams }: PracticePageProps) {
  // Signing in returns here with the topic that was typed before
  const { topic: linkedTopic } = use(searchParams);
  const { isLoaded, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [topic, setTopic] = useState(
    typeof linkedTopic === "string" ? linkedTopic.slice(0, MAX_TOPIC_LENGTH) : ""
  );
  const [currentTopic, setCurrentTopic] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [qaPairs, setQaPairs] = useState<QAPair[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState("");

  // Refs hold the latest values for handlers that finish after a slow request
  const sessionIdRef = React.useRef("");
  const qaPairsRef = React.useRef<QAPair[]>([]);
  const shownSetIdsRef = React.useRef<string[]>([]);
  const saveQueueRef = React.useRef<Promise<void>>(Promise.resolve());

  const updateQaPairs = (next: QAPair[]) => {
    qaPairsRef.current = next;
    setQaPairs(next);
  };

  // Saves run one at a time, so an older save can never overwrite a newer one
  const queueSave = (id: string, sessionTopic: string, pairs: QAPair[]) => {
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const response = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: id,
            topic: sessionTopic,
            sessionData: pairs.map((qa) => ({
              question: qa.question,
              answer: qa.answer,
              // Only attempted questions carry an answer and feedback
              ...(qa.feedback !== undefined && {
                user_answer: qa.userAnswer,
                ai_feedback: {
                  feedback: qa.feedback,
                  is_correct_enough: qa.is_correct_enough ?? false,
                },
              }),
            })),
          }),
        });

        if (!response.ok) throw new Error(`Sessions API returned ${response.status}`);
        if (sessionIdRef.current === id) setSaveError(null);
      } catch (error) {
        console.error("Failed to save session to database:", error);
        // Each save holds the whole session, so retrying once saves every answer
        if (sessionIdRef.current === id) {
          setSaveError("Your progress could not be saved.");
        }
      }
    });
  };

  // Handle feedback received and save session
  const handleFeedbackReceived = (index: number, userAnswer: string, feedback: string, isCorrectEnough: boolean) => {
    // The user may have started another topic while this feedback was loading
    if (sessionIdRef.current !== sessionId) return;

    const updatedQaPairs = qaPairsRef.current.map((qa, i) =>
      i === index ? { ...qa, userAnswer, feedback, is_correct_enough: isCorrectEnough } : qa
    );
    updateQaPairs(updatedQaPairs);
    queueSave(sessionId, currentTopic, updatedQaPairs);
  };

  const startSession = (id: string) => {
    sessionIdRef.current = id;
    setSessionId(id);
    updateQaPairs([]);
    shownSetIdsRef.current = [];
    setActiveIndex(0);
    setError(null);
    setSaveError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      // Keep the topic, so it is still there after signing in
      const returnUrl = `/practice?topic=${encodeURIComponent(topic)}`;
      openSignIn({ fallbackRedirectUrl: returnUrl, signUpFallbackRedirectUrl: returnUrl });
      return;
    }

    setIsLoading(true);
    setCurrentTopic(topic);

    try {
      // One practice run is one saved session, however many answers it has
      startSession(crypto.randomUUID());

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });

      if (response.status === 401) {
        setError(SIGNED_OUT_MESSAGE);
        return;
      }
      if (response.status === 429) {
        setError((await response.json()).error);
        return;
      }
      if (!response.ok) throw new Error();

      const { setId, questions } = await response.json();
      if (setId) shownSetIdsRef.current = [setId];
      updateQaPairs(questions);
    } catch {
      setError("The questions could not be generated. Wait 10 to 15 seconds and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    setError(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: currentTopic, shownSetIds: shownSetIdsRef.current }),
      });

      if (response.status === 401) {
        setError(SIGNED_OUT_MESSAGE);
        return;
      }
      if (response.status === 429) {
        setError((await response.json()).error);
        return;
      }
      if (!response.ok) throw new Error();

      const { setId, questions } = await response.json();
      // The user may have started another topic while this was loading
      if (sessionIdRef.current !== sessionId) return;
      const firstNewIndex = qaPairsRef.current.length;
      if (setId) shownSetIdsRef.current = [...shownSetIdsRef.current, setId];
      updateQaPairs([...qaPairsRef.current, ...questions]);
      setActiveIndex(firstNewIndex);
    } catch {
      setError("More questions could not be loaded. Wait 10 to 15 seconds and try again.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const errorMessage = error && (
    <p role="alert" className="appear mt-4 text-weak">
      {error}
    </p>
  );

  return (
    <main className="min-h-[calc(100svh-3.5rem)] overflow-x-clip pb-24 md:pb-16">
      {qaPairs.length > 0 ? (
        <section className="mx-auto max-w-3xl px-5 pt-10 sm:pt-14">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h1 className="min-w-0 text-xl font-medium break-words">{currentTopic}</h1>
            <button type="button" onClick={() => startSession("")} className="btn-quiet -mr-3 shrink-0">
              Change topic
            </button>
          </div>
          <QuestionDeck
            sessionId={sessionId}
            qaPairs={qaPairs}
            activeIndex={activeIndex}
            isLoadingMore={isLoadingMore}
            onSelect={setActiveIndex}
            onLoadMore={handleLoadMore}
            onFeedbackReceived={handleFeedbackReceived}
          />
          {errorMessage}
        </section>
      ) : (
        <section className="mx-auto grid max-w-5xl grid-cols-1 items-center gap-x-16 px-5 pt-14 sm:pt-20 lg:min-h-[calc(100svh-10rem)] lg:grid-cols-[1.1fr_1fr] lg:pt-0">
          <form onSubmit={handleSubmit}>
            <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">What do you want to practice?</h1>
            <label htmlFor="topic" className="sr-only">
              Topic
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="React hooks, SQL joins, system design"
              maxLength={MAX_TOPIC_LENGTH}
              className="mt-7 h-13 w-full rounded-lg border border-line bg-card px-4 text-lg placeholder:text-muted focus:border-muted focus:outline-none disabled:opacity-60"
              required
              disabled={isLoading}
            />

            <p className="mt-3 flex flex-wrap items-center gap-x-4 text-muted">
              {SUGGESTED_TOPICS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setTopic(suggestion)}
                  disabled={isLoading}
                  className="min-h-10 cursor-pointer transition-colors hover:text-ink disabled:opacity-60"
                >
                  {suggestion}
                </button>
              ))}
            </p>

            <button type="submit" disabled={isLoading || !isLoaded} className="btn-primary mt-6">
              {isLoading
                ? "Writing your questions…"
                : isLoaded && !isSignedIn
                  ? "Sign in to start"
                  : "Get 10 questions"}
            </button>
            {errorMessage}
          </form>

          <TopicStack topic={topic.trim()} isBusy={isLoading} />
        </section>
      )}

      {/* Fixed, so it is visible whatever part of the page is on screen */}
      {saveError && (
        <div
          role="alert"
          className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-4 rounded-lg border border-line bg-card py-2 pr-2 pl-4 shadow-xl md:bottom-6"
        >
          <p>{saveError}</p>
          <button
            type="button"
            onClick={() => {
              setSaveError(null);
              queueSave(sessionId, currentTopic, qaPairsRef.current);
            }}
            className="btn-primary shrink-0"
          >
            Save again
          </button>
        </div>
      )}
    </main>
  );
}
