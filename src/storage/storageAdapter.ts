import { CommandWorkspaceState } from '../types/command';
import { INITIAL_WORKSPACE_STATE } from '../data/seedData';

/**
 * Swappable StorageAdapter interface.
 * Stage 1: Browser-local IndexedDB (Zero-GCP).
 * Stage 2: Swap implementation to Cloud Run + Firestore + Drive with zero UI rewrite.
 */
export interface StorageAdapter {
  mode: 'STAGE_1_INDEXEDDB' | 'STAGE_2_FULL_GCP';
  loadWorkspace(): Promise<CommandWorkspaceState>;
  saveWorkspace(state: CommandWorkspaceState): Promise<void>;
  resetWorkspace(): Promise<CommandWorkspaceState>;
}

const DB_NAME = 'yantra_command_db_v1_1';
const STORE_NAME = 'workspace';
const STATE_KEY = 'canonical_state';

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

class IndexedDbStorageAdapter implements StorageAdapter {
  mode: 'STAGE_1_INDEXEDDB' = 'STAGE_1_INDEXEDDB';

  async loadWorkspace(): Promise<CommandWorkspaceState> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => {
          if (req.result) {
            resolve(req.result as CommandWorkspaceState);
          } else {
            resolve(INITIAL_WORKSPACE_STATE);
          }
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return INITIAL_WORKSPACE_STATE;
    }
  }

  async saveWorkspace(state: CommandWorkspaceState): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(state, STATE_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('IndexedDB save fallback:', err);
    }
  }

  async resetWorkspace(): Promise<CommandWorkspaceState> {
    await this.saveWorkspace(INITIAL_WORKSPACE_STATE);
    return INITIAL_WORKSPACE_STATE;
  }
}

export const storageAdapter: StorageAdapter = new IndexedDbStorageAdapter();
