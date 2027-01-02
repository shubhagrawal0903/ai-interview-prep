import { useState } from 'react';
import { useSpeechToText } from './useSpeechToText';

/** Text that the user can type, dictate, or both. */
export function useDictatedText(maxLength: number) {
  const [text, setText] = useState('');

  const append = (current: string, phrase: string) =>
    [current.trimEnd(), phrase.trim()].filter(Boolean).join(' ').slice(0, maxLength);

  const speech = useSpeechToText((phrase) => setText((current) => append(current, phrase)));

  /** Ends dictation and returns the text, with the phrase that is still being spoken. */
  const finish = () => {
    const finalText = speech.isListening ? append(text, speech.interimText) : text;
    setText(finalText);
    speech.abort();
    return finalText;
  };

  return { text, setText, hasText: Boolean((text + speech.interimText).trim()), speech, finish };
}
