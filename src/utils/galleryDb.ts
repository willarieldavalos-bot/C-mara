import { GalleryItem } from '../types/camera';

const DB_NAME = 'optica_pro_gallery_v1';
const STORE_NAME = 'media';
const DB_VERSION = 1;

// Safe in-memory fallback for older browsers / strict private modes without IndexedDB
const memoryFallback: GalleryItem[] = [];
let dbInstancePromise: Promise<IDBDatabase> | null = null;

interface StoredRecord extends Omit<GalleryItem, 'thumbnailUrl'> {
  thumbnailBlob?: Blob;
}

function openDb(): Promise<IDBDatabase> {
  if (dbInstancePromise) return dbInstancePromise;
  dbInstancePromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('INDEXEDDB_UNAVAILABLE'));
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbInstancePromise = null;
        reject(req.error);
      };
    } catch (err) {
      dbInstancePromise = null;
      reject(err);
    }
  });
  return dbInstancePromise;
}

export async function saveGalleryItem(item: GalleryItem): Promise<void> {
  try {
    const db = await openDb();
    const { thumbnailUrl, ...rest } = item;
    let thumbnailBlob: Blob | undefined;
    try {
      if (thumbnailUrl.startsWith('data:')) {
        const res = await fetch(thumbnailUrl);
        thumbnailBlob = await res.blob();
      }
    } catch {
      thumbnailBlob = undefined;
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ ...rest, thumbnailBlob } as StoredRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    memoryFallback.unshift(item);
  }
}

export async function loadGalleryItems(): Promise<GalleryItem[]> {
  try {
    const db = await openDb();
    return await new Promise<GalleryItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredRecord[]) || [];
        records.sort((a, b) => b.createdAt - a.createdAt);
        const items: GalleryItem[] = records.map((rec) => {
          const thumbSource = rec.thumbnailBlob || rec.blob;
          return {
            ...rec,
            thumbnailUrl: URL.createObjectURL(thumbSource),
          };
        });
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [...memoryFallback];
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const idx = memoryFallback.findIndex((i) => i.id === id);
    if (idx !== -1) memoryFallback.splice(idx, 1);
  }
}

export async function clearAllGalleryItems(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    memoryFallback.length = 0;
  }
}
