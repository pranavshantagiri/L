/* IndexedDB blob storage — keeps photos/files out of JSON state. */
const BlobStore = (() => {
  const DB_NAME = "lifeOS";
  const DB_VER = 1;
  const STORE = "blobs";
  let _db = null;

  function openDB() {
    if (_db) return Promise.resolve(_db);
    if (typeof indexedDB === "undefined") return Promise.reject(new Error("No IndexedDB"));
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => { _db = req.result; resolve(_db); };
      req.onerror = () => reject(req.error);
    });
  }

  async function put(id, blob) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(blob, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function get(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function del(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function putDataUrl(id, dataUrl) {
    const blob = await dataUrlToBlob(dataUrl);
    return put(id, blob);
  }

  async function getObjectUrl(id) {
    const blob = await get(id);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  }

  async function estimateBytes() {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        let total = 0;
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).openCursor();
        req.onsuccess = (e) => {
          const cur = e.target.result;
          if (cur) {
            const v = cur.value;
            total += (v && v.size) || 0;
            cur.continue();
          } else resolve(total);
        };
        req.onerror = () => resolve(0);
      });
    } catch (_) { return 0; }
  }

  return { put, get, del, putDataUrl, getObjectUrl, dataUrlToBlob, estimateBytes };
})();
