import type { SceneChunk } from './rig';

const DB_NAME = 'craftos-local';
const STORE = 'scene-chunks';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local project storage'));
  });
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