import { isAllowedFlowMediaUrl } from "./flowzero-utils.js";
import { findStagedOutput, getOutput, updateOutputWrite } from "./batch-output-store.js";
const KEY = "flowzero_folder_";

async function fetchThumbnail(url) {
  if(!url?.startsWith("https:")||!isAllowedFlowMediaUrl(url))throw new Error("Nguồn thumbnail không hợp lệ");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try {
    const response=await fetch(url,{credentials:"include",signal:controller.signal});
    if(!response.ok)throw new Error("Thumbnail HTTP "+response.status);
    const mime=response.headers.get("content-type")?.split(";")[0];
    if(!/^image\/(png|jpeg|webp|gif|avif)$/i.test(mime||""))throw new Error("Thumbnail không phải ảnh");
    // Bound the stream as well as Content-Length; never buffer a full video or large download.
    const reader=response.body.getReader(),chunks=[];let size=0;
    try {
      while(true){const {done,value}=await reader.read();if(done)break;
        size+=value.length;if(size>1024*1024)throw new Error("Thumbnail quá lớn");chunks.push(value);}
    }finally{await reader.cancel().catch(()=>{});}
    if(!size)throw new Error("Thumbnail trống");
    let binary="";
    for(const chunk of chunks)for(let i=0;i<chunk.length;i+=8192)binary+=String.fromCharCode(...chunk.subarray(i,i+8192));
    return `data:${mime};base64,${btoa(binary)}`;
  }finally{clearTimeout(timer);}
}
export function folderProject(value) {
  const url=new URL(value);
  return url.origin+(url.pathname.match(/^(.*?\/project\/[^/]+)/)?.[1]||url.pathname);
}
const senderFlowUrl = (sender) => {
  if (sender?.tab?.id == null) return null;
  if (sender.frameId !== undefined && sender.frameId !== 0) return null;
  for (const candidate of [sender.tab.url, sender.url]) {
    if (typeof candidate === "string" && candidate.startsWith("https://")) return candidate;
  }
  return null;
};
const flowTab = sender => {
  const url = senderFlowUrl(sender);
  if (!url) return false;
  try { return ["https://flow.google.com", "https://labs.google"].includes(new URL(url).origin); }
  catch (_) { return false; }
};

export async function folderSession(id) {
  if (typeof id !== "string" || !/^folder_[a-z0-9-]{36}$/.test(id)) throw new Error("Invalid folder session");
  const session = (await chrome.storage.session.get(KEY + id))[KEY + id];
  if (!session) throw new Error("Phiên lưu thư mục đã kết thúc. Mở lại từ Flow.");
  return session;
}

export async function requireFolderOwner(id, sender, batchId) {
  const session = await folderSession(id);
  const lease = (await chrome.storage.local.get("flowzero_batch_lease")).flowzero_batch_lease;
  const senderUrl = senderFlowUrl(sender);
  if (!flowTab(sender) || sender.id !== chrome.runtime.id || session.flowTabId !== sender.tab.id || session.project !== folderProject(senderUrl) ||
      !lease || lease.batchId !== batchId || lease.tabId !== sender.tab.id)
    throw new Error("Folder batch ownership mismatch");
  return session;
}

