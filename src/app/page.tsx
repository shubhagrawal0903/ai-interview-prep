'use client';

import { useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { FeatureCards } from '@/components/FeatureCards';
import { FlipCard } from '@/components/FlipCard';
import { hyperspeedPresets } from '@/components/hyperspeedPresets';

// Dynamically import Hyperspeed to avoid SSR issues
const Hyperspeed = dynamic(() => import('@/components/Hyperspeed'), { ssr: false });

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Hyperspeed listens for the mouse on its own element, which the page content covers. */
function setRoadSpeed(isFast: boolean) {
  document.getElementById('lights')?.dispatchEvent(new MouseEvent(isFast ? 'mousedown' : 'mouseup'));
}

export default function HomePage() {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false
  );

  return (
    <main className="pb-14 md:pb-0">
      {/* Holding the mouse down speeds up the road */}
      <section
        onPointerDown={() => setRoadSpeed(true)}
        onPointerUp={() => setRoadSpeed(false)}
        onPointerLeave={() => setRoadSpeed(false)}
        onPointerCancel={() => setRoadSpeed(false)}
        className="relative flex min-h-[calc(100svh-7rem)] items-center overflow-hidden bg-black select-none md:min-h-[calc(100svh-3.5rem)]"
      >
        <div className="absolute inset-0">
          {!prefersReducedMotion && <Hyperspeed effectOptions={hyperspeedPresets.one} />}
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -bottom-px bg-linear-to-b from-black/60 via-black/10 to-page" />

        <div className="relative mx-auto w-full max-w-5xl px-5 py-14 text-center">
          <h1 className="rise text-5xl leading-none font-semibold tracking-tight sm:text-7xl lg:text-8xl">
            Rehearse
          </h1>
          <p className="rise mx-auto mt-5 max-w-xl text-lg text-balance text-ink/85 [animation-delay:80ms] sm:text-xl">
            Practice for your next interview with AI, and get feedback on every answer.
          </p>
          <div className="rise mt-10 [animation-delay:160ms] sm:mt-14">
            <FeatureCards />
          </div>
          <div className="rise mt-10 flex flex-col justify-center gap-3 [animation-delay:240ms] sm:mt-12 sm:flex-row">
            <Link href="/practice" className="btn-primary min-h-12 rounded-full px-8 text-lg">
              Start practicing
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/25 bg-page/55 px-8 text-lg font-medium backdrop-blur-md transition-colors hover:border-white/50"
            >
              View dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-5 py-20 md:grid-cols-[1fr_1.25fr] md:items-center md:gap-16 md:py-32">
        <div>
          <h2 className="text-2xl font-medium tracking-tight text-balance sm:text-3xl">
            Answer first, then turn the card over
          </h2>
          <p className="mt-4 text-lg text-muted">
            Every question has an expected answer on the back. Write yours before you look. The feedback
            tells you what you covered and what you missed, and your scores are saved to your dashboard.
          </p>
        </div>

        <FlipCard
          showBackLabel="Show expected answer"
          showFrontLabel="Back to the question"
          faceClassName="flex min-h-72 flex-col justify-between rounded-xl border border-line bg-card p-6 sm:p-8"
          front={(flip) => (
            <>
              <h3 className="text-xl leading-snug font-medium text-pretty sm:text-2xl">
                What is a closure in JavaScript, and when would you use one?
              </h3>
              <div className="-ml-3">{flip}</div>
            </>
          )}
          back={(flip) => (
            <>
              <p className="text-lg leading-relaxed">
                A closure is a function that keeps access to the variables around it, even after the outer
                function has returned. Use one to keep data private, or to remember a value between calls.
              </p>
              <div className="mt-4 -ml-3">{flip}</div>
            </>
          )}
        />
      </section>
    </main>
  );
}
