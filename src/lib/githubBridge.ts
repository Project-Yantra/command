/**
 * Yantra Command — Stage 3A GitHub Repo Bridge Client (v2.2.0)
 *
 * IAP-safe client wrapper for reading repository trees, fetching file contents,
 * and committing updates directly through Cloud Run without manual uploads.
 */

export interface RepoBridgeStatus {
  ok: boolean;
  configured: boolean;
  defaultOwner: string;
  defaultRepo: string;
  defaultBranch: string;
}

export interface RepoTreeEntry {
  path: string;
  sha: string;
  size: number;
}

export interface RepoTreeResponse {
  ok: boolean;
  owner: string;
  repo: string;
  branch: string;
  truncated: boolean;
  count: number;
  files: RepoTreeEntry[];
}

export interface RepoFileResponse {
  ok: boolean;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sha: string;
  size: number;
  content: string;
}

export interface RepoCommitResponse {
  ok: boolean;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sha: string;
  commitSha: string;
  commitUrl: string;
  committedBy: string;
}

async function bridgeFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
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
      // ignore parse error
    }
    throw new Error(`GitHub Bridge error: ${detail}`);
  }

  return res.json();
}

export function getRepoBridgeStatus(): Promise<RepoBridgeStatus> {
  return bridgeFetch<RepoBridgeStatus>('/api/repo/status', { method: 'GET' });
}

export function fetchRepoTree(params?: {
  owner?: string;
  repo?: string;
  branch?: string;
}): Promise<RepoTreeResponse> {
  const qs = new URLSearchParams();
  if (params?.owner) qs.set('owner', params.owner);
  if (params?.repo) qs.set('repo', params.repo);
  if (params?.branch) qs.set('branch', params.branch);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return bridgeFetch<RepoTreeResponse>(`/api/repo/tree${query}`, { method: 'GET' });
}

export function fetchRepoFile(params: {
  path: string;
  owner?: string;
  repo?: string;
  branch?: string;
}): Promise<RepoFileResponse> {
  const qs = new URLSearchParams({ path: params.path });
  if (params.owner) qs.set('owner', params.owner);
  if (params.repo) qs.set('repo', params.repo);
  if (params.branch) qs.set('branch', params.branch);
  return bridgeFetch<RepoFileResponse>(`/api/repo/file?${qs.toString()}`, { method: 'GET' });
}

export function commitRepoFile(params: {
  path: string;
  content: string;
  message?: string;
  sha?: string;
  owner?: string;
  repo?: string;
  branch?: string;
}): Promise<RepoCommitResponse> {
  return bridgeFetch<RepoCommitResponse>('/api/repo/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}


export interface AccessibleRepo {
  fullName: string;
  owner: string;
  name: string;
  private: boolean;
  defaultBranch: string;
  description: string;
}

export function listAccessibleRepos(): Promise<{
  ok: boolean;
  configured: boolean;
  count: number;
  repos: AccessibleRepo[];
}> {
  return bridgeFetch('/api/github/repos', { method: 'GET' });
}

export function runRetrofitScan(params: {
  fullName: string;
  projectSlug: string;
  projectName: string;
}): Promise<{
  ok: boolean;
  fullName: string;
  topLevelCount: number;
  hasReadme: boolean;
  hasPackageJson: boolean;
  chunksIndexed: number;
}> {
  return bridgeFetch('/api/github/retrofit-scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
