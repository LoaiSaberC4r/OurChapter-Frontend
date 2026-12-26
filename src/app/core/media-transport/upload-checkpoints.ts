import { Injectable } from '@angular/core';
import type { Checkpoint } from './upload-rules';

export interface PersistedCheckpoint extends Checkpoint {
  readonly filename: string;
  readonly userId: string;
  readonly spaceId: string | null;
  readonly savedAt: number;
  readonly expiresAt: number;
  readonly voiceSeconds?: number;
}

const DB_NAME = 'ourchapter-upload-recovery';
const STORE_NAME = 'checkpoints';
const DB_VERSION = 1;
const CHECKPOINT_TTL_MS = 48 * 60 * 60 * 1000;

function isRecordValid(value: unknown): value is PersistedCheckpoint {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['id'] === 'string' &&
    v['id'].length > 0 &&
    typeof v['scope'] === 'string' &&
    typeof v['mime'] === 'string' &&
    typeof v['size'] === 'number' &&
    Number.isSafeInteger(v['size']) &&
    v['size'] > 0 &&
    typeof v['chunkBytes'] === 'number' &&
    Number.isSafeInteger(v['chunkBytes']) &&
    v['chunkBytes'] > 0 &&
    typeof v['fingerprint'] === 'string' &&
    /^[0-9a-f]{64}$/i.test(v['fingerprint']) &&
    typeof v['filename'] === 'string' &&
    typeof v['userId'] === 'string' &&
    v['userId'].length > 0 &&
    (v['spaceId'] === null || typeof v['spaceId'] === 'string') &&
    typeof v['savedAt'] === 'number' &&
    typeof v['expiresAt'] === 'number'
  );
}

/**
 * Persists minimal, non-secret upload recovery metadata in IndexedDB scoped to
 * the authorized user and couple space so interrupted uploads survive browser
 * refresh, accidental tab closure, connection loss, and application restarts.
 * Never persists credentials, tokens, or private file bytes.
 */
@Injectable({ providedIn: 'root' })
export class UploadCheckpointStore {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  buildRecord(
    checkpoint: Checkpoint,
    meta: { filename: string; userId: string; spaceId: string | null; voiceSeconds?: number },
  ): PersistedCheckpoint {
    const now = Date.now();
    return {
      ...checkpoint,
      filename: meta.filename.slice(0, 255),
      userId: meta.userId,
      spaceId: meta.spaceId,
      savedAt: now,
      expiresAt: now + CHECKPOINT_TTL_MS,
      ...(meta.voiceSeconds !== undefined ? { voiceSeconds: meta.voiceSeconds } : {}),
    };
  }

  async save(record: PersistedCheckpoint): Promise<void> {
    if (!isRecordValid(record)) return;
    const db = await this.open();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async remove(id: string): Promise<void> {
    if (!id) return;
    const db = await this.open();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async listForOwner(
    userId: string,
    spaceId: string | null,
  ): Promise<readonly PersistedCheckpoint[]> {
    if (!userId) return [];
    const db = await this.open();
    if (!db) return [];
    const now = Date.now();
    const all = await this.readAll(db);
    const expiredIds: string[] = [];
    const matching: PersistedCheckpoint[] = [];
    for (const raw of all) {
      if (!isRecordValid(raw) || raw.expiresAt <= now) {
        if (raw && typeof raw === 'object' && 'id' in raw && typeof raw.id === 'string') {
          expiredIds.push(raw.id);
        }
        continue;
      }
      if (raw.userId === userId && raw.spaceId === spaceId) {
        matching.push(raw);
      }
    }
    if (expiredIds.length) {
      await this.deleteMany(db, expiredIds);
    }
    return matching.sort((a, b) => b.savedAt - a.savedAt);
  }

  async clearForUser(userId: string): Promise<void> {
    if (!userId) return;
    const db = await this.open();
    if (!db) return;
    const all = await this.readAll(db);
    const ids = all
      .filter((r) => isRecordValid(r) && r.userId === userId)
      .map((r) => (r as PersistedCheckpoint).id);
    if (ids.length) await this.deleteMany(db, ids);
  }

  async clearAll(): Promise<void> {
    const db = await this.open();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private open(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          this.dbPromise = null;
          resolve(null);
        };
        req.onblocked = () => {
          this.dbPromise = null;
          resolve(null);
        };
      } catch {
        this.dbPromise = null;
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private readAll(db: IDBDatabase): Promise<unknown[]> {
    return new Promise<unknown[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  private deleteMany(db: IDBDatabase, ids: readonly string[]): Promise<void> {
    return new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const id of ids) store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}
