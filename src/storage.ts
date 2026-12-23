import type { SceneChunk } from './rig';
import { assertValidAnimationDocument, type AnimationDocument } from './animationDocument';

const DB_NAME = 'craftos-local';
const STORE = 'scene-chunks';
const ANIMATION_STORE = 'animation-documents';
const RECOVERY_STORE = 'recovery-snapshots';
const DB_VERSION = 3;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(ANIMATION_STORE)) db.createObjectStore(ANIMATION_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(RECOVERY_STORE)) db.createObjectStore(RECOVERY_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local project storage'));
  });
}

/** Commit the legacy scene and its animation document together, so reopening
 * cannot pair a new scene with an older set of cels after an interrupted save. */
export async function saveProject(scene: SceneChunk, document: AnimationDocument): Promise<void> {
  assertValidAnimationDocument(document);
  if (scene.id !== document.id) throw new Error('Project identifiers do not match');
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE, ANIMATION_STORE], 'readwrite');
      const updatedAt = Date.now();
      tx.objectStore(STORE).put({ ...scene, updatedAt });
      tx.objectStore(ANIMATION_STORE).put({ ...document, updatedAt });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Project save failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Project save was interrupted'));
    });
  } finally {
    db.close();
  }
}

export async function saveScene(scene: SceneChunk): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ ...scene, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Save failed'));
    tx.onabort = () => reject(tx.error ?? new Error('Save was interrupted'));
  });
  db.close();
}

export async function listScenes(): Promise<Pick<SceneChunk,'id'|'name'|'updatedAt'>[]> {
  const db = await openDb();
  const rows = await new Promise<SceneChunk[]>((resolve,reject) => {
    const tx=db.transaction(STORE,'readonly');
    const request=tx.objectStore(STORE).getAll();
    request.onsuccess=()=>resolve((request.result as SceneChunk[] | undefined) ?? []);
    request.onerror=()=>reject(request.error ?? new Error('Could not list local projects'));
  });
  db.close();
  return rows.map(({id,name,updatedAt})=>({id,name,updatedAt})).sort((a,b)=>b.updatedAt-a.updatedAt);
}

export async function deleteScene(id:string):Promise<void>{
  const db=await openDb();
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error ?? new Error('Delete failed'));});
  db.close();
}

export async function loadScene(id: string): Promise<SceneChunk | null> {
  const db = await openDb();
  const value = await new Promise<SceneChunk | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve((request.result as SceneChunk | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error('Load failed'));
  });
  db.close();
  return value;
}

/**
 * Persist artwork-first animation documents separately from legacy SceneChunk
 * records. Keeping the stores separate avoids silently rewriting existing
 * projects while the editor migration is being completed.
 */
export async function saveAnimationDocument(document: AnimationDocument): Promise<void> {
  assertValidAnimationDocument(document);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ANIMATION_STORE, 'readwrite');
      tx.objectStore(ANIMATION_STORE).put({ ...document, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Animation document save failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Animation document save was interrupted'));
    });
  } finally {
    db.close();
  }
}

export async function loadAnimationDocument(id: string): Promise<AnimationDocument | null> {
  const db = await openDb();
  try {
    const value = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(ANIMATION_STORE, 'readonly');
      const request = tx.objectStore(ANIMATION_STORE).get(id);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new Error('Animation document load failed'));
    });
    if (value === null) return null;
    assertValidAnimationDocument(value);
    return value;
  } finally {
    db.close();
  }
}

export async function listAnimationDocuments(): Promise<Pick<AnimationDocument, 'id' | 'name'>[]> {
  const db = await openDb();
  try {
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(ANIMATION_STORE, 'readonly');
      const request = tx.objectStore(ANIMATION_STORE).getAll();
      request.onsuccess = () => resolve((request.result as unknown[] | undefined) ?? []);
      request.onerror = () => reject(request.error ?? new Error('Could not list animation documents'));
    });
    return rows.filter((row): row is AnimationDocument => {
      try { assertValidAnimationDocument(row); return true; } catch { return false; }
    }).map(({ id, name }) => ({ id, name }));
  } finally {
    db.close();
  }
}

export async function deleteAnimationDocument(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ANIMATION_STORE, 'readwrite');
      tx.objectStore(ANIMATION_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Animation document delete failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Animation document delete was interrupted'));
    });
  } finally {
    db.close();
  }
}

/** Remove both representations in one transaction. */
export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE, ANIMATION_STORE, RECOVERY_STORE], 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.objectStore(ANIMATION_STORE).delete(id);
      const recovery = tx.objectStore(RECOVERY_STORE);
      const snapshots = recovery.getAll();
      snapshots.onsuccess = () => (snapshots.result as RecoverySnapshot[]).filter(item=>item.projectId===id).forEach(item=>recovery.delete(item.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Project delete failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Project delete interrupted'));
    });
  } finally { db.close(); }
}

/** Bounded recovery history, independent of the current project record. */
export type RecoverySnapshot = { id: string; projectId: string; createdAt: number; scene: SceneChunk; document: AnimationDocument };
export async function saveRecoverySnapshot(scene: SceneChunk, document: AnimationDocument): Promise<void> {
  assertValidAnimationDocument(document);
  if (scene.id !== document.id) throw new Error('Recovery identifiers do not match');
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RECOVERY_STORE, 'readwrite');
      const store = tx.objectStore(RECOVERY_STORE);
      const request = store.getAll();
      request.onsuccess = () => {
        const existing = (request.result as RecoverySnapshot[]).filter(item => item.projectId === scene.id).sort((a,b)=>b.createdAt-a.createdAt);
        const now = Date.now();
        if (!existing.length || now - existing[0].createdAt >= 60000) {
          store.put({ id: scene.id + ':' + now, projectId: scene.id, createdAt: now, scene, document } satisfies RecoverySnapshot);
          existing.slice(4).forEach(item => store.delete(item.id));
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Recovery snapshot failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Recovery snapshot interrupted'));
    });
  } finally { db.close(); }
}

export async function listRecoverySnapshots(projectId: string): Promise<RecoverySnapshot[]> {
  const db = await openDb();
  try {
    return await new Promise<RecoverySnapshot[]>((resolve,reject) => {
      const tx = db.transaction(RECOVERY_STORE,'readonly');
      const request = tx.objectStore(RECOVERY_STORE).getAll();
      request.onsuccess = () => resolve((request.result as RecoverySnapshot[]).filter(item=>item.projectId===projectId).sort((a,b)=>b.createdAt-a.createdAt));
      request.onerror = () => reject(request.error ?? new Error('Recovery history unavailable'));
    });
  } finally { db.close(); }
}
