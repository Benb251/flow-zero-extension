// Restore the last directory handle from this Flow origin's IndexedDB.
// Media streams from extension storage in bounded chunks in the isolated world.
(() => {
  const tf = (key, fb) => globalThis.FlowZeroI18n?.t(key) || fb;
  let directory=null, sessionId=null, project=null, writes=Promise.resolve(), writing=false, permission="prompt";
  let loaded=false;
  const database=()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open("flowzero-bot-folder-v1",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("settings");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  async function storedDirectory(handle){
    const db=await database();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction("settings",handle?"readwrite":"readonly"),store=tx.objectStore("settings");
      const request=handle?store.put(handle,"directory"):store.get("directory");
      tx.oncomplete=()=>resolve(request.result);
      tx.onerror=tx.onabort=()=>reject(tx.error||request.error||new Error(tf("folder.saveDbError","Không lưu được thư mục")));
    });}finally{db.close();}
  }
  const completed=new Map();
  const current=()=>project===globalThis.FlowZeroBatchMedia.projectKey(location.href);
  const send=async message=>{
    const result=await chrome.runtime.sendMessage(message);
    if(!result?.ok)throw new Error(result?.error||tf("folder.connectError","Không kết nối được tiện ích"));
    return result;
  };
  globalThis.FlowZeroBotFolder={
    get name(){return directory&&current()?(directory.name||tf("folder.selectedFallback","Thư mục đã chọn")):"";},
    get sessionId(){return current()?sessionId:null;},
    get needsPermission(){return !!directory&&current()&&permission!=="granted";},
    async restore(existing,projectKey){
      if(writing)return;
      if(!loaded){
        const saved=await storedDirectory();loaded=true;
        if(saved?.kind==="directory")directory=saved;
      }
      if(!directory)return;
      permission=await directory.queryPermission({mode:"readwrite"});
      if(projectKey!==globalThis.FlowZeroBatchMedia.projectKey(location.href))return;
      // Sessions are tab/project scoped and expire with the browser. The saved
      // handle is independent: open a fresh session or rebind the current queue.
      const result=await send({action:"batchOpenFolder",sessionId:existing||undefined});
      if(projectKey!==globalThis.FlowZeroBatchMedia.projectKey(location.href))return;
      sessionId=result.sessionId;project=projectKey;
    },
    async authorize(){
      if(!directory||!current())throw new Error(tf("folder.chooseInSettings","Hãy chọn thư mục trong cài đặt bot."));
      // Call directly from the click handler, before other asynchronous work.
      permission=await directory.requestPermission({mode:"readwrite"});
      if(permission!=="granted")throw new Error(tf("folder.permissionDenied","Chưa có quyền ghi vào thư mục đã nhớ. Bấm Cấp quyền lưu để thử lại."));
    },
    async choose(existing,projectKey){
      if(writing)throw new Error(tf("folder.currentlyWriting","Đang ghi file hiện tại"));
      if(!window.showDirectoryPicker)throw new Error(tf("folder.pickerUnsupported","Trình duyệt chưa hỗ trợ chọn thư mục"));
      // Invoke before the first await to preserve the user's click activation.
      const picked=await window.showDirectoryPicker({mode:"readwrite",id:"flowzero-batch",startIn:"downloads"});
      const result=await send({action:"batchOpenFolder",sessionId:existing||undefined});
      directory=picked;sessionId=result.sessionId;project=projectKey;loaded=true;
      permission=await directory.queryPermission({mode:"readwrite"});
      try{await storedDirectory(picked);}catch(_){throw new Error(tf("folder.rememberError","Đã chọn thư mục nhưng chưa ghi nhớ được. Hãy chọn lại để lưu cho lần sau."));}
      return sessionId;
    }
  };
  async function ready(message){
    const matching=!!directory&&sessionId===message.sessionId&&project===message.project;
    if(matching)permission=await directory.queryPermission({mode:"readwrite"});
    return {ok:matching&&permission==="granted",error:tf("folder.grantBeforeResume","Cấp quyền lưu cho thư mục đã nhớ trong menu bot trước khi tiếp tục.")};
  }
  async function write(message){
    const key=[message.sessionId,message.batchId,message.attemptId,message.outputId].join("|");
    if(completed.has(key))return completed.get(key);
    if(!(await ready(message)).ok)return {ok:false,error:tf("folder.grantInBotMenu","Cấp quyền lưu cho thư mục đã nhớ trong menu bot.")};
    if((await chrome.storage.local.get("flowzero_enabled")).flowzero_enabled===false)return {ok:false,error:tf("folder.extensionDisabled","FlowZero đang tắt")};
    const request={sessionId:message.sessionId,batchId:message.batchId,attemptId:message.attemptId,outputId:message.outputId};
    const info=await send({...request,action:"folderOutputInfo"});
    if(info.writeState==="completed")return {ok:true,filename:info.filename};
    if(info.writeState==="writing")return {ok:false,uncertain:true,error:tf("folder.uncertainWrite","Lượt ghi trước chưa rõ kết quả. Kiểm tra thư mục trước khi tải lại.")};
    await send({...request,action:"folderOutputBegin"});
    writing=true;
    try{
      async function* chunks(){
        for(let offset=0;offset<info.size;offset+=256*1024){
          const result=await send({...request,action:"folderOutputChunk",offset});
          const binary=atob(result.data),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
          if(bytes.length!==Math.min(256*1024,info.size-offset))throw new Error(tf("folder.incompleteTransfer","File truyền thiếu dữ liệu"));
          yield bytes;
        }
      }
      const filename=await globalThis.FlowZeroBatchFiles.writeUniqueFile(directory,chunks(),info.filename);
      const result={ok:true,filename};completed.set(key,result);
      await send({...request,action:"folderOutputFinish",filename}).catch(()=>{});
      return result;
    }catch(error){
      if(!error.uncertain)await send({...request,action:"folderOutputReset"}).catch(()=>{});
      return {ok:false,uncertain:!!error.uncertain,error:error.message};
    }
    finally{writing=false;}
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id||sender.tab||!["batchWriterReady","batchWriterWrite"].includes(message.action))return;
    if(message.action==="batchWriterReady")ready(message).then(respond,error=>respond({ok:false,error:error.message}));
    else{
      const job=writes.then(()=>write(message));writes=job.catch(()=>{});
      job.then(respond,error=>respond({ok:false,uncertain:!!error.uncertain,error:error.message}));
    }
    return true;
  });
})();
