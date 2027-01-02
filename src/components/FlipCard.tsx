'use client';

import { useRef, useState, type ReactNode } from 'react';

interface FlipCardProps {
  front: (flip: ReactNode) => ReactNode;
  back: (flip: ReactNode) => ReactNode;
  showBackLabel: string;
  showFrontLabel: string;
  faceClassName: string;
  onFlip?: () => void;
}

/**
 * A card with two sides that turns in 3D. Each side decides where its flip
 * button goes. The hidden side is inert, so it cannot be focused or read.
 */
export function FlipCard({ front, back, showBackLabel, showFrontLabel, faceClassName, onFlip }: FlipCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const toBackRef = useRef<HTMLButtonElement>(null);
  const toFrontRef = useRef<HTMLButtonElement>(null);

  const flip = (next: boolean) => {
    setIsFlipped(next);
    onFlip?.();
    // The pressed button becomes inert, so move focus to its counterpart
    requestAnimationFrame(() => {
      (next ? toFrontRef : toBackRef).current?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="flip-scene h-full">
      <div className="flip-card" data-flipped={isFlipped}>
        <div className={`flip-face h-full ${faceClassName}`} inert={isFlipped}>
          {front(
            <button ref={toBackRef} type="button" onClick={() => flip(true)} className="btn-quiet">
              {showBackLabel}
            </button>
          )}
        </div>
        <div className={`flip-face flip-face-back ${faceClassName}`} inert={!isFlipped}>
          {back(
            <button ref={toFrontRef} type="button" onClick={() => flip(false)} className="btn-quiet">
              {showFrontLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
