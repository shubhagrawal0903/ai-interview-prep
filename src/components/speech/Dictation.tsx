'use client';

import type { useSpeechToText } from '@/hooks/useSpeechToText';

type Speech = ReturnType<typeof useSpeechToText>;

/** What the microphone is doing. Renders nothing in browsers without speech input. */
export function DictationStatus({ speech }: { speech: Speech }) {
  if (!speech.isSupported) return null;

  return (
    <p className="mt-2 min-h-5 text-sm text-muted">
      {speech.error ??
        (speech.isListening
          ? speech.interimText || 'Listening. Speak your answer.'
          : 'You can also speak. Your browser may send the audio to its speech service.')}
    </p>
  );
}

interface MicButtonProps {
  speech: Speech;
  disabled: boolean;
  /** Called just before the microphone turns on. */
  onStart?: () => void;
}

export function MicButton({ speech, disabled, onStart }: MicButtonProps) {
  if (!speech.isSupported) return null;

  const toggle = () => {
    if (speech.isListening) {
      speech.stop();
    } else {
      onStart?.();
      speech.start();
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      className={`btn-quiet gap-2 ${speech.isListening ? 'text-ink' : ''}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-5 w-5 ${speech.isListening ? 'animate-pulse text-weak' : ''}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
      </svg>
      {speech.isListening ? 'Stop' : 'Speak'}
    </button>
  );
}
