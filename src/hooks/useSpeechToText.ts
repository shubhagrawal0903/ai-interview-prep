import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// TypeScript has no types for the Web Speech API, so these cover what we use
interface RecognitionResultEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionConstructor = new () => Recognition;

declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser settings and try again.',
  'service-not-allowed': 'Your browser does not allow speech input on this page.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech input needs an internet connection.',
  'language-not-supported': 'Your browser does not support English (India) speech input.',
};

const getRecognition = () => window.SpeechRecognition ?? window.webkitSpeechRecognition;
const subscribeToNothing = () => () => {};

/**
 * Turns speech into text with the browser's own speech service.
 * `onText` receives each finished phrase; `interimText` is the phrase being spoken.
 */
export function useSpeechToText(onText: (text: string) => void) {
  const isSupported = useSyncExternalStore(subscribeToNothing, () => Boolean(getRecognition()), () => false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const start = () => {
    const RecognitionClass = getRecognition();
    if (!RecognitionClass || recognitionRef.current) return;

    const recognition = new RecognitionClass();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    // Chrome on Android repeats earlier phrases in continuous mode
    recognition.continuous = !/Android/i.test(navigator.userAgent);

    recognition.onresult = ({ resultIndex, results }) => {
      let interim = '';
      for (let i = resultIndex; i < results.length; i++) {
        const text = results[i][0].transcript;
        if (results[i].isFinal) onTextRef.current(text.trim());
        else interim += text;
      }
      setInterimText(interim);
    };

    const finish = () => {
      recognitionRef.current = null;
      setIsListening(false);
      setInterimText('');
    };

    recognition.onerror = ({ error: code }) => {
      // Silence is fine, and "aborted" means we stopped it ourselves
      if (code === 'no-speech' || code === 'aborted') return;
      setError(ERROR_MESSAGES[code] ?? 'Speech input stopped working. Please try again.');
      finish();
    };

    // Browsers stop after a pause, so carry on until the user presses stop
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      try {
        recognition.start();
      } catch {
        finish();
      }
    };

    try {
      recognition.start();
    } catch {
      setError('Speech input could not start. Please try again.');
      return;
    }
    recognitionRef.current = recognition;
    setError(null);
    setIsListening(true);
  };

  const end = (method: 'stop' | 'abort') => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognitionRef.current = null;
    setIsListening(false);
    setInterimText('');
    recognition[method]();
  };

  /** Stops listening. The phrase being spoken still arrives through `onText`. */
  const stop = () => end('stop');

  /** Stops at once and drops the phrase being spoken. */
  const abort = () => end('abort');

  return { isSupported, isListening, interimText, error, start, stop, abort };
}
