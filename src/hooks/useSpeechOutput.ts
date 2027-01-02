import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

const subscribeToNothing = () => () => {};

/** Prefers an Indian English voice, then any English one. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return voices.find(({ lang }) => lang === 'en-IN') ?? voices.find(({ lang }) => lang.startsWith('en')) ?? null;
}

/** Reads text aloud with the browser's own voice. */
export function useSpeechOutput() {
  const isSupported = useSyncExternalStore(subscribeToNothing, () => 'speechSynthesis' in window, () => false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const stop = useCallback(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.voice = pickVoice();
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    // The browser refuses to speak before the first click on the page, which is fine
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  useEffect(
    () => () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    []
  );

  return { isSupported, isSpeaking, speak, stop };
}
