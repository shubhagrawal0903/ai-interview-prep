'use client';

import { useEffect, useId, useState } from 'react';
import { DictationStatus, MicButton } from '@/components/speech/Dictation';
import { useDictatedText } from '@/hooks/useDictatedText';
import { useSpeechOutput } from '@/hooks/useSpeechOutput';
import { MAX_ANSWER_LENGTH } from '@/lib/inputLimits';
import type { InterviewView } from '@/lib/interview/types';

interface InterviewRoomProps {
  interview: InterviewView;
  isThinking: boolean;
  error: string | null;
  /** Resolves to true once the interviewer has taken the answer. */
  onAnswer: (answer: string) => Promise<boolean>;
  onFinish: () => void;
}

export function InterviewRoom({ interview, isThinking, error, onAnswer, onFinish }: InterviewRoomProps) {
  const answerId = useId();
  const { text, setText, hasText, speech, finish } = useDictatedText(MAX_ANSWER_LENGTH);
  const { isSupported: canSpeak, isSpeaking, speak, stop } = useSpeechOutput();
  const [isSoundOn, setIsSoundOn] = useState(true);

  const number = interview.turns.length;
  const current = interview.turns[number - 1];
  const earlier = interview.turns.slice(0, -1);

  // Read each new question aloud
  useEffect(() => {
    if (isSoundOn) speak(current.question);
  }, [current.question, isSoundOn, speak]);

  const toggleSound = () => {
    if (isSoundOn) stop();
    setIsSoundOn(!isSoundOn);
  };

  const submit = async () => {
    stop();
    if (await onAnswer(finish())) setText('');
  };

  const end = () => {
    stop();
    speech.abort();
    onFinish();
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4 text-muted">
        <p className="tabular-nums">
          Question {number} <span className="text-sm">(up to {interview.maxQuestions})</span>
        </p>
        <div className="-mr-3 flex">
          {canSpeak && (
            <button type="button" onClick={toggleSound} aria-pressed={isSoundOn} className="btn-quiet">
              {isSoundOn ? 'Sound on' : 'Sound off'}
            </button>
          )}
          {earlier.length > 0 && (
            <button type="button" onClick={end} disabled={isThinking} className="btn-quiet">
              End interview
            </button>
          )}
        </div>
      </div>

      <section key={number} className="appear mt-6" aria-live="polite">
        <p className="text-sm text-muted">{current.isFollowUp ? `${current.topic}, follow-up` : current.topic}</p>
        <h2 className="mt-2 text-2xl leading-snug font-medium text-pretty break-words sm:text-3xl">{current.question}</h2>
      </section>
      {canSpeak && (
        <button
          type="button"
          onClick={() => (isSpeaking ? stop() : speak(current.question))}
          className="btn-quiet mt-2 -ml-3"
        >
          {isSpeaking ? 'Stop reading' : 'Read it again'}
        </button>
      )}

      <label htmlFor={answerId} className="sr-only">
        Your answer
      </label>
      <textarea
        id={answerId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Answer as you would in a real interview. If you do not know, say so."
        maxLength={MAX_ANSWER_LENGTH}
        rows={7}
        disabled={isThinking}
        className="mt-4 w-full resize-y rounded-lg border border-line bg-card p-4 leading-relaxed placeholder:text-muted focus:border-muted focus:outline-none disabled:opacity-60"
      />
      <DictationStatus speech={speech} />

      <div className="mt-4 flex flex-wrap gap-1">
        <button type="button" onClick={submit} disabled={isThinking || !hasText} className="btn-primary">
          {isThinking ? 'The interviewer is thinking…' : 'Send answer'}
        </button>
        {/* Otherwise the microphone would hear the question */}
        <MicButton speech={speech} disabled={isThinking} onStart={stop} />
      </div>
      {error && (
        <p role="alert" className="appear mt-4 text-weak">
          {error}
        </p>
      )}

      {earlier.length > 0 && (
        <details className="mt-14 border-t border-line pt-4">
          <summary className="cursor-pointer py-2 text-muted hover:text-ink">Earlier questions</summary>
          <ol className="mt-3 space-y-6">
            {earlier.map((turn, index) => (
              <li key={index} className="break-words">
                <p className="font-medium">{turn.question}</p>
                <p className="mt-1.5 whitespace-pre-wrap text-muted">{turn.answer}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
