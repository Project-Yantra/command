/**
 * Yantra Command — Stage 2A Cloud Sync Bridge (v2.0.0)
 *
 * Non-invasive client helper for syncing IndexedDB Flight Mode state
 * with Cloud Run + Firestore behind Google Direct IAP.
 * All requests send IAP session cookies automatically via credentials: 'include'.
 */

export interface IapIdentity {
  authenticated: boolean;
  provider: 'google-iap' | 'local-dev';
  email: string;
  userId: string;
}

export interface CloudWorkspaceResponse<T = unknown> {
  exists: boolean;
  state: T | null;
  revision: number;
  updatedAt: string | null;
  device?: string | null;
  owner: string;
}

export interface CloudSyncResult {
  ok: boolean;
  revision: number;
  syncedAt: string;
  owner: string;
}

export interface QueueExportResponse {
  ok: boolean;
  packetId: string;
  targetDrivePath: string;
  status: 'queued';
  createdAt: string;
}

function detectDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android-Fold';
  if (/Macintosh/i.test(ua)) return 'MacBook';
  if (/iPhone/i.test(ua)) return 'iPhone';
  return 'Web-PWA';
}

export async function getIapIdentity(): Promise<IapIdentity> {
  const res = await fetch('/api/me', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`IAP identity check failed (${res.status})`);
  }
  return res.json();
}

export async function pullWorkspaceFromCloud<T = unknown>(): Promise<CloudWorkspaceResponse<T>> {
  const res = await fetch('/api/workspace', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Cloud pull failed (${res.status})`);
  }
  return res.json();
}

export async function pushWorkspaceToCloud<T = unknown>(state: T): Promise<CloudSyncResult> {
  const res = await fetch('/api/workspace', {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      state,
      device: detectDeviceLabel(),
      clientUpdatedAt: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Cloud sync failed (${res.status})`);
  }
  return res.json();
}

export async function exportRunPacketToCloudQueue(params: {
  project: string;
  title: string;
  markdown: string;
  metadata?: Record<string, unknown>;
}): Promise<QueueExportResponse> {
  const res = await fetch('/api/queue/export', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Queue export failed (${res.status})`);
  }
  return res.json();
}
