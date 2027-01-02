/**
 * Yantra Command — Stage 4 Live Chat Orchestrator Client (v2.8.0)
 * Multi-Provider Models (Google + OpenRouter + B2B ZDR), Attachments,
 * Inline Worker Job IDs, and Live SSE Streaming.
 */
import { ChatAttachment, ChatModelOption, TicketDraft } from '../types/command';

export interface ChatHistoryTurn {
  sender: 'USER' | 'COMMAND';
  text: string;
}

export interface ChatOrchestratorResponse {
  ok: boolean;
  configured: boolean;
  model: string;
  provider?: string;
  memoryHitsCount: number;
  toolEvents: string[];
  workerJobIds?: string[];
  ticketDrafts?: TicketDraft[];
  reply: string;
}

export interface ChatSendParams {
  projectSlug: string;
  projectName: string;
  threadTitle: string;
  message: string;
  history: ChatHistoryTurn[];
  model?: string;
  provider?: 'google' | 'openrouter';
  zdrRequired?: boolean;
  githubRepo?: string;
  readRepos?: string[];
  attachments?: ChatAttachment[];
}

export async function fetchAvailableModels(): Promise<{
  ok: boolean;
  defaultModel: string;
  googleConfigured: boolean;
  openrouterConfigured: boolean;
  models: ChatModelOption[];
}> {
  const res = await fetch('/api/models', {
    method: 'GET',
    credentials: 'include',
    redirect: 'manual',
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
  if (!res.ok) {
    throw new Error(`Models fetch error: HTTP ${res.status}`);
  }
  return res.json();
}

export async function sendOrchestratedChat(
  params: ChatSendParams
): Promise<ChatOrchestratorResponse> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    credentials: 'include',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      detail = errBody?.detail || errBody?.error || detail;
    } catch {
      // ignore
    }
    throw new Error(`Chat error: ${detail}`);
  }

  return res.json();
}

export async function streamOrchestratedChat(
  params: ChatSendParams,
  onChunk: (partialText: string) => void
): Promise<ChatOrchestratorResponse> {
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    credentials: 'include',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(params),
  });

  if (!res.ok || !res.body) {
    return sendOrchestratedChat(params);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let finalMeta: ChatOrchestratorResponse | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const rawEvent of events) {
      const dataLine = rawEvent
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!dataLine) continue;
      const jsonStr = dataLine.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(jsonStr);
        if (parsed.type === 'delta' && typeof parsed.text === 'string') {
          accumulated += parsed.text;
          onChunk(accumulated);
        } else if (parsed.type === 'status' && typeof parsed.text === 'string') {
          if (!accumulated) onChunk(parsed.text);
        } else if (parsed.type === 'done') {
          finalMeta = parsed.payload as ChatOrchestratorResponse;
        } else if (parsed.type === 'error') {
          throw new Error(parsed.error || 'Stream error');
        }
      } catch (e) {
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
          throw e;
        }
      }
    }
  }

  if (finalMeta) return finalMeta;
  return {
    ok: true,
    configured: true,
    model: params.model || 'gemini-3.8-flash',
    memoryHitsCount: 0,
    toolEvents: [],
    workerJobIds: [],
    reply: accumulated || 'Done.',
  };
}

export async function approveTicketDraft(draft: {
  project: string;
  title: string;
  outcome: string;
  constraints: string;
  verify: string;
  budget: string;
  providerBucket: 'ultra' | 'openrouter';
}): Promise<{ ok: boolean; ticket: { ticketId: string; status: string; title: string } }> {
  const res = await fetch('/api/factory/tickets', {
    method: 'POST',
    credentials: 'include',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(draft),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      detail = errBody?.detail || errBody?.error || detail;
    } catch {
      // ignore
    }
    throw new Error(`Ticket approval failed: ${detail}`);
  }
  return res.json();
}
