let database;
const cache = new Map();
function openDatabase() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('crystal-lamp-graybox', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('memories', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  return database;
}
export async function readMemories() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => { const req = db.transaction('memories').objectStore('memories').getAll(); req.onsuccess = () => { for (const r of req.result) cache.set(r.id, r); resolve(req.result); }; req.onerror = () => reject(req.error); });
}
function localFields(record) {
  // Older rows could contain empty fields simply because someone opened a slot.
  if (record?.explicitFields) return record;
  return {
    ...(record?.note ? { note: record.note } : {}),
    ...(record?.photo ? { photo: record.photo } : {}),
  };
}
export function getMemory(id, published) {
  return { id, note: '', photo: null, ...published, ...localFields(cache.get(id)) };
}
// Read-modify-write in one transaction preserves a newer photo when a note saves.
export async function patchMemory(id, patch) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('memories', 'readwrite'), store = tx.objectStore('memories'); const req = store.get(id); let record;
    req.onsuccess = () => {
      record = { ...localFields(req.result), ...patch, id, explicitFields: true };
      store.put(record);
    };
    tx.oncomplete = () => { cache.set(id, record); resolve(record); }; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
  });
}
