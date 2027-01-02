"use client";

import React, { use, useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { QuestionDeck } from "@/components/practice/QuestionDeck";
import { TopicStack } from "@/components/practice/TopicStack";
import type { QAPair } from "@/components/practice/types";
import type { Feedback } from "@/lib/feedback";
import { MAX_TOPIC_LENGTH } from "@/lib/inputLimits";

const SIGNED_OUT_MESSAGE = "You are signed out. Please sign in and try again.";
const SUGGESTED_TOPICS = ["React", "Node.js", "Python", "Data structures", "Behavioral"];

interface PracticePageProps {
  searchParams: Promise<Record<"topic" | "document" | "name", string | string[] | undefined>>;
}

const toText = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

export default function PracticePage({ searchParams }: PracticePageProps) {
  // Signing in returns here with the topic that was typed before. The notes page links
  // here with a document, and the topic is then an optional focus within it.
  const params = use(searchParams);
  const documentId = toText(params.document);
  const documentName = toText(params.name) || "Your notes";
  const { isLoaded, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [topic, setTopic] = useState(toText(params.topic).slice(0, MAX_TOPIC_LENGTH));
  /** The topic of the questions on screen. `topic` may already hold the next one. */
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

  const title = documentId ? [documentName, currentTopic].filter(Boolean).join(": ") : currentTopic;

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
              page: qa.page,
              // Only attempted questions carry an answer and feedback
              ...(qa.feedback !== undefined && {
                user_answer: qa.userAnswer,
                ai_feedback: {
                  feedback: qa.feedback,
                  is_correct_enough: qa.is_correct_enough ?? false,
                  pages: qa.pages,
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
  const handleFeedbackReceived = (index: number, userAnswer: string, feedback: Feedback) => {
    // The user may have started another topic while this feedback was loading
    if (sessionIdRef.current !== sessionId) return;

    const updatedQaPairs = qaPairsRef.current.map((qa, i) =>
      i === index ? { ...qa, userAnswer, ...feedback } : qa
    );
    updateQaPairs(updatedQaPairs);
    queueSave(sessionId, title, updatedQaPairs);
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

  /** Asks for a set of questions that are not on screen yet. Shows the error and returns null if it fails. */
  const requestQuestions = async (requestedTopic: string): Promise<{ setId?: string; questions: QAPair[] } | null> => {
    const response = await fetch(documentId ? `/api/documents/${documentId}/questions` : "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        documentId
          ? { focus: requestedTopic, alreadyAsked: qaPairsRef.current.map((qa) => qa.question) }
          : { topic: requestedTopic, shownSetIds: shownSetIdsRef.current }
      ),
    });

    if (response.ok) return response.json();
    if (response.status >= 500) throw new Error();
    setError(response.status === 401 ? SIGNED_OUT_MESSAGE : (await response.json()).error);
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      // Keep what was chosen, so it is still there after signing in
      const query = new URLSearchParams({ topic, ...(documentId && { document: documentId, name: documentName }) });
      const returnUrl = `/practice?${query}`;
      openSignIn({ fallbackRedirectUrl: returnUrl, signUpFallbackRedirectUrl: returnUrl });
      return;
    }

    setIsLoading(true);
    setCurrentTopic(topic);

    try {
      // One practice run is one saved session, however many answers it has
      startSession(crypto.randomUUID());

      const result = await requestQuestions(topic);
      if (!result) return;
      if (result.setId) shownSetIdsRef.current = [result.setId];
      updateQaPairs(result.questions);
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
      const result = await requestQuestions(currentTopic);
      if (!result) return;
      // The user may have started another topic while this was loading
      if (sessionIdRef.current !== sessionId) return;
      const firstNewIndex = qaPairsRef.current.length;
      if (result.setId) shownSetIdsRef.current = [...shownSetIdsRef.current, result.setId];
      updateQaPairs([...qaPairsRef.current, ...result.questions]);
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
            <h1 className="min-w-0 text-xl font-medium break-words">{title}</h1>
            <button type="button" onClick={() => startSession("")} className="btn-quiet -mr-3 shrink-0">
              {documentId ? "Change focus" : "Change topic"}
            </button>
          </div>
          <QuestionDeck
            sessionId={sessionId}
            documentId={documentId}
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
            <h1 className="text-3xl font-medium tracking-tight break-words sm:text-4xl">
              {documentId ? `Practice from ${documentName}` : "What do you want to practice?"}
            </h1>
            <label htmlFor="topic" className="sr-only">
              {documentId ? "Focus (optional)" : "Topic"}
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={documentId ? "A part to focus on, or leave empty for everything" : "React hooks, SQL joins, system design"}
              maxLength={MAX_TOPIC_LENGTH}
              className="mt-7 h-13 w-full rounded-lg border border-line bg-card px-4 text-lg placeholder:text-muted focus:border-muted focus:outline-none disabled:opacity-60"
              required={!documentId}
              disabled={isLoading}
            />

            {!documentId && (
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
            )}

            <button type="submit" disabled={isLoading || !isLoaded} className="btn-primary mt-6">
              {isLoading
                ? "Writing your questions…"
                : isLoaded && !isSignedIn
                  ? "Sign in to start"
                  : documentId
                    ? "Get questions"
                    : "Get 10 questions"}
            </button>
            {errorMessage}
          </form>

          <TopicStack topic={topic.trim() || (documentId && documentName)} isBusy={isLoading} />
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
              queueSave(sessionId, title, qaPairsRef.current);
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
