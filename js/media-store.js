/**
 * IndexedDB store for CUSTOM IMAGE blobs.
 * Keeps large media out of localStorage. Same-origin venue can read by id.
 */

export const MEDIA_DB_NAME = 'prysm-awards-media-v1';
export const MEDIA_STORE = 'images';
export const MEDIA_DB_VERSION = 1;

const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/jpg']);

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IDB open failed'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IDB tx failed'));
    tx.onabort = () => reject(tx.error || new Error('IDB tx aborted'));
  });
}

export function isAllowedImageType(mime) {
  const m = String(mime || '').toLowerCase();
  if (m === 'image/jpg') return true;
  return ALLOWED.has(m);
}

export function newMediaId() {
  return `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @param {Blob|File} blob
 * @param {{ name?: string }} [meta]
 */
export async function saveImageBlob(blob, meta = {}) {
  if (!blob || !isAllowedImageType(blob.type)) {
    throw new Error('PNG / JPEG / WebP のみ登録できます');
  }
  const id = newMediaId();
  const record = {
    id,
    blob,
    mime: blob.type === 'image/jpg' ? 'image/jpeg' : blob.type,
    name: meta.name || (blob.name || 'image'),
    size: blob.size,
    createdAt: Date.now()
  };
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    tx.objectStore(MEDIA_STORE).put(record);
    await txDone(tx);
  } finally {
    db.close();
  }
  return { id, mime: record.mime, name: record.name, size: record.size };
}

export async function getImageRecord(id) {
  if (!id) return null;
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function getImageObjectUrl(id) {
  const rec = await getImageRecord(id);
  if (!rec?.blob) return null;
  return URL.createObjectURL(rec.blob);
}

export async function deleteImage(id) {
  if (!id) return;
  const db = await openDb();
  try {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    tx.objectStore(MEDIA_STORE).delete(id);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function listImageIds() {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

/** Delete images not referenced by any slide imageId in configs. */
export async function pruneUnusedImages(referencedIds) {
  const keep = new Set((referencedIds || []).filter(Boolean));
  const all = await listImageIds();
  for (const id of all) {
    if (!keep.has(id)) await deleteImage(id);
  }
}
