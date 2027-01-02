/**
 * Yantra Command — Stage 3C Warm Memory Vector Search Client (v2.4.0)
 *
 * IAP-safe client wrapper for indexing reference documents and running
 * Firestore KNN vector similarity searches on demand.
 */

export interface WarmMemoryHit {
  docId: string;
  project: string;
  title: string;
  sourceType: string;
  chunkIndex: number;
  totalChunks: number;
  content: string;
  tags: string[];
  distance: number | null;
  createdAt: string;
}

export interface WarmMemoryDocSummary {
  docId: string;
  batchId: string;
  project: string;
  title: string;
  sourceType: string;
  chunkIndex: number;
  totalChunks: number;
  preview: string;
  embeddingMode: string;
  createdAt: string;
}

export interface WarmMemoryFullDoc {
  ok: boolean;
  docId: string;
  batchId: string;
  project: string;
  title: string;
  sourceType: string;
  tags: string[];
  chunkIndex: number;
  totalChunks: number;
  chunksStitched: number;
  content: string;
  stitchedContent: string;
  createdAt: string;
}

async function memoryFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    redirect: 'manual',
    headers,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      detail = errBody?.detail || errBody?.error || detail;
    } catch {
      // ignore
    }
    throw new Error(`Warm Memory error: ${detail}`);
  }

  return res.json();
}

export function indexWarmMemory(params: {
  project?: string;
  title: string;
  content: string;
  sourceType?: string;
  tags?: string[];
}): Promise<{
  ok: boolean;
  batchId: string;
  project: string;
  title: string;
  chunksIndexed: number;
  docIds: string[];
  embeddingMode: string;
  createdAt: string;
}> {
  return memoryFetch('/api/memory/index', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function searchWarmMemory(params: {
  query: string;
  project?: string;
  limit?: number;
}): Promise<{
  ok: boolean;
  searchMode: 'firestore-knn' | 'in-memory-fallback';
  embeddingMode: string;
  indexNotice?: string;
  count: number;
  results: WarmMemoryHit[];
}> {
  return memoryFetch('/api/memory/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listWarmMemoryDocs(
  project?: string
): Promise<{ ok: boolean; count: number; docs: WarmMemoryDocSummary[] }> {
  const qs = project ? `?project=${encodeURIComponent(project)}` : '';
  return memoryFetch(`/api/memory/docs${qs}`, { method: 'GET' });
}

export function getWarmMemoryDoc(docId: string): Promise<WarmMemoryFullDoc> {
  return memoryFetch(`/api/memory/docs/${encodeURIComponent(docId)}`, {
    method: 'GET',
  });
}

export function deleteWarmMemoryDoc(docId: string): Promise<{ ok: boolean; deleted: string }> {
  return memoryFetch(`/api/memory/docs/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
  });
}

export function importChatbotMemory(params: {
  project: string;
  sourceFormat: 'gemini' | 'claude' | 'chatgpt' | 'markdown';
  filename: string;
  rawText: string;
  distillWithAi?: boolean;
}): Promise<{
  ok: boolean;
  project: string;
  sourceFormat: string;
  conversationsParsed: number;
  chunksIndexed: number;
  distilled: boolean;
  summaryPreview: string;
}> {
  return memoryFetch('/api/memory/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
