const DB_NAME = "ivi-local-db";
const DB_VERSION = 1;
const STORES = ["subjects", "sessions", "tasks", "exams", "settings"];

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: "id" });
          if (name === "sessions") store.createIndex("startedAt", "startedAt");
          if (name === "tasks") store.createIndex("date", "date");
          if (name === "exams") store.createIndex("date", "date");
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const dbPromise = openDB();

export async function all(storeName) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}
export async function put(storeName, value) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error);
  });
}
export async function remove(storeName, id) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
export async function get(storeName, id) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, "readonly").objectStore(storeName).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}
export async function clearAll() {
  const db = await dbPromise;
  await Promise.all(STORES.map(name => new Promise((resolve, reject) => {
    const tx = db.transaction(name, "readwrite");
    tx.objectStore(name).clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  })));
}
export async function exportAll() {
  const result = { app: "IVI", schemaVersion: 1, exportedAt: new Date().toISOString(), data: {} };
  for (const name of STORES) result.data[name] = await all(name);
  return result;
}
export async function importAll(payload) {
  if (!payload || payload.app !== "IVI" || !payload.data) throw new Error("فایل پشتیبان معتبر IVI نیست.");
  await clearAll();
  for (const name of STORES) {
    const rows = Array.isArray(payload.data[name]) ? payload.data[name] : [];
    for (const row of rows) await put(name, row);
  }
}
