import 'server-only';
import { extractText, getDocumentProxy } from 'unpdf';
import { MAX_PDF_CHARACTERS, MAX_PDF_PAGES } from '@/lib/inputLimits';

/** A problem with the file itself. The message is written for the user. */
export class UnusableDocumentError extends Error {}

/** Returns the text of each page, in order. */
export async function readPdf(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(bytes).catch((error: Error) => {
    throw new UnusableDocumentError(
      error.name === 'PasswordException'
        ? 'This PDF is protected by a password. Remove the password and try again.'
        : 'This file is not a readable PDF.'
    );
  });

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new UnusableDocumentError(`This PDF has ${pdf.numPages} pages. The limit is ${MAX_PDF_PAGES}.`);
  }

  const { text: pages } = await extractText(pdf);
  const length = pages.reduce((sum, page) => sum + page.trim().length, 0);
  if (length === 0) {
    throw new UnusableDocumentError('This PDF has no text. Scans and photos of notes do not work.');
  }
  if (length > MAX_PDF_CHARACTERS) {
    throw new UnusableDocumentError('This PDF has too much text. Split it and upload the parts you need.');
  }
  return pages;
}
