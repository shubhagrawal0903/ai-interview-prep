import type { Passage } from './types';

/** About a paragraph: enough context to answer a question, small enough to be about one idea. */
const TARGET_LENGTH = 600;
/** Page numbers and stray headings are not worth searching. */
const MIN_LENGTH = 40;

/** Splits long text without spaces or full stops, which a sentence split leaves whole. */
const cut = (text: string) => text.match(new RegExp(`.{1,${TARGET_LENGTH}}`, 'gsu')) ?? [];

/**
 * Splits pages into passages of whole sentences. A passage never crosses a page, so
 * its page number is always right. Neighbors share one sentence, so an idea that
 * spans two passages can be found from either.
 */
export function splitIntoPassages(pages: string[]): Passage[] {
  return pages.flatMap((text, index) => {
    const sentences = text
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.!?])\s+/)
      .flatMap(cut);

    const passages: string[] = [];
    let current: string[] = [];
    for (const sentence of sentences) {
      if (current.length > 0 && [...current, sentence].join(' ').length > TARGET_LENGTH) {
        passages.push(current.join(' '));
        const last = current[current.length - 1];
        current = current.length > 1 && last.length + sentence.length < TARGET_LENGTH ? [last] : [];
      }
      current.push(sentence);
    }
    passages.push(current.join(' '));

    return passages
      .filter((content) => content.length >= MIN_LENGTH)
      .map((content) => ({ page: index + 1, content }));
  });
}
