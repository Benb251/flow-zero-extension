// Shared only by extension pages, the worker and the offscreen processor.
// Media is staged in extension IndexedDB; the bot reads bounded chunks.
const DB_NAME = "flowzero-batch-output-v1";
const STORE = "outputs";

async function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(mode, operation) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Media storage aborted"));
    });
  } finally { db.close(); }
}

export function putOutput(record) {
  if (!(record.blob instanceof Blob) || !record.blob.size || !record.id)
    throw new Error("Empty batch output");
  return transaction("readwrite", store => store.put({ ...record, writeState:"staged", createdAt: Date.now() }));
}
export const getOutput = id => transaction("readonly", store => store.get(id));
export const deleteOutput = id => transaction("readwrite", store => store.delete(id));
export async function updateOutputWrite(id, state, filename) {
  const db=await database();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),request=store.get(id);
      let failure;
      request.onsuccess=()=>{
        const row=request.result;
        if(!row||row.cleaned!==true||row.writeState==="completed"||
          (state==="writing"&&row.writeState&&row.writeState!=="staged")||
          (state!=="writing"&&row.writeState!=="writing")){
          failure=new Error("Trạng thái ghi file không còn hợp lệ");tx.abort();return;
        }
        // Keep a small durable receipt after close(), even if its response is
        // lost. Recovery can acknowledge the file without writing it twice.
        store.put({...row,writeState:state,...(state==="completed"?{blob:null,writtenFilename:filename}:{} )});
      };
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(failure||tx.error);
    });
  }finally{db.close();}
}
export async function findStagedOutput({ sessionId, batchId, attemptId }) {
  const db=await database();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,"readonly"),request=tx.objectStore(STORE).openCursor();
      let found=null,ambiguous=false;
      request.onsuccess=()=>{
        const cursor=request.result;if(!cursor)return;
        const row=cursor.value;
        if(row.sessionId===sessionId&&row.batchId===batchId&&row.attemptId===attemptId&&row.cleaned===true){
          if(found)ambiguous=true;
          found={id:row.id,filename:row.writtenFilename||row.filename,kind:row.kind,writeState:row.writeState||null};
        }
        cursor.continue();
      };
      tx.oncomplete=()=>resolve(ambiguous?null:found);
      tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Media lookup aborted"));
    });
  }finally{db.close();}
}
export async function pruneOutputs() {
  const db = await database();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const request = tx.objectStore(STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (Date.now() - cursor.value.createdAt > 24 * 60 * 60 * 1000) cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Media cleanup aborted"));
    });
  } finally { db.close(); }
}
