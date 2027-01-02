export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number | null;
  modifiedTime: string;
  webViewLink: string;
}

export interface DriveStatusResponse {
  ok: boolean;
  oauthConfigured: boolean;
  connected: boolean;
  connectedEmail: string;
  redirectUri: string;
  roots: {
    workspace: { label: string; mode: 'read-write'; configured: boolean };
    working: { label: string; mode: 'read-only'; configured: boolean };
  };
}

async function driveFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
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
      const body = await res.json();
      detail = body?.detail || body?.error || detail;
    } catch {
      // ignore
    }
    throw new Error(`Drive error: ${detail}`);
  }
  return res.json();
}

export function getDriveStatus(): Promise<DriveStatusResponse> {
  return driveFetch('/api/drive/status', { method: 'GET' });
}

export function getDriveAuthUrl(): Promise<{ ok: boolean; authUrl: string }> {
  return driveFetch('/api/drive/auth-url', { method: 'GET' });
}

export function disconnectDrive(): Promise<{ ok: boolean }> {
  return driveFetch('/api/drive/disconnect', { method: 'POST' });
}

export function listDriveFolder(params: {
  root: 'workspace' | 'working';
  subpath?: string;
  folderId?: string;
}): Promise<{
  ok: boolean;
  root: 'workspace' | 'working';
  subpath: string;
  folderId: string;
  count: number;
  items: DriveItem[];
}> {
  const qs = new URLSearchParams({ root: params.root });
  if (params.subpath) qs.set('subpath', params.subpath);
  if (params.folderId) qs.set('folderId', params.folderId);
  return driveFetch(`/api/drive/list?${qs.toString()}`, { method: 'GET' });
}

export function uploadToDrive(params: {
  subpath: string;
  filename: string;
  content: string;
  mimeType?: string;
}): Promise<{
  ok: boolean;
  updated: boolean;
  id: string;
  name: string;
  webViewLink: string;
}> {
  return driveFetch('/api/drive/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function auditWorkingFiles(): Promise<{
  ok: boolean;
  itemsScanned: number;
  filename: string;
  subpath: string;
  webViewLink: string;
  preview: string;
}> {
  return driveFetch('/api/drive/audit-working', { method: 'POST' });
}
