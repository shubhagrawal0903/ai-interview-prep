'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

const LEVELS = [0, 1, 2, 3, 4];

/** Decorative stack of cards with the topic on top. It leans with the mouse. */
export function TopicStack({ topic, isBusy }: { topic: string; isBusy: boolean }) {
  const stackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lean = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      stackRef.current?.style.setProperty('--look-x', String((event.clientX / window.innerWidth) * 2 - 1));
      stackRef.current?.style.setProperty('--look-y', String((event.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener('pointermove', lean);
    return () => window.removeEventListener('pointermove', lean);
  }, []);

  return (
    <div ref={stackRef} aria-hidden="true" data-busy={isBusy} className="stack mt-28 flex justify-center lg:mt-0">
      <div className="stack-tilt h-36 w-56 lg:h-52 lg:w-80">
        {LEVELS.map((level) => (
          <div
            key={level}
            style={{ '--level': level } as CSSProperties}
            className="stack-card overflow-hidden rounded-xl p-4 lg:p-6"
          >
            {level === LEVELS.length - 1 && (
              <p className="line-clamp-4 text-lg lg:text-2xl leading-tight font-medium break-words">{topic}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
