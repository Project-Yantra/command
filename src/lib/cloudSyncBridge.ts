/**
 * Yantra Command — Stage 2C Cloud Sync Bridge (v2.1.0)
 *
 * Non-invasive client helper for syncing IndexedDB state with Cloud Run + Firestore
 * behind Google Direct IAP.
 *
 * Stage 2C Hardening:
 * - Sends `X-Requested-With: XMLHttpRequest` on every API fetch so IAP returns
 *   HTTP 401 instead of competing 302 OAuth redirects (eliminates IAP Error 9).
 * - Single-flight IAP session refresher (`/?gcp-iap-mode=DO_SESSION_REFRESH`)
 *   that transparently refreshes stale cookies and retries the failed request once.
 * - Optional `harness` field on Run Packet exports for harness-agnostic routing.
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

export type ExecutionHarness = 'antigravity' | 'claude-code' | 'webhook' | string;

export interface QueueExportResponse {
  ok: boolean;
  packetId: string;
  targetDrivePath: string;
  harness?: ExecutionHarness;
  status: 'queued';
  createdAt: string;
}

const IAP_REFRESH_COOLDOWN_KEY = 'yantra_iap_last_refresh_ts';
const IAP_REFRESH_COOLDOWN_MS = 15_000;
const IAP_POLL_INTERVAL_MS = 600;
const IAP_POLL_MAX_ATTEMPTS = 25; // ~15 seconds max wait

let activeRefreshPromise: Promise<boolean> | null = null;

function detectDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android-Fold';
  if (/Macintosh/i.test(ua)) return 'MacBook';
  if (/iPhone/i.test(ua)) return 'iPhone';
  return 'Web-PWA';
}

function isIapAuthError(res: Response): boolean {
  return res.status === 401 || res.type === 'opaqueredirect' || res.status === 302;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Single-flight IAP session refresh.
 * Prevents multiple concurrent API calls from triggering competing OAuth redirects (Error 9).
 */
async function refreshIapSession(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const lastRefresh = Number(sessionStorage.getItem(IAP_REFRESH_COOLDOWN_KEY) || '0');
      if (Date.now() - lastRefresh < IAP_REFRESH_COOLDOWN_MS) {
        return false;
      }
      sessionStorage.setItem(IAP_REFRESH_COOLDOWN_KEY, String(Date.now()));

      const refreshWindow = window.open(
        '/?gcp-iap-mode=DO_SESSION_REFRESH',
        'yantra_iap_refresh',
        'width=500,height=600'
      );

      // If popup is blocked (common in standalone mobile PWAs), do one clean top-level reload
      if (!refreshWindow) {
        window.location.assign('/?gcp-iap-mode=DO_SESSION_REFRESH');
        return false;
      }

      for (let attempt = 0; attempt < IAP_POLL_MAX_ATTEMPTS; attempt++) {
        await sleep(IAP_POLL_INTERVAL_MS);
        try {
          const probe = await fetch('/api/health', {
            method: 'GET',
            credentials: 'include',
            redirect: 'manual',
            headers: {
              Accept: 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
            },
          });

          if (probe.ok) {
            if (!refreshWindow.closed) {
              refreshWindow.close();
            }
            return true;
          }
        } catch {
          // Ignore transient network errors while polling
        }

        if (refreshWindow.closed) {
          break;
        }
      }

      return false;
    } catch (err: unknown) {
      console.warn('[Yantra Command] IAP session refresh failed:', err);
      return false;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

/**
 * IAP-safe fetch wrapper:
 * 1. Always attaches `X-Requested-With: XMLHttpRequest` + `credentials: 'include'` + `redirect: 'manual'`
 *    so IAP responds with 401 instead of firing background 302 redirects.
 * 2. On 401, triggers a single-flight session refresh and retries once.
 */
async function iapFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const requestInit: RequestInit = {
    ...init,
    credentials: 'include',
    redirect: 'manual',
    headers,
  };

  let res = await fetch(input, requestInit);

  if (isIapAuthError(res)) {
    const refreshed = await refreshIapSession();
    if (refreshed) {
      res = await fetch(input, requestInit);
    }
  }

  return res;
}

export async function getIapIdentity(): Promise<IapIdentity> {
  const res = await iapFetch('/api/me', { method: 'GET' });
  if (!res.ok) {
    throw new Error(`IAP identity check failed (${res.status})`);
  }
  return res.json();
}

export async function pullWorkspaceFromCloud<T = unknown>(): Promise<CloudWorkspaceResponse<T>> {
  const res = await iapFetch('/api/workspace', { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Cloud pull failed (${res.status})`);
  }
  return res.json();
}

export async function pushWorkspaceToCloud<T = unknown>(state: T): Promise<CloudSyncResult> {
  const res = await iapFetch('/api/workspace', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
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
  harness?: ExecutionHarness;
}): Promise<QueueExportResponse> {
  const res = await iapFetch('/api/queue/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Queue export failed (${res.status})`);
  }
  return res.json();
}
