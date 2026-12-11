const DB_NAME="ivi-local-db",DB_VERSION=2;
const STORES=["subjects","sessions","tasks","exams","settings","notes","goals","dayClosures"];
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;for(const n of STORES)if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:"id"});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
const ready=openDB();
export async function all(n){const d=await ready;return new Promise((res,rej)=>{const r=d.transaction(n).objectStore(n).getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error);});}
export async function get(n,id){const d=await ready;return new Promise((res,rej)=>{const r=d.transaction(n).objectStore(n).get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error);});}
export async function put(n,v){const d=await ready;return new Promise((res,rej)=>{const t=d.transaction(n,"readwrite");t.objectStore(n).put(v);t.oncomplete=()=>res(v);t.onerror=()=>rej(t.error);});}
export async function remove(n,id){const d=await ready;return new Promise((res,rej)=>{const t=d.transaction(n,"readwrite");t.objectStore(n).delete(id);t.oncomplete=res;t.onerror=()=>rej(t.error);});}
export async function clearAll(){const d=await ready;await Promise.all(STORES.map(n=>new Promise((res,rej)=>{const t=d.transaction(n,"readwrite");t.objectStore(n).clear();t.oncomplete=res;t.onerror=()=>rej(t.error);}))); }
export async function exportAll(){const data={};for(const n of STORES)data[n]=await all(n);return {app:"IVI",schemaVersion:2,exportedAt:new Date().toISOString(),data};}
export async function importAll(p){
 if(p?.app!=="IVI"||!p.data||typeof p.data!=="object")throw Error("فایل پشتیبان معتبر نیست.");
 const incoming={};
 for(const n of STORES){
  const rows=p.data[n]??[];
  if(!Array.isArray(rows)||rows.some(row=>!row||typeof row!=="object"||!("id" in row)))throw Error(`ساختار اطلاعات «${n}» در فایل پشتیبان معتبر نیست.`);
  incoming[n]=rows;
 }
 const d=await ready;
 await new Promise((resolve,reject)=>{
  const tx=d.transaction(STORES,"readwrite");
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error||new Error("بازیابی اطلاعات انجام نشد."));
  tx.onabort=()=>reject(tx.error||new Error("بازیابی اطلاعات لغو شد."));
  for(const n of STORES){
   const store=tx.objectStore(n);
   store.clear();
   for(const row of incoming[n])store.put(row);
  }
 });
}
