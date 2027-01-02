import { getSupabase } from '@/lib/supabaseClient';
import type { DocumentListItem, Passage } from '@/lib/documents/types';

const INSERT_BATCH = 100;

/** pgvector reads vectors written as [1,2,3]. */
const toVector = (values: number[]) => JSON.stringify(values);

export async function createDocument(
  userId: string,
  name: string,
  pageCount: number,
  passages: Passage[],
  vectors: number[][]
): Promise<DocumentListItem> {
  const { data: document, error } = await getSupabase()
    .from('documents')
    .insert({ user_id: userId, name, page_count: pageCount })
    .select('id, name, page_count, created_at')
    .single();
  if (error) throw error;

  const rows = passages.map(({ page, content }, i) => ({
    document_id: document.id,
    page,
    content,
    embedding: toVector(vectors[i]),
  }));
  for (let i = 0; i < rows.length; i += INSERT_BATCH) {
    const { error: chunkError } = await getSupabase()
      .from('document_chunks')
      .insert(rows.slice(i, i + INSERT_BATCH));
    if (chunkError) {
      // Half a document would give wrong answers without anyone noticing
      await deleteDocument(userId, document.id);
      throw chunkError;
    }
  }
  return document;
}

export async function listDocuments(userId: string): Promise<DocumentListItem[]> {
  const { data, error } = await getSupabase()
    .from('documents')
    .select('id, name, page_count, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}

/** Returns false if the document does not exist or belongs to someone else. */
export async function deleteDocument(userId: string, id: string): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('documents')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id');

  if (error) throw error;
  return data.length > 0;
}

/** All passages in reading order. Empty if the document belongs to someone else. */
export async function getPassages(userId: string, documentId: string): Promise<Passage[]> {
  const { data, error } = await getSupabase()
    .from('document_chunks')
    .select('page, content, documents!inner(user_id)')
    .eq('document_id', documentId)
    .eq('documents.user_id', userId)
    .order('id');

  if (error) throw error;
  return data.map(({ page, content }) => ({ page, content }));
}

/** The passages closest in meaning to the query, best first. */
export async function searchPassages(
  userId: string,
  documentId: string,
  query: number[],
  count: number
): Promise<Passage[]> {
  const { data, error } = await getSupabase().rpc('match_document_chunks', {
    p_user_id: userId,
    p_document_id: documentId,
    p_embedding: toVector(query),
    p_count: count,
  });

  if (error) throw error;
  return data;
}
