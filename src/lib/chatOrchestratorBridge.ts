/**
 * Yantra Command — Stage 4 Live Chat Orchestrator Client (v2.6.0)
 */

export interface ChatHistoryTurn {
  sender: 'USER' | 'COMMAND';
  text: string;
}

export interface ChatOrchestratorResponse {
  ok: boolean;
  configured: boolean;
  model: string;
  memoryHitsCount: number;
  toolEvents: string[];
  reply: string;
}

export async function sendOrchestratedChat(params: {
  projectSlug: string;
  projectName: string;
  threadTitle: string;
  message: string;
  history: ChatHistoryTurn[];
}): Promise<ChatOrchestratorResponse> {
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
