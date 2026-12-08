import test from "node:test";
import assert from "node:assert/strict";
import { requireFolderOwner, routeFolderMessage } from "../lib/batch-folder-router.js";

test("folder messages enforce inline writer, source tab, project and active lease",async()=>{
  const id="folder_00000000-0000-0000-0000-000000000001";
  const base="chrome-extension://test-extension/";
  const session={id,flowTabId:1,project:"https://flow.google.com/project/a"};
  const local={flowzero_batch_lease:{batchId:"batch-1",tabId:1}};
  const sessions={["flowzero_folder_"+id]:session};
  let calls=0;
  globalThis.chrome={runtime:{id:"test-extension",getURL:value=>base+value},
    storage:{session:{async get(key){return{[key]:sessions[key]};}},local:{async get(){return local;}}},
    tabs:{async get(){return{url:session.project};},async sendMessage(tabId,message){calls++;return{ok:true,tabId,message};}}};
  const source={id:"test-extension",tab:{id:1,url:session.project}};
  const page={id:"test-extension",tab:{id:2},url:base+"scripts/batch-folder.html?session="+id};
  assert.equal((await requireFolderOwner(id,source,"batch-1")).id,id);
  await assert.rejects(requireFolderOwner(id,{...source,tab:{id:9,url:session.project}},"batch-1"),/ownership/);
  await assert.rejects(requireFolderOwner(id,source,"batch-2"),/ownership/);
  await assert.rejects(requireFolderOwner(id,{...source,tab:{id:1,url:"https://flow.google.com/project/b"}},"batch-1"),/ownership/);
  const result=await routeFolderMessage({action:"folderReady",sessionId:id,batchId:"batch-1"},source);
  assert.equal(result.tabId,1);assert.equal(result.message.project,session.project);
  assert.equal(result.message.action,"batchWriterReady");
  const existing=await routeFolderMessage({action:"batchOpenFolder",sessionId:id},source);
  assert.equal(existing.sessionId,id); // Reuse in place; no tabs.create API exists in the mock.
  await assert.rejects(routeFolderMessage({action:"batchOpenFolder",sessionId:id},{...source,tab:{id:3,url:session.project}}),/Project/);
  await assert.rejects(routeFolderMessage({action:"folderWrite",sessionId:id,batchId:"batch-1"},page),/Invalid folder source/);
  assert.equal(calls,1);
  chrome.tabs.sendMessage=async(tabId,message)=>{
    assert.equal(tabId,1);
    assert.equal(message.action,"batchFolderThumbnail");
    assert.equal(message.id,"media-1");
    assert.equal(message.url,undefined); // Never fetch a URL supplied by the folder page.
    return {ok:true,dataUrl:"data:image/webp;base64,AAAA"};
  };
  const preview=await routeFolderMessage({action:"folderThumbnail",sessionId:id,id:"media-1",url:"https://untrusted.invalid/private"},source);
  assert.equal(preview.dataUrl,"data:image/webp;base64,AAAA");
  await assert.rejects(routeFolderMessage({action:"folderThumbnail",sessionId:id,id:"media-1"},{...source,tab:{id:3,url:session.project}}),/Invalid folder source/);
  chrome.tabs.sendMessage=async()=>({ok:true,url:"https://untrusted.invalid/image.png"});
  await assert.rejects(routeFolderMessage({action:"folderThumbnail",sessionId:id,id:"media-1"},source),/không hợp lệ/);
});

test("folder router falls back to sender.url when sender.tab.url is missing and rejects subframes",async()=>{
  const id="folder_00000000-0000-0000-0000-000000000002";
  const projectUrl="https://flow.google.com/project/a";
  const sessions={};
  const local={flowzero_batch_lease:{batchId:"batch-2",tabId:1}};
  globalThis.chrome={
    runtime:{id:"test-extension"},
    storage:{
      session:{
        async get(key){return{[key]:sessions[key]};},
        async set(obj){Object.assign(sessions,obj);}
      },
      local:{async get(){return local;}}
    },
    tabs:{async sendMessage(tabId,message){return{ok:true,tabId,message};}}
  };

  const fallbackSender={id:"test-extension",tab:{id:1},frameId:0,url:projectUrl};
  const opened=await routeFolderMessage({action:"batchOpenFolder"},fallbackSender);
  assert.equal(opened.ok,true);
  assert.match(opened.sessionId,/^folder_/);

  const owner=await requireFolderOwner(opened.sessionId,fallbackSender,"batch-2");
  assert.equal(owner.id,opened.sessionId);

  const ready=await routeFolderMessage({action:"folderReady",sessionId:opened.sessionId,batchId:"batch-2"},fallbackSender);
  assert.equal(ready.tabId,1);
  assert.equal(ready.message.action,"batchWriterReady");

  const subframeSender={id:"test-extension",tab:{id:1},frameId:1,url:projectUrl};
  await assert.rejects(routeFolderMessage({action:"batchOpenFolder"},subframeSender),/Invalid Flow tab/);
  await assert.rejects(requireFolderOwner(opened.sessionId,subframeSender,"batch-2"),/ownership/);

  const nonFlowSender={id:"test-extension",tab:{id:1},frameId:0,url:"https://example.com/project/a"};
  await assert.rejects(routeFolderMessage({action:"batchOpenFolder"},nonFlowSender),/Invalid Flow tab/);

  const mismatchedTabUrl={id:"test-extension",tab:{id:1,url:"https://example.com/"},frameId:0,url:projectUrl};
  await assert.rejects(routeFolderMessage({action:"batchOpenFolder"},mismatchedTabUrl),/Invalid Flow tab/);
});