export async function routeFolderMessage(message, sender) {
  if (message.action === "batchOpenFolder") {
    if (!flowTab(sender)||sender.id!==chrome.runtime.id) throw new Error("Invalid Flow tab");
    if(message.sessionId){
      let session;
      try{session=await folderSession(message.sessionId);}
      catch(error){
        // Extension reload clears storage.session. Rebind only to this tab's
        // persisted queue; a page cannot attach an arbitrary old folder session.
        const key="flowzero_batch_snapshot_v2_tab_"+sender.tab.id;
        const queue=(await chrome.storage.local.get(key))[key];
        const senderUrl = senderFlowUrl(sender);
        if(!queue||queue.folderSessionId!==message.sessionId||queue.project!==folderProject(senderUrl))throw error;
        session={id:message.sessionId,flowTabId:sender.tab.id,project:queue.project};
        await chrome.storage.session.set({[KEY+session.id]:session});
      }
      if(session.flowTabId!==sender.tab.id||session.project!==folderProject(senderFlowUrl(sender)))throw new Error("Project đã thay đổi. Đóng hàng đợi cũ trước khi chọn lại.");
      return {ok:true,sessionId:session.id};
    }
    const id = "folder_" + crypto.randomUUID();
    const session = { id, flowTabId: sender.tab.id, project:folderProject(senderFlowUrl(sender)) };
    await chrome.storage.session.set({ [KEY + id]: session });
    return { ok: true, sessionId:id };
  }
  const session = await folderSession(message.sessionId);
  if (!flowTab(sender) || sender.id !== chrome.runtime.id || session.flowTabId !== sender.tab.id)
    throw new Error("Invalid folder source");
  if(folderProject(senderFlowUrl(sender))!==session.project)throw new Error("Project đã thay đổi");
  if(message.action==="folderThumbnail"){
    const result=await chrome.tabs.sendMessage(session.flowTabId,{action:"batchFolderThumbnail",sessionId:session.id,project:session.project,id:message.id});
    if(!result?.ok)throw new Error(result?.error||"Không đọc được thumbnail từ Flow");
    if(typeof result.dataUrl==="string"&&result.dataUrl.length<=100000&&/^data:image\/(png|webp|jpeg);base64,/i.test(result.dataUrl))
      return {ok:true,dataUrl:result.dataUrl};
    return {ok:true,dataUrl:await fetchThumbnail(result.url)};
  }
  await requireFolderOwner(session.id, sender, message.batchId);
  if (["folderOutputInfo","folderOutputChunk","folderOutputBegin","folderOutputFinish","folderOutputReset"].includes(message.action)) {
    const output=await getOutput(message.outputId);
    if(!output||output.cleaned!==true||output.sessionId!==session.id||output.batchId!==message.batchId||output.attemptId!==message.attemptId)
      throw new Error("File xử lý không khớp lượt tải");
    if(message.action==="folderOutputInfo")return {ok:true,size:output.blob?.size||0,filename:output.writtenFilename||output.filename,writeState:output.writeState||null};
    if(message.action!=="folderOutputChunk"){
      const state={folderOutputBegin:"writing",folderOutputFinish:"completed",folderOutputReset:"staged"}[message.action];
      await updateOutputWrite(output.id,state,message.filename);return {ok:true};
    }
    if(!output.blob)throw new Error("File đã được ghi xong");
    const offset=message.offset,chunkSize=256*1024;
    if(!Number.isSafeInteger(offset)||offset<0||offset>=output.blob.size||offset%chunkSize!==0)throw new Error("Invalid output offset");
    const bytes=new Uint8Array(await output.blob.slice(offset,offset+chunkSize).arrayBuffer());
    let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {ok:true,data:btoa(binary)};
  }
  if(message.action==="folderRecover"){
    if(typeof message.attemptId!=="string")throw new Error("Missing recovery attempt");
    const output=await findStagedOutput({sessionId:session.id,batchId:message.batchId,attemptId:message.attemptId});
    if(!output)return {ok:false,error:"Không có file đã xử lý khớp lượt này. Kiểm tra thư mục và Downloads trước khi chọn lại riêng ảnh còn thiếu."};
    if(output.writeState==="writing"||!output.writeState&&!message.legacySafe)
      return {ok:false,uncertain:true,error:"Lượt ghi file trước chưa có xác nhận hoàn tất. Kiểm tra thư mục trước khi chọn tải lại để tránh trùng file."};
    return {ok:true,outputId:output.id,filename:output.filename,kind:output.kind,completed:output.writeState==="completed"};
  }
  if (message.action === "folderArm") {
    await chrome.storage.session.set({flowzero_folder_active:{sessionId:session.id,batchId:message.batchId,
      attemptId:message.attemptId,flowTabId:session.flowTabId,project:session.project,expiresAt:Date.now()+13*60*1000}});
    return {ok:true};
  }
  if (message.action === "folderDisarm") {
    const active=(await chrome.storage.session.get("flowzero_folder_active")).flowzero_folder_active;
    if(active?.batchId===message.batchId&&active?.attemptId===message.attemptId)
      await chrome.storage.session.remove("flowzero_folder_active");
    return {ok:true};
  }
  if (["folderReady","folderWrite"].includes(message.action))
    return await chrome.tabs.sendMessage(session.flowTabId, {
      ...message, action:message.action==="folderReady"?"batchWriterReady":"batchWriterWrite",project:session.project
    });
  throw new Error("Unknown folder action");
}
