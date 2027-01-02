'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_TARGET_LENGTH } from '@/lib/inputLimits';
import { LEVELS, type Level } from '@/lib/interview/types';

export default function StartInterviewPage() {
  const router = useRouter();
  const [target, setTarget] = useState('');
  const [level, setLevel] = useState<Level>('Junior');
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsStarting(true);
    setError(null);

    try {
      const response = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, level }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error);
        setIsStarting(false);
        return;
      }
      // Stay in the starting state until the next page is shown
      router.push(`/interview/${data.id}`);
    } catch {
      setError('The interview could not start. Please try again.');
      setIsStarting(false);
    }
  };

  return (
    <main className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-2xl px-5 pt-14 pb-28 sm:pt-20 md:pb-16">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Mock interview</h1>
      <p className="mt-4 text-lg text-muted">
        The interviewer asks up to eight questions and decides what to ask next from your answers. You get a
        report at the end. It takes about 15 minutes.
      </p>

      <form onSubmit={handleSubmit} className="mt-10">
        <label htmlFor="target" className="font-medium">
          Topic, role or job description
        </label>
        <textarea
          id="target"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Frontend developer with React, or paste a whole job description"
          maxLength={MAX_TARGET_LENGTH}
          rows={5}
          required
          disabled={isStarting}
          className="mt-2 w-full resize-y rounded-lg border border-line bg-card p-4 leading-relaxed placeholder:text-muted focus:border-muted focus:outline-none disabled:opacity-60"
        />

        <fieldset disabled={isStarting} className="mt-6">
          <legend className="font-medium">Level</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEVELS.map((option) => (
              <label
                key={option}
                className="flex min-h-11 cursor-pointer items-center rounded-lg border border-line px-4 text-muted transition-colors hover:text-ink has-checked:border-ink has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="level"
                  value={option}
                  checked={level === option}
                  onChange={() => setLevel(option)}
                  className="sr-only"
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={isStarting || !target.trim()} className="btn-primary mt-8">
          {isStarting ? 'Preparing your interview…' : 'Start interview'}
        </button>
        {error && (
          <p role="alert" className="appear mt-4 text-weak">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
