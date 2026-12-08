// Real serialized directory handles and a full browser-process restart.
// OPFS substitutes the native picker; permissions are simulated only in the
// explicit permission tests, not in persistence or disk-write checks.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const {chromium}=await import(process.env.FLOWZERO_PLAYWRIGHT_MODULE?pathToFileURL(process.env.FLOWZERO_PLAYWRIGHT_MODULE).href:"playwright");
const output=await fs.mkdtemp(path.join(os.tmpdir(),"flowzero-folder-persistence-"));
const profile=path.join(output,"profile"),name="Saved FlowZero folder",errors=[];
let context;
async function launch(){
  context=await chromium.launchPersistentContext(profile,{channel:"chromium",headless:true,reducedMotion:"reduce",
    args:[`--disable-extensions-except=${root}`,`--load-extension=${root}`]});
  await context.route('https://flow.google.com/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><title>Folder persistence QA</title></head><body><nav class="nav-header"><span class="header-title">Folder persistence QA</span></nav></body></html>'}));
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host,page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const cdp=await context.newCDPSession(page);let world;
  cdp.on('Runtime.executionContextCreated',({context:ctx})=>{
    if(ctx.name===`chrome-extension://${id}`||ctx.origin===`chrome-extension://${id}`)world=ctx.id;
  });
  await cdp.send('Runtime.enable');
  const isolated=async expression=>{
    assert.ok(world,'Content world exists');
    const result=await cdp.send('Runtime.evaluate',{expression,contextId:world,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;
  };
  async function open(){
    const launcher=page.locator('#flowzero-bot .launcher'),box=await launcher.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.getByRole('dialog',{name:'FlowZero Bot'}).waitFor();
    await page.getByRole('button',{name:'Cài đặt bot',exact:true}).click();
  }
  const state=()=>isolated(`({name:FlowZeroBotFolder.name,session:FlowZeroBotFolder.sessionId,needsPermission:FlowZeroBotFolder.needsPermission})`);
  return {page,worker,isolated,open,state};
}
try{
  let app=await launch();
  await app.page.goto('https://flow.google.com/project/persistence');await app.open();
  await app.isolated(`window.__pickerCalls=0;window.showDirectoryPicker=async()=>{
    window.__pickerCalls++;return (await navigator.storage.getDirectory()).getDirectoryHandle(${JSON.stringify(name)},{create:true});
  };void 0`);
  await app.page.locator('.folder-target button').click();
  await app.page.waitForFunction(name=>document.querySelector('#flowzero-bot').shadowRoot.querySelector('.folder-text strong')?.textContent===name,name);
  const first=await app.state();assert.equal(first.name,name);
  assert.equal(await app.isolated('window.__pickerCalls'),1);
  await app.page.reload();await app.open();
  assert.equal((await app.state()).name,name,'Reload restores the directory without a picker');
  await app.isolated(`window.showDirectoryPicker=()=>{throw new Error('Must reuse saved directory');};void 0`);
  // Simulate expired permission on a real restored handle. Re-authorizing must
  // preserve the folder, must not open a picker, and must not run a batch.
  await app.isolated(`(async()=>{window.__access='prompt';window.__permissionRequests=0;
    FileSystemHandle.prototype.queryPermission=async()=>window.__access;
    FileSystemHandle.prototype.requestPermission=async()=>{window.__permissionRequests++;return window.__access;};
    await FlowZeroBotFolder.restore(null,FlowZeroBatchMedia.projectKey(location.href));})()`);
  // A status update refreshes the bot's folder state without reaching into it.
  await app.page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await app.page.getByRole('button',{name:'Tải hàng loạt Ảnh & video',exact:true}).click();
  await app.page.getByRole('button',{name:'Cập nhật',exact:true}).click();
  await app.page.getByRole('button',{name:'Cài đặt bot',exact:true}).click();
  await app.page.getByRole('button',{name:'Cấp quyền lưu',exact:true}).click();
  await app.page.getByRole('dialog',{name:'FlowZero Bot'}).getByText('Chưa có quyền ghi vào thư mục đã nhớ.',{exact:false}).waitFor();
  assert.equal((await app.state()).name,name);assert.equal((await app.state()).needsPermission,true);
  await app.isolated(`window.__access='granted';void 0`);
  await app.page.getByRole('button',{name:'Cấp quyền lưu',exact:true}).click();
  await app.page.waitForFunction(()=>!document.querySelector('#flowzero-bot').shadowRoot.querySelector('[data-action="Cấp quyền lưu"]'));
  assert.equal((await app.state()).needsPermission,false);
  assert.equal(await app.isolated('window.__permissionRequests'),2);
  await app.page.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'remembered-folder.png')});
  // Persist panel geometry through the same real browser-process restart.
  const grip=app.page.getByRole('button',{name:'Đổi kích thước menu',exact:true});
  await grip.press('ArrowLeft');await grip.press('ArrowUp');
  const savedLayout=await app.page.getByRole('dialog',{name:'FlowZero Bot'}).boundingBox();
  assert.deepEqual((await app.worker.evaluate(()=>chrome.storage.local.get('flowzero_bot_menu_size'))).flowzero_bot_menu_size,
    {width:savedLayout.width,height:savedLayout.height});
  // Close Chromium entirely, clear session-only folder bindings, then reopen
  // the same on-disk browser profile (equivalent storage lifetime to reboot).
  await app.worker.evaluate(()=>chrome.storage.session.clear());
  await context.close();app=await launch();
  await app.page.goto('https://flow.google.com/project/after-restart');await app.open();
  const restored=await app.state();assert.equal(restored.name,name);assert.ok(restored.session);
  assert.deepEqual(await app.page.getByRole('dialog',{name:'FlowZero Bot'}).boundingBox(),savedLayout,'Panel dimensions and position survive browser restart');
  assert.equal(await app.page.locator('#flowzero-bot .launcher').isVisible(),false,'Opening the restored panel hides the mascot');
  assert.notEqual(restored.session,first.session,'Restart uses a fresh tab-owned folder session');
  assert.equal(restored.needsPermission,false);
  // Prove the deserialized handle targets the same directory and is writable.
  assert.equal(await app.isolated(`(async()=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('flowzero-bot-folder-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    const dir=await new Promise((resolve,reject)=>{const r=db.transaction('settings').objectStore('settings').get('directory');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();
    const root=await navigator.storage.getDirectory(),original=await root.getDirectoryHandle(${JSON.stringify(name)});
    if(!await dir.isSameEntry(original))return false;
    const file=await dir.getFileHandle('after-restart.txt',{create:true}),writer=await file.createWritable();
    await writer.write('persisted');await writer.close();return await(await(await original.getFileHandle('after-restart.txt')).getFile()).text()==='persisted';
  })()`),true);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ok:true,reload:true,browserProcessRestart:true,freshSession:true,sameDirectory:true,writeAfterRestart:true,expiredPermission:true,reauthorizeWithoutPicker:true,errors,output},null,2));
}catch(error){
  for(const [index,page]of (context?.pages()||[]).entries())await page.screenshot({path:path.join(output,`failure-${index}.png`)}).catch(()=>{});
  console.error('ARTIFACTS',output);throw error;
}finally{await context?.close();}
