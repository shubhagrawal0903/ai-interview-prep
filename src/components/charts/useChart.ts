import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** The width of an element, so a chart can draw with real pixels. 0 until it is measured. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

/** The mark that the mouse or the arrow keys point at. `steps` maps a key to how far it moves. */
export function useCursor(count: number, steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }) {
  const [active, setActive] = useState<number | null>(null);

  return {
    // The number of marks changes with the time filter
    active: active !== null && active < count ? active : null,
    setActive,
    /** For the chart's container, which is a single tab stop. */
    cursorProps: {
      tabIndex: 0,
      onFocus: () => setActive((current) => current ?? count - 1),
      onBlur: () => setActive(null),
      // A finger leaves as soon as it is lifted, so a tap keeps its tooltip until the next one
      onPointerLeave: (event: PointerEvent) => {
        if (event.pointerType === 'mouse') setActive(null);
      },
      onKeyDown: (event: KeyboardEvent) => {
        const step = steps[event.key];
        if (!step || count === 0) return;
        event.preventDefault();
        setActive((current) => Math.min(Math.max((current ?? count - 1) + step, 0), count - 1));
      },
    },
  };
}
