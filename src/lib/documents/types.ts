/** A passage of a document, and the page it is on. */
export interface Passage {
  page: number;
  content: string;
}

export interface DocumentListItem {
  id: string;
  name: string;
  page_count: number;
  created_at: string;
}
