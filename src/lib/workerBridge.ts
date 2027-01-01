/**
 * Yantra Command — Stage 3B Python Worker Client (v2.3.0)
 *
 * IAP-safe client wrapper for dispatching heavy Python/DOCX/PDF jobs
 * to the dedicated Cloud Run Job container (`yantra-python-worker`).
 */

export interface WorkerJobSummary {
  jobId: string;
  project: string;
  title: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  exitCode: number | null;
  artifactCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerJobDetail extends WorkerJobSummary {
  stdout: string;
  stderr: string;
  executionName: string | null;
  artifacts: Array<{
    name: string;
    sizeBytes: number;
    base64?: string;
    github?: {
      repoPath: string;
      commitSha?: string;
      commitUrl?: string;
    };
    githubError?: string;
  }>;
}

async function workerFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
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
    throw new Error(`Python Worker error: ${detail}`);
  }

  return res.json();
}

export function dispatchPythonWorkerJob(params: {
  title?: string;
  project?: string;
  script: string;
  inputs?: Record<string, unknown>;
  commitTarget?: {
    owner?: string;
    repo?: string;
    branch?: string;
    path?: string;
    message?: string;
  };
}): Promise<{
  ok: boolean;
  jobId: string;
  status: 'queued';
  workerJob: string;
  executionName: string | null;
  createdAt: string;
}> {
  return workerFetch('/api/worker/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listPythonWorkerJobs(): Promise<{ ok: boolean; jobs: WorkerJobSummary[] }> {
  return workerFetch('/api/worker/jobs', { method: 'GET' });
}

export function getPythonWorkerJob(jobId: string): Promise<{ ok: boolean; job: WorkerJobDetail }> {
  return workerFetch(`/api/worker/jobs/${encodeURIComponent(jobId)}`, { method: 'GET' });
}
