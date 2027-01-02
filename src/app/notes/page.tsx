'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import type { DocumentListItem } from '@/lib/documents/types';
import { MAX_DOCUMENTS, MAX_PDF_BYTES, MAX_PDF_PAGES } from '@/lib/inputLimits';

const MAX_MEGABYTES = MAX_PDF_BYTES / 1024 / 1024;

export default function NotesPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentListItem[] | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  /** The document whose delete button was pressed once. */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDocuments() {
      try {
        const response = await fetch('/api/documents');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setDocuments(data.documents);
      } catch (loadError) {
        console.error('Could not load the notes:', loadError);
        setError('Your notes could not be loaded. Refresh the page to try again.');
      }
    }

    loadDocuments();
  }, []);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Lets the same file be chosen again after an error
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_PDF_BYTES) {
      setError(`The file is too large. The limit is ${MAX_MEGABYTES} MB.`);
      return;
    }

    setIsUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('file', file);
      const response = await fetch('/api/documents', { method: 'POST', body });
      const data = await response.json();
      if (response.ok) setDocuments((current) => [data.document, ...(current ?? [])]);
      else setError(data.error);
    } catch {
      setError('The file could not be uploaded. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const remove = async (id: string) => {
    if (confirmingId !== id) {
      setConfirmingId(id);
      return;
    }

    setConfirmingId(null);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
      // 404 means it is already gone, for example deleted in another tab
      if (!response.ok && response.status !== 404) throw new Error();
      setDocuments((current) => current?.filter((document) => document.id !== id) ?? null);
    } catch {
      setError('The file could not be deleted. Please try again.');
    }
  };

  return (
    <main className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-3xl px-5 pt-14 pb-28 sm:pt-20 md:pb-16">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Practice from your notes</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">
        Upload a PDF and get questions about what it says. The feedback is checked against your notes and tells you
        which page to read again.
      </p>

      <div className="mt-8">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={upload}
          className="hidden"
          aria-label="PDF file"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading || (documents?.length ?? 0) >= MAX_DOCUMENTS}
          className="btn-primary"
        >
          {isUploading ? 'Reading your notes…' : 'Upload a PDF'}
        </button>
        <p className="mt-3 max-w-prose text-sm text-muted">
          Up to {MAX_PDF_PAGES} pages and {MAX_MEGABYTES} MB, with text you can select. Only the text is stored. It is
          sent to Google Gemini or Groq to write questions, and Google may use it to improve its products, so do not
          upload anything confidential.
        </p>
        {error && (
          <p role="alert" className="appear mt-4 text-weak">
            {error}
          </p>
        )}
      </div>

      <h2 className="mt-14 mb-3 text-lg font-medium">
        Your files {documents && <span className="text-muted tabular-nums">({documents.length} of {MAX_DOCUMENTS})</span>}
      </h2>
      {!documents && !error && (
        <p role="status" className="text-muted">
          Loading your files…
        </p>
      )}
      {documents?.length === 0 && <p className="border-t border-line pt-5 text-muted">Nothing here yet.</p>}
      {documents && documents.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {documents.map(({ id, name, page_count, created_at }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-medium">{name}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {page_count} {page_count === 1 ? 'page' : 'pages'}
                  {', '}
                  {new Date(created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => remove(id)}
                  onBlur={() => setConfirmingId(null)}
                  aria-label={confirmingId === id ? `Delete ${name} for good` : `Delete ${name}`}
                  className={`btn-quiet ${confirmingId === id ? 'text-weak' : ''}`}
                >
                  {confirmingId === id ? 'Delete for good?' : 'Delete'}
                </button>
                <Link href={`/practice?${new URLSearchParams({ document: id, name })}`} className="btn-primary">
                  Practice
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
