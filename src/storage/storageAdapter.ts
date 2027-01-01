import { CommandWorkspaceState } from '../types/command';
import { INITIAL_WORKSPACE_STATE } from '../data/seedData';
import { pullWorkspaceFromCloud, pushWorkspaceToCloud } from '../lib/cloudSyncBridge';

export interface StorageAdapter {
  mode: 'STAGE_1_INDEXEDDB' | 'STAGE_2_FULL_GCP';
  loadWorkspace(): Promise<CommandWorkspaceState>;
  saveWorkspace(state: CommandWorkspaceState): Promise<void>;
  resetWorkspace(): Promise<CommandWorkspaceState>;
}

const DB_NAME = 'yantra_command_db_v1_7';
const STORE_NAME = 'workspace';
const STATE_KEY = 'canonical_state';
const CLOUD_PUSH_DEBOUNCE_MS = 800;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readLocalWorkspace(): Promise<CommandWorkspaceState | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => {
        resolve((req.result as CommandWorkspaceState) ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err: unknown) {
    console.warn('[Yantra Command] IndexedDB read fallback:', err);
    return null;
  }
}

async function writeLocalWorkspace(state: CommandWorkspaceState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err: unknown) {
    console.warn('[Yantra Command] IndexedDB save fallback:', err);
  }
}

class CloudSyncedStorageAdapter implements StorageAdapter {
  mode: 'STAGE_2_FULL_GCP' = 'STAGE_2_FULL_GCP';
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingState: CommandWorkspaceState | null = null;

  private scheduleCloudPush(state: CommandWorkspaceState): void {
    this.pendingState = state;
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
    }
    this.pushTimer = setTimeout(async () => {
      const stateToPush = this.pendingState;
      this.pendingState = null;
      this.pushTimer = null;
      if (!stateToPush) return;

      try {
        await pushWorkspaceToCloud(stateToPush);
      } catch (err: unknown) {
        console.warn('[Yantra Command] Cloud push deferred (offline or unauthenticated):', err);
      }
    }, CLOUD_PUSH_DEBOUNCE_MS);
  }

  async loadWorkspace(): Promise<CommandWorkspaceState> {
    const localState = await readLocalWorkspace();

    try {
      const cloud = await pullWorkspaceFromCloud<CommandWorkspaceState>();
      if (cloud.exists && cloud.state) {
        await writeLocalWorkspace(cloud.state);
        return cloud.state;
      }

      // First-time cloud bootstrap: seed Firestore from existing local IndexedDB state if present
      if (localState) {
        void pushWorkspaceToCloud(localState).catch((err: unknown) =>
          console.warn('[Yantra Command] Initial cloud seed skipped:', err)
        );
        return localState;
      }
    } catch (err: unknown) {
      console.warn('[Yantra Command] Cloud pull unavailable, using local IndexedDB:', err);
    }

    return localState ?? INITIAL_WORKSPACE_STATE;
  }

  async saveWorkspace(state: CommandWorkspaceState): Promise<void> {
    await writeLocalWorkspace(state);
    this.scheduleCloudPush(state);
  }

  async resetWorkspace(): Promise<CommandWorkspaceState> {
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
      this.pendingState = null;
    }

    await writeLocalWorkspace(INITIAL_WORKSPACE_STATE);

    try {
      await pushWorkspaceToCloud(INITIAL_WORKSPACE_STATE);
    } catch (err: unknown) {
      console.warn('[Yantra Command] Cloud reset deferred (offline):', err);
    }

    return INITIAL_WORKSPACE_STATE;
  }
}

export const storageAdapter: StorageAdapter = new CloudSyncedStorageAdapter();
