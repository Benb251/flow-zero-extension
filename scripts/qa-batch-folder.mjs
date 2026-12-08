// Integration smoke with an unpacked MV3 extension and a controlled Flow page.
// FLOWZERO_PLAYWRIGHT_MODULE may point to an installed playwright/index.mjs.
// The native folder picker is substituted with real browser OPFS handles.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const {chromium}=await import(process.env.FLOWZERO_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.FLOWZERO_PLAYWRIGHT_MODULE).href : "playwright");
const output=await fs.mkdtemp(path.join(os.tmpdir(),"flowzero-folder-qa-"));
const profile=path.join(output,"profile");
await fs.mkdir(path.join(profile,"Default"),{recursive:true});
await fs.writeFile(path.join(profile,"Default","Preferences"),JSON.stringify({download:{prompt_for_download:true}}));
const context=await chromium.launchPersistentContext(profile,{channel:"chromium",headless:true,reducedMotion:"reduce",
  args:[`--disable-extensions-except=${root}`,`--load-extension=${root}`]});
const errors=[];let browserDownloads=0;
context.on("page",page=>{page.on("pageerror",error=>errors.push(error.message));page.on("download",()=>browserDownloads++);});
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function png(raw,width,height){
  const chunk=(type,data)=>{const content=Buffer.concat([Buffer.from(type),data]);const length=Buffer.alloc(4);length.writeUInt32BE(data.length);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(content));return Buffer.concat([length,content,crc]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const rows=[];for(let y=0;y<height;y++)rows.push(Buffer.from([0]),raw.subarray(y*width*4,(y+1)*width*4));
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(Buffer.concat(rows))),chunk("IEND",Buffer.alloc(0))]);
}
try {
  const image=png(await fs.readFile(path.join(root,"tests/fixtures/real-flow-512x382.rgba")),512,382);
  const dataUrl="data:image/png;base64,"+image.toString("base64");
  const worker=context.serviceWorkers()[0]||await context.waitForEvent("serviceworker");
  const extensionId=new URL(worker.url()).host;
  await worker.evaluate(()=>chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local")return;
    for(const [key,change]of Object.entries(changes))if(key.startsWith("flowzero_batch_snapshot_v2_tab_")&&change.newValue?.items?.length&&change.newValue.items.every(item=>item.status==="completed"))
      globalThis.__qaCompletedSnapshot={key,queue:change.newValue};
  }));
  await context.route("https://lh3.googleusercontent.com/**",route=>route.fulfill({contentType:"image/png",body:image}));
  await context.route("https://flow.google.com/**",route=>{
    if(new URL(route.request().url()).pathname.startsWith("/asb/")) {
      // Mirrors Flow's page-authenticated image route: a direct extension <img>
      // must not be treated as proof that previews work.
      const fromFlow=route.request().headers().referer?.startsWith("https://flow.google.com/");
      return route.fulfill(fromFlow?{contentType:"image/png",body:image}:{status:403,body:"Page context required"});
    }
    return route.fulfill({contentType:"text/html; charset=utf-8",body:`<!doctype html><html><head><meta charset="utf-8"><title>Flow batch fixture</title><style>body{font:16px system-ui;background:#0a0f0d;color:#d7e6de;padding:20px}flow-grid-tile-container,flow-tile-container{display:inline-block;pointer-events:none}flow-tile-container{width:300px;height:270px;margin:12px;position:relative}.container{pointer-events:auto}flow-tile-container img{width:280px;height:200px;object-fit:contain}button{padding:8px}mat-icon{display:none}[hidden]{display:none!important}[role=menu]{position:fixed;right:20px;top:20px;padding:20px;background:white}</style></head><body><nav class="nav-header" style="display:flex;align-items:center;gap:8px;height:40px"><button aria-label="Home">⌂</button><span class="header-title" style="display:flex;align-items:center"><span role="heading" aria-level="1" style="position:absolute;clip-path:inset(50%)">Controlled Flow media fixture</span><flow-editable-text><input aria-label="Project title" value="Controlled Flow media fixture" style="background:transparent;border:0;color:inherit;font:inherit;width:240px"></flow-editable-text></span></nav>
    ${[1,2,3].map(i=>`<flow-grid-tile-container><flow-tile-container data-media-id="test-media-${i}"><div class="container"><flow-image-tile><img alt="Ô hiển thị hình ảnh của người dùng" src="https://flow.google.com/asb/test-${i}=s512-rw"><span class="footer-title">Ảnh kiểm thử ${i}</span><flow-image-hotbar><flow-hotbar-container>${i!==2?'<button aria-label="Favorite"><mat-icon>favorite</mat-icon></button>':''}${i===1?'<button aria-label="Reuse prompt"><mat-icon>redo</mat-icon></button>':''}<button aria-label="More options" aria-haspopup="menu" onclick="openMenu(${i})"><mat-icon>more_vert</mat-icon>More options</button></flow-hotbar-container></flow-image-hotbar></flow-image-tile></div></flow-tile-container></flow-grid-tile-container>`).join("")}
    <div id="menu" role="menu" hidden><button role="menuitem" onclick="downloadAction()">Download</button></div><div id="quality-menu" role="menu" hidden><button role="menuitem" onclick="download()">2K</button></div>
    <script>let current;window.nativeCount=0;window.nativeItems=[];window.directMode='normal';function openMenu(i){current=i;document.querySelector('#menu').hidden=false;document.querySelector('#quality-menu').hidden=true}function downloadAction(){if(current===3){document.querySelector('#menu').hidden=true;if(window.directMode!=='none')setTimeout(download,40);}else document.querySelector('#quality-menu').hidden=false;}function download(){window.nativeCount++;window.nativeItems.push(current);document.querySelector('#menu').hidden=true;document.querySelector('#quality-menu').hidden=true;const a=document.createElement('a');a.href=${JSON.stringify(dataUrl)};a.download='same-name.png';a.click();}</script></body></html>`});});
  const flow=await context.newPage();
  flow.on("dialog",dialog=>dialog.accept());
  const cdp=await context.newCDPSession(flow);let isolatedId;
  cdp.on("Runtime.executionContextCreated",({context:ctx})=>{
    if(ctx.name===`chrome-extension://${extensionId}`||ctx.origin===`chrome-extension://${extensionId}`)isolatedId=ctx.id;
  });
  await cdp.send("Runtime.enable");
  async function isolated(expression){
    assert.ok(isolatedId,"Extension isolated world exists");
    const result=await cdp.send("Runtime.evaluate",{expression,contextId:isolatedId,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;
  }
  const picker=()=>isolated('window.showDirectoryPicker=async()=>navigator.storage.getDirectory();void 0');
  const stored=()=>worker.evaluate(async()=>{
    const data=await chrome.storage.local.get(null),key=Object.keys(data).find(k=>k.startsWith("flowzero_batch_snapshot_v2_tab_"));
    return {key,queue:data[key]};
  });
  async function openBot(){
    const launcher=flow.locator('#flowzero-bot').locator('.launcher');
    // Escape/X intentionally stays closed until a fresh pointer entry.
    if(await launcher.getAttribute('aria-expanded')==='false'){
      await flow.mouse.move(0,0);
      const box=await launcher.boundingBox();await flow.mouse.move(box.x+box.width/2,box.y+box.height/2);
    }
    await flow.getByRole('dialog',{name:'FlowZero Bot'}).waitFor();
  }
  let capturedSettings=false;
  async function chooseFolder(expected='Thư mục đã chọn'){
    await flow.getByRole('button',{name:'Cài đặt bot',exact:true}).click();
    await flow.locator('.folder-target button').click();
    await flow.waitForFunction(expected=>{
      const root=document.querySelector('#flowzero-bot').shadowRoot;
      return root.querySelector('.folder-text strong')?.textContent===expected&&!root.querySelector('.folder-target button').disabled;
    },expected);
    if(!capturedSettings){await flow.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'bot-settings.png')});capturedSettings=true;}
    await flow.getByRole('button',{name:'Quay lại',exact:true}).click();
    assert.equal(await flow.locator('.folder-target').count(),0);
  }
  async function waitDone(count=3){
    await flow.waitForFunction(count=>{
      const root=document.querySelector('#flowzero-bot')?.shadowRoot;
      return root?.querySelector('canvas[data-state=done]')&&root?.querySelector('.home-view');
    },count,{timeout:90000});
    assert.match((await isolated('FlowZeroBotStatus.notice'))?.text||'',new RegExp(`Đã lưu đủ ${count} file`));
    assert.equal((await stored()).queue,null);
    assert.equal(await flow.getByRole('tab',{name:'Hàng đợi',exact:true}).count(),0);
    assert.equal(await flow.locator('canvas[data-state=done]').count(),1);
    assert.equal(await flow.locator('.flowzero-toast').count(),0);
    assert.equal(await flow.locator('.progress-page').count(),0,'Completed downloads return the main menu to home');
    await flow.getByRole('button',{name:'Tải hàng loạt Ảnh & video',exact:true}).click();
    assert.equal(await flow.locator('.media-card input:checked').count(),0);
    assert.equal(await worker.evaluate(async()=>(await chrome.storage.local.get('flowzero_batch_lease')).flowzero_batch_lease??null),null);
  }
  await flow.goto("https://flow.google.com/project/qa-batch");
  assert.equal(await flow.locator('#flowzero-batch-toolbar').count(),0);
  const imageQuick=flow.locator('flow-tile-container').first().locator('.flowzero-btn-wrapper');
  await imageQuick.waitFor({state:'attached'});
  assert.deepEqual(await imageQuick.locator('.flowzero-menu-item').evaluateAll(items=>items.map(item=>item.dataset.quality)),['1k','2k']);
  assert.equal(await imageQuick.locator('[data-quality="720p"]').count(),0);
  const uploadedQuick=flow.locator('flow-tile-container').nth(2).locator('.flowzero-btn-wrapper');
  assert.equal(await uploadedQuick.locator('.flowzero-main-btn').getAttribute('aria-label'),'Tải ảnh Gốc');
  assert.equal(await uploadedQuick.locator('.flowzero-dropdown-menu').count(),0);
  const firstCard=flow.locator('flow-tile-container').first();await firstCard.hover();
  await imageQuick.locator('.flowzero-main-btn').hover();
  await firstCard.screenshot({path:path.join(output,'quick-image.png')});
  await flow.mouse.move(0,0);

  await openBot();
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).waitFor();
  const hoverLauncher=flow.locator('#flowzero-bot').locator('.launcher');
  const hoverMenu=flow.getByRole('dialog',{name:'FlowZero Bot'});
  const launcherRect=await flow.locator('#flowzero-bot').boundingBox(),menuRect=await hoverMenu.boundingBox();
  assert.equal(await hoverLauncher.isVisible(),false,'The mascot hides while its menu is open');
  // Crossing the small gap must not collapse the menu before entry.
  await flow.mouse.move(launcherRect.x+44,launcherRect.y-7);
  await flow.waitForTimeout(100);
  assert.equal(await hoverLauncher.getAttribute('aria-expanded'),'true');
  await flow.mouse.move(menuRect.x+menuRect.width/2,menuRect.y+menuRect.height-25);
  await flow.waitForTimeout(350);
  assert.equal(await hoverLauncher.getAttribute('aria-expanded'),'true');
  // Interacting with the panel must not toggle it closed.
  await hoverMenu.locator('header h2').click();
  assert.equal(await hoverLauncher.getAttribute('aria-expanded'),'true');
  await flow.mouse.move(0,0);
  await flow.waitForTimeout(500);
  assert.equal(await hoverLauncher.getAttribute('aria-expanded'),'true','Hover leave should allow more than 500ms');
  await hoverMenu.waitFor({state:'hidden'});
  const focusBefore=await flow.evaluate(()=>document.activeElement?.tagName);
  {const box=await hoverLauncher.boundingBox();await flow.mouse.move(box.x+box.width/2,box.y+box.height/2);}await hoverMenu.waitFor();
  assert.equal(await flow.evaluate(()=>document.activeElement?.tagName),focusBefore);
  const headerButtons=flow.locator('#flowzero-bot header .icon');
  async function assertIconsCentered(){
    const positions=await headerButtons.evaluateAll(buttons=>buttons.map(button=>{
      const box=button.getBoundingClientRect(),icon=button.querySelector('svg').getBoundingClientRect();
      return {dx:Math.abs(box.x+box.width/2-icon.x-icon.width/2),dy:Math.abs(box.y+box.height/2-icon.y-icon.height/2),width:box.width,height:box.height};
    }));
    assert.equal(positions.length,2);
    for(const item of positions){assert.ok(item.dx<.5&&item.dy<.5,'Header icons must sit in the exact center');assert.equal(item.width,item.height);}
    return positions;
  }
  const headerGeometry=await assertIconsCentered();
  await flow.emulateMedia({reducedMotion:'no-preference'});
  const settingsButton=flow.getByRole('button',{name:'Cài đặt bot',exact:true});
  await settingsButton.hover();
  await settingsButton.locator('svg').evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));});
  assert.notEqual(await settingsButton.locator('svg').evaluate(el=>getComputedStyle(el).transform),'none');
  assert.deepEqual((await assertIconsCentered()).map(({width,height})=>({width,height})),headerGeometry.map(({width,height})=>({width,height})),'Hover must not shift button geometry');
  await hoverMenu.locator('header').screenshot({path:path.join(output,'header-settings-hover.png')});
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).hover();
  await headerButtons.last().locator('svg').evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));});
  await assertIconsCentered();
  await flow.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await headerButtons.last().locator('svg').evaluate(el=>getComputedStyle(el).transform),'none');
  await hoverMenu.locator('header').screenshot({path:path.join(output,'header-aligned.png')});

  await flow.screenshot({path:path.join(output,'bot-menu.png'),animations:'disabled',clip:{x:flow.viewportSize().width-420,y:0,width:420,height:flow.viewportSize().height}});
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).focus();
  await flow.keyboard.press('Escape');
  assert.equal(await flow.getByRole('button',{name:'Mở FlowZero Bot',exact:true}).getAttribute('aria-expanded'),'false');
  await hoverLauncher.press('Enter');await hoverMenu.waitFor();
  await flow.keyboard.press('Escape');await hoverMenu.waitFor({state:'hidden'});
  await openBot();
  assert.equal(await flow.locator('.home-card').count(),5);
  assert.equal(await flow.locator('.home-card:disabled').count(),4);
  await flow.getByRole('button',{name:'Tải hàng loạt Ảnh & video',exact:true}).click();
  assert.equal(await flow.locator('.flowzero-batch-checkbox').count(),0);
  assert.equal(await flow.getByRole('button',{name:'Chọn media trên Flow',exact:true}).count(),0);
  assert.equal(await flow.getByRole('button',{name:'Tải qua trình duyệt',exact:true}).count(),0);
  assert.equal(await flow.locator('.folder-target').count(),0);
  assert.equal(await flow.getByText('Media đẹp. Không watermark.',{exact:true}).count(),0);
  const fixedMenu=flow.getByRole('dialog',{name:'FlowZero Bot'});
  const initialBox=await fixedMenu.boundingBox();
  async function assertSaveVisible(){
    const metrics=await flow.getByRole('dialog',{name:'FlowZero Bot'}).evaluate(menu=>{
      const button=menu.querySelector('[data-action="Bắt đầu lưu"]'),grid=menu.querySelector('.media-grid'),body=menu.querySelector('.menu-body');
      if(!button)return null;
      const outer=menu.getBoundingClientRect(),rect=button.getBoundingClientRect();
      return {inside:rect.top>=outer.top&&rect.bottom<=outer.bottom,bodyOverflow:body.scrollHeight>body.clientHeight+1,buttonTop:rect.top,buttonBottom:rect.bottom,gridScroll:grid.scrollHeight>grid.clientHeight+1};
    });
    assert.ok(metrics?.inside,'Download button must be fully inside the menu without scrolling');
    assert.equal(metrics.bodyOverflow,false,'Only the list may scroll, never the media body');
    return metrics;
  }
  async function assertMenuBox(expected){
    const actual=await fixedMenu.boundingBox();
    for(const key of ['x','y','width','height'])assert.ok(Math.abs(actual[key]-expected[key])<1,`Menu ${key} moved: ${actual[key]} vs ${expected[key]}`);
    if(await flow.locator('.media-view').count())await assertSaveVisible();
  }
  assert.equal(await flow.getByRole('tab',{name:'Hàng đợi',exact:true}).count(),0);
  await flow.getByRole('button',{name:'Cài đặt bot',exact:true}).click();await assertMenuBox(initialBox);
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();await assertMenuBox(initialBox);
  const sourceFilter=flow.getByRole('tablist',{name:'Lọc nguồn media'});
  assert.equal(await sourceFilter.getByRole('tab').count(),3);
  assert.deepEqual(await sourceFilter.getByRole('tab').allTextContents(),['Tất cả','Trong Flow','Tải lên']);
  async function assertSingleFilterLabels(){
    assert.deepEqual(await sourceFilter.evaluate(track=>{
      const walker=document.createTreeWalker(track,NodeFilter.SHOW_TEXT),labels=[];
      while(walker.nextNode()){const label=walker.currentNode.textContent.trim();if(label)labels.push(label);}
      return labels;
    }),['Tất cả','Trong Flow','Tải lên'],'Render each filter label once; a clipped duplicate layer overprints the font');
  }
  await assertSingleFilterLabels();
  assert.equal(await flow.getByRole('combobox',{name:'Lọc nguồn media'}).count(),0);
  // Filtering must not remount the quality buttons or restart their skin
  // transitions. Keep the connected footer even while Uploads hides quality.
  await flow.locator('.qualities').evaluate(group=>{
    window.__qaQualityGroup=group;
    window.__qaQualityButtons=Array.from(group.querySelectorAll('button'));
    window.__qaQualitySkins=window.__qaQualityButtons.map(button=>{
      const style=getComputedStyle(button.querySelector('span'));
      return {background:style.backgroundColor,color:style.color};
    });
  });
  async function assertQualityStable(visible=true){
    assert.equal(await flow.locator('.qualities').evaluate((group,visible)=>{
      const buttons=Array.from(group.querySelectorAll('button'));
      return group===window.__qaQualityGroup&&group.isConnected&&
        buttons.every((button,index)=>button===window.__qaQualityButtons[index])&&
        (!visible||buttons.every((button,index)=>{
          const skin=button.querySelector('span'),style=getComputedStyle(skin),before=window.__qaQualitySkins[index];
          return style.backgroundColor===before.background&&style.color===before.color&&skin.getAnimations().length===0;
        }));
    },visible),true,'Filters must preserve quality DOM and settled skin colors');
  }
  // The selected background slides rather than being repainted on each tab.
  // Rapid changes must finish aligned, with stable menu geometry.
  await flow.emulateMedia({reducedMotion:'no-preference'});
  await sourceFilter.getByRole('tab',{name:'Trong Flow',exact:true}).click();
  const sliding=await sourceFilter.locator('.source-indicator').evaluate(el=>({
    animated:el.getAnimations().some(a=>a.playState==='running'),
    selected:el.parentElement.querySelector('[aria-selected=true]').textContent
  }));
  assert.equal(sliding.animated,true);assert.equal(sliding.selected,'Trong Flow');
  await assertSingleFilterLabels();
  await assertQualityStable();
  assert.equal(await flow.locator('.media-grid').evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),true);

  await sourceFilter.getByRole('tab',{name:'Tải lên',exact:true}).click();
  await assertQualityStable(false);
  await sourceFilter.getByRole('tab',{name:'Tất cả',exact:true}).click();
  await assertQualityStable();
  await sourceFilter.locator('.source-indicator').evaluate(async el=>{
    await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));
  });
  const aligned=await sourceFilter.locator('.source-indicator').evaluate(el=>{
    const a=el.getBoundingClientRect(),b=el.parentElement.querySelector('[aria-selected=true]').getBoundingClientRect();
    return Math.abs(a.left-b.left)<1&&Math.abs(a.width-b.width)<1;
  });assert.equal(aligned,true);await assertMenuBox(initialBox);
  await flow.getByRole('button',{name:'Cài đặt bot',exact:true}).click();
  assert.equal(await flow.locator('.menu-body').evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),true);
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();
  await flow.locator('.menu-body').evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));});
  await assertMenuBox(initialBox);
  await isolated(`FlowZeroBotStatus.report({text:'QA status refresh',type:'info'});void 0`);
  assert.equal(await flow.locator('.media-grid').evaluate(el=>el.getAnimations().length),0,'Status update must not start a page transition');
  await isolated(`FlowZeroBotStatus.reset();void 0`);
  await flow.emulateMedia({reducedMotion:'reduce'});

  await sourceFilter.getByRole('tab',{name:'Trong Flow',exact:true}).click();await assertMenuBox(initialBox);
  assert.equal(await flow.locator('.media-grid').evaluate(el=>el.getAnimations().length),0,'Reduced motion skips transitions');
  assert.equal(await flow.getByRole('group',{name:'Chất lượng ảnh hàng loạt'}).count(),1);
  assert.equal(await flow.locator('.media-card').count(),1);
  assert.equal(await flow.locator('.media-card[data-origin=generated]').count(),1);
  await flow.getByRole('button',{name:'Chọn tất cả',exact:true}).click();
  assert.equal(await flow.locator('.media-card input:checked').count(),1);
  await sourceFilter.getByRole('tab',{name:'Tải lên',exact:true}).click();await assertMenuBox(initialBox);
  assert.equal(await flow.getByRole('group',{name:'Chất lượng ảnh hàng loạt'}).count(),0);
  for(const quality of ['1K','2K','4K'])assert.equal(await flow.getByRole('button',{name:quality,exact:true}).count(),0);
  assert.equal(await flow.locator('.media-card').count(),1);
  assert.equal(await flow.locator('.media-card input:checked').count(),0);
  assert.equal(await flow.locator('.media-card[data-origin=uploaded]').count(),1);
  await flow.getByRole('button',{name:'Chọn tất cả',exact:true}).click();
  await flow.getByRole('button',{name:'Bỏ chọn',exact:true}).click();
  await sourceFilter.getByRole('tab',{name:'Tất cả',exact:true}).click();await assertMenuBox(initialBox);
  assert.equal(await flow.locator('.media-card').count(),3);
  assert.equal(await flow.locator('.media-card[data-origin=unknown]').count(),1);
  assert.equal(await flow.getByRole('group',{name:'Chất lượng ảnh hàng loạt'}).count(),1);
  // Toggle page selection beside the editable project name; clear all selected
  // media on exit and recover the button after Flow remounts the header.
  const projectSelect=flow.getByRole('button',{name:'Chọn',exact:true});
  await projectSelect.waitFor();
  assert.equal(await projectSelect.getAttribute('aria-pressed'),'false');
  assert.equal(await projectSelect.innerText(),'Chọn');
  const selectWidth=(await projectSelect.boundingBox()).width;
  assert.equal(await flow.locator('.flowzero-batch-checkbox').count(),0);
  assert.equal(await projectSelect.evaluate(el=>el.previousElementSibling.matches('.header-title')),true);
  await flow.getByRole('button',{name:'Cài đặt bot',exact:true}).click();
  assert.equal(await flow.getByRole('checkbox',{name:'Chọn trực tiếp trên Flow',exact:true}).count(),0);
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();
  await projectSelect.click();
  assert.equal(await projectSelect.innerText(),'Chọn');
  assert.equal((await projectSelect.boundingBox()).width,selectWidth,'Selection state must not shift header controls');
  const checks=flow.locator('.flowzero-batch-checkbox');
  await checks.first().waitFor();
  await flow.evaluate(()=>{window.qaCardOpens=0;document.querySelector('flow-image-tile').addEventListener('click',()=>window.qaCardOpens++);});
  const firstImage=flow.locator('flow-tile-container').first().locator('img:not(.flowzero-logo-icon)');
  await firstImage.click();assert.equal(await checks.first().getAttribute('aria-pressed'),'true');
  assert.equal(await flow.evaluate(()=>window.qaCardOpens),0,'Selecting a card must not open the Flow editor');
  assert.equal(await flow.locator('flow-tile-container').first().evaluate(el=>el.classList.contains('flowzero-card-selected')),true);
  await firstImage.click();assert.equal(await checks.first().getAttribute('aria-pressed'),'false');
  await checks.first().press('Space');assert.equal(await checks.first().getAttribute('aria-pressed'),'true');
  const projectDownload=flow.locator('#flowzero-project-download');
  assert.equal(await projectDownload.count(),0,'One selected item does not show the batch download button');
  await flow.locator('flow-tile-container').nth(1).locator('img:not(.flowzero-logo-icon)').click();
  assert.equal(await projectDownload.getAttribute('aria-label'),'Tải xuống 2 media đã chọn');
  assert.equal(await projectDownload.evaluate(el=>el.previousElementSibling.id),'flowzero-project-select');
  // With no remembered directory, the header control opens folder settings
  // and leaves the selection intact until the user chooses a destination.
  await projectDownload.hover();
  const headerMenu=flow.getByRole('menu',{name:'Chọn chất lượng tải xuống'});
  await headerMenu.waitFor();
  assert.equal(await projectDownload.getAttribute('aria-expanded'),'true');
  assert.deepEqual(await headerMenu.getByRole('menuitem').allTextContents(),['1K','2K','4K']);
  assert.equal(await headerMenu.getByText('Tải 2 file').count(),0);
  await flow.screenshot({path:path.join(output,'header-hover-menu.png')});
  const triggerBox=await projectDownload.boundingBox(),headerMenuBox=await headerMenu.boundingBox();
  await flow.mouse.move(triggerBox.x+triggerBox.width/2,triggerBox.y+triggerBox.height+3);
  await flow.waitForTimeout(120);assert.equal(await headerMenu.isVisible(),true,'Menu stays open across the hover gap');
  await flow.mouse.move(headerMenuBox.x+15,headerMenuBox.y+15);
  await flow.waitForTimeout(350);assert.equal(await headerMenu.isVisible(),true);
  await flow.mouse.move(0,0);await headerMenu.waitFor({state:'hidden'});
  await projectDownload.hover();await headerMenu.waitFor();
  await flow.keyboard.press('Escape');assert.equal(await headerMenu.isVisible(),false);
  assert.equal(await projectDownload.getAttribute('aria-expanded'),'false');
  await projectDownload.press('Enter');
  await headerMenu.getByRole('menuitem',{name:'1K'}).click();
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).getByRole('heading',{name:'Cài đặt'}).waitFor();
  assert.equal(await flow.evaluate(()=>window.nativeCount),0);
  assert.equal(await checks.nth(1).getAttribute('aria-pressed'),'true');
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();
  assert.equal(await flow.getByRole('button',{name:'1K',exact:true}).getAttribute('aria-pressed'),'true','Header quality syncs with bot');
  await checks.nth(1).click();assert.equal(await projectDownload.count(),0);
  await flow.locator('flow-tile-container').first().getByRole('button',{name:'More options'}).click();
  assert.equal(await flow.locator('#menu').isVisible(),true,'Flow hotbar remains usable in selection mode');
  assert.equal(await checks.first().getAttribute('aria-pressed'),'true');
  await flow.evaluate(()=>document.querySelector('#menu').hidden=true);
  await flow.locator('flow-tile-container').first().screenshot({path:path.join(output,'card-selected.png')});
  await flow.evaluate(()=>{
    const nav=document.querySelector('nav.nav-header'),replacement=nav.cloneNode(true);
    replacement.querySelector('#flowzero-project-select').remove();
    replacement.querySelector('#flowzero-project-download')?.remove();
    nav.replaceWith(replacement);
  });
  await projectSelect.waitFor();
  assert.equal(await projectSelect.count(),1);
  assert.equal(await projectSelect.getAttribute('aria-pressed'),'true');
  await flow.getByRole('textbox',{name:'Project title',exact:true}).fill('Renamed project');
  assert.equal(await projectSelect.count(),1);
  await flow.locator('nav.nav-header').screenshot({path:path.join(output,'project-select-active.png')});
  // Keyboard activation uses the same toggle and doesn't touch the title input.
  await checks.nth(1).click();assert.equal(await projectDownload.count(),1);
  await projectSelect.press('Space');
  await flow.waitForFunction(()=>!document.querySelector('.flowzero-batch-checkbox'));
  assert.equal(await projectSelect.getAttribute('aria-pressed'),'false');
  assert.equal(await projectSelect.innerText(),'Chọn');
  assert.equal((await projectSelect.boundingBox()).width,selectWidth);
  assert.equal(await projectDownload.count(),0,'Exiting selection removes the batch download button');
  assert.equal(await flow.locator('.flowzero-card-selected').count(),0);
  assert.equal(await flow.locator('.badge').isVisible(),false);
  assert.equal(await flow.getByRole('textbox',{name:'Project title',exact:true}).inputValue(),'Renamed project');
  await firstImage.click();assert.equal(await flow.evaluate(()=>window.qaCardOpens),2,'Normal card and hotbar clicks return to Flow when selection is off');
  await openBot();
  assert.equal(await flow.locator('.media-card input:checked').count(),0,'Exiting page selection clears bot selections too');
  await flow.getByRole('button',{name:'Chọn tất cả',exact:true}).click();
  const page=flow;
  const pagesBefore=context.pages().length;
  await flow.getByRole('button',{name:'Cập nhật',exact:true}).click();
  assert.equal(await flow.locator('.media-card input:checked').count(),3);
  assert.equal(await flow.locator('.badge').innerText(),'3','Before Start the badge remains a selection count');
  await flow.waitForFunction(()=>[...document.querySelector('#flowzero-bot').shadowRoot.querySelectorAll('.media-preview img')].filter(img=>img.complete&&img.naturalWidth>0).length===3);
  await flow.locator('.media-card input').first().uncheck();assert.equal(await flow.locator('.media-card input:checked').count(),2);
  await flow.locator('.media-card input').first().check();
  await flow.getByRole('button',{name:'Bỏ chọn',exact:true}).click();
  for(const i of [1,2,3])await flow.getByRole('checkbox',{name:`Chọn Ảnh kiểm thử ${i}`,exact:true}).check();
  assert.equal(await projectDownload.getAttribute('aria-label'),'Tải xuống 3 media đã chọn');
  await picker();
  await chooseFolder();
  assert.equal(context.pages().length,pagesBefore);
  assert.equal(context.pages().some(p=>p.url().includes('batch-folder.html')),false);
  await flow.getByRole('button',{name:'Bắt đầu lưu',exact:true}).waitFor();
  await flow.waitForFunction(()=>!document.querySelector('#flowzero-bot').shadowRoot.querySelector('[data-action="Bắt đầu lưu"]').disabled);
  await flow.setViewportSize({width:1280,height:1000});
  await flow.screenshot({path:path.join(output,"folder-desktop.png"),fullPage:true});
  await flow.getByRole("dialog",{name:"FlowZero Bot"}).screenshot({path:path.join(output,"bot-compact.png")});
  await flow.setViewportSize({width:1280,height:720});
  await flow.evaluate(()=>{
    document.addEventListener('focusin',()=>{
      if(document.activeElement?.id==='flowzero-bot'){
        document.querySelector('#menu').hidden=true;document.querySelector('#quality-menu').hidden=true;
      }
    });
  });
  await projectDownload.hover();await headerMenu.waitFor();
  await flow.screenshot({path:path.join(output,'header-download-menu.png')});
  await headerMenu.getByRole('menuitem',{name:'2K'}).click();
  await flow.locator('#menu').waitFor({state:'visible'});
  assert.equal(await projectSelect.isEnabled(),false,'Header selection is locked during a batch');
  assert.equal(await projectDownload.isEnabled(),false,'Header download is locked during a batch');
  assert.equal((await stored()).queue.items[2].quality,'original');
  assert.equal((await stored()).queue.items[0].quality,'2k');
  assert.equal(await flow.locator('.badge').isVisible(),false,'Batch progress must not be duplicated in a badge');
  if(await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).isVisible())
    await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  await flow.waitForFunction(()=>{
    const root=document.querySelector('#flowzero-bot').shadowRoot;
    return root.querySelector('.bot-summary[data-status=needs_review]')||root.querySelector('[role=status]')?.textContent.includes('Đã lưu đủ');
  });
  assert.equal(await flow.getByRole('button',{name:'Mở FlowZero Bot',exact:true}).getAttribute('aria-expanded'),'false');
  assert.equal((await stored()).queue,null,'Collapsing the bot during native menu selection must not strand the batch');
  await openBot();
  await waitDone();
  assert.equal(await projectDownload.count(),0,'Completed batch clears the selected count and hides the header download');
  assert.equal(await projectSelect.isEnabled(),true);
  const completedSnapshot=await worker.evaluate(()=>globalThis.__qaCompletedSnapshot);
  assert.equal(completedSnapshot.queue.items[2].quality,'original');
  assert.deepEqual(await flow.evaluate(()=>window.nativeItems),[1,2,3]);
  const files=await isolated(`(async()=>{
    const dir=await navigator.storage.getDirectory(),rows=[];
    for await(const[name,handle]of dir){if(handle.kind==="file"){const file=await handle.getFile();rows.push({name,size:file.size});}}
    return rows;
  })()`);
  assert.deepEqual(files.map(x=>x.name).sort(),["same-name (1).png","same-name (2).png","same-name.png"]);
  assert.ok(files.every(x=>x.size>1000));assert.equal(browserDownloads,0);
  await flow.screenshot({path:path.join(output,"folder-complete.png"),fullPage:true});
  // Permission loss pauses before dispatch. Restore the picker in the bot and
  // resume only waiting items, without creating an extension tab.
  assert.equal(await flow.getByRole('button',{name:'Đóng hàng đợi / chọn lại',exact:true}).count(),0);
  await flow.evaluate(()=>{const card=document.querySelector('flow-tile-container');card.replaceWith(card.cloneNode(true));});
  await flow.getByRole('button',{name:'Cập nhật',exact:true}).click();
  assert.equal(await flow.locator('.media-card').count(),3);
  for(const i of [1,2,3])await flow.getByRole('checkbox',{name:`Chọn Ảnh kiểm thử ${i}`,exact:true}).check();
  await isolated(`window.showDirectoryPicker=async()=>{
    const dir=await navigator.storage.getDirectory();
    Object.defineProperty(dir,'name',{value:'Denied test directory'});
    dir.queryPermission=async()=>"denied";dir.requestPermission=async()=>"granted";
    return dir;
  };void 0`);
  await chooseFolder('Denied test directory');
  await flow.getByRole("button",{name:"Bắt đầu lưu",exact:true}).click();
  await flow.getByRole("button",{name:"Tiếp tục file đang chờ",exact:true}).waitFor();
  assert.equal(await flow.evaluate(()=>window.nativeCount),3);
  assert.equal((await stored()).queue.items.length,3);
  await picker();await chooseFolder();
  await flow.getByRole("button",{name:"Tiếp tục file đang chờ",exact:true}).click();await waitDone();
  assert.equal(await flow.evaluate(()=>window.nativeCount),6);
  // Uncertain native action stays paused; never automatically dispatch again.
  assert.equal(await flow.getByRole('button',{name:'Đóng hàng đợi / chọn lại',exact:true}).count(),0);
  await flow.getByRole('checkbox',{name:'Chọn Ảnh kiểm thử 3',exact:true}).check();
  await flow.evaluate(()=>{window.directMode='none';});
  await flow.getByRole("button",{name:"Bắt đầu lưu",exact:true}).click();
  await flow.locator('.bot-summary[data-status=needs_review]').waitFor({timeout:15000});
  assert.equal(await flow.evaluate(()=>window.nativeCount),6);assert.equal(browserDownloads,0);
  assert.equal(await flow.locator('canvas[data-state=review]').count(),1);
  assert.equal(await flow.locator('.flowzero-toast').count(),0);
  assert.equal((await stored()).queue.items[0].status,'needs_review');
  // Recreate an old 2/3 snapshot with genuine cleaned bytes, then reload the
  // Flow tab. Only the third staged file may be written, without re-dispatch.
  const cleaned=await isolated(`(async()=>{
    const dir=await navigator.storage.getDirectory(),file=await(await dir.getFileHandle('same-name.png')).getFile();
    return btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())));
  })()`);
  for(const status of ['failed','skipped']){
    await worker.evaluate(async({snapshot,status})=>{
      const queue={...snapshot.queue,paused:true,items:snapshot.queue.items.map((item,index)=>index===2?{...item,status,error:'QA incomplete item'}:item)};
      await chrome.storage.local.set({[snapshot.key]:queue});
    },{snapshot:completedSnapshot,status});
    await flow.reload();await openBot();await flow.locator(`.bot-summary[data-status=${status}]`).waitFor();
    assert.equal((await stored()).queue.items[2].status,status);
    assert.equal(await flow.getByRole('progressbar').getAttribute('aria-valuenow'),'2');
  }
  await worker.evaluate(async({snapshot,cleaned})=>{
    const queue={...snapshot.queue,id:'legacy-direct-batch',paused:true,items:snapshot.queue.items.map((item,index)=>index===2?
      {...item,status:'needs_review',attemptId:'legacy-direct-attempt',filename:null,error:'Native menu outcome uncertain; check Chrome Downloads'}:item)};
    const blob=new Blob([Uint8Array.from(atob(cleaned),c=>c.charCodeAt(0))],{type:'image/png'});
    // Pad the verified fixture for transport QA, exercising more than one chunk.
    const streamed=new Blob([blob,new Uint8Array(600000)],{type:'image/png'});
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('flowzero-batch-output-v1',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    await new Promise((resolve,reject)=>{const tx=db.transaction('outputs','readwrite');tx.objectStore('outputs').put({id:'legacy-direct-output',sessionId:queue.folderSessionId,batchId:queue.id,attemptId:'legacy-direct-attempt',cleaned:true,kind:'image',blob:streamed,filename:'recovered-third.png',createdAt:Date.now()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
    const tabId=Number(snapshot.key.split('_').at(-1));
    await chrome.storage.local.set({[snapshot.key]:queue,flowzero_batch_lease:{batchId:queue.id,tabId,updatedAt:Date.now()}});
    await chrome.storage.session.clear();
  },{snapshot:completedSnapshot,cleaned});
  await flow.reload();await openBot();
  await flow.getByRole('progressbar',{name:'Tiến độ lưu media',exact:true}).waitFor();
  assert.equal(await flow.getByRole('progressbar').getAttribute('aria-valuenow'),'2');
  assert.equal(await isolated('FlowZeroBotFolder.name'),'Thư mục đã chọn');
  const recoveryQueue=(await stored()).queue;
  assert.equal(await isolated('FlowZeroBotFolder.sessionId'),recoveryQueue.folderSessionId,'Rebind the queue and saved directory after session storage is cleared');
  const denied=await isolated(`chrome.runtime.sendMessage(${JSON.stringify({action:'folderOutputInfo',sessionId:recoveryQueue.folderSessionId,batchId:recoveryQueue.id,attemptId:'wrong-attempt',outputId:'legacy-direct-output'})})`);
  assert.equal(denied.ok,false);assert.match(denied.error,/khớp/);
  const invalidOffset=await isolated(`chrome.runtime.sendMessage(${JSON.stringify({action:'folderOutputChunk',sessionId:recoveryQueue.folderSessionId,batchId:recoveryQueue.id,attemptId:'legacy-direct-attempt',outputId:'legacy-direct-output',offset:-1})})`);
  assert.equal(invalidOffset.ok,false);assert.match(invalidOffset.error,/offset/);
  const beforeRecovery=await flow.evaluate(()=>window.nativeCount);
  await flow.getByRole('button',{name:'Khôi phục file đã xử lý',exact:true}).click();
  await waitDone();
  assert.equal(await flow.evaluate(()=>window.nativeCount),beforeRecovery);
  const recoveredState=(await worker.evaluate(()=>globalThis.__qaCompletedSnapshot)).queue;
  assert.deepEqual(recoveredState.items.slice(0,2),completedSnapshot.queue.items.slice(0,2));
  assert.equal(recoveredState.items[2].filename,'recovered-third.png');
  const recoveredSize=await isolated(`(async()=>{const dir=await navigator.storage.getDirectory();return(await(await dir.getFileHandle('recovered-third.png')).getFile()).size;})()`);
  assert.equal(recoveredSize,Buffer.from(cleaned,'base64').length+600000);
  assert.equal(context.pages().length,pagesBefore);
  // A pre-write disk/permission failure retains cleaned media. Collapse while
  // the write is pending, reopen, choose a valid directory and recover without
  // another native download.
  await isolated(`window.__qaWrite=FlowZeroBatchFiles.writeUniqueFile;
    FlowZeroBatchFiles.writeUniqueFile=async(...args)=>{await new Promise(r=>setTimeout(r,600));return window.__qaWrite(...args);};
    window.showDirectoryPicker=async()=>{
      const dir=await navigator.storage.getDirectory();Object.defineProperty(dir,'name',{value:'Unavailable test folder'});
      dir.getFileHandle=async()=>{throw new DOMException('Directory unavailable','NotAllowedError');};return dir;
    };void 0`);
  await chooseFolder('Unavailable test folder');
  await flow.getByRole('checkbox',{name:'Chọn Ảnh kiểm thử 1',exact:true}).check();
  const beforeWriteFailure=await flow.evaluate(()=>window.nativeCount);
  await flow.getByRole('button',{name:'Bắt đầu lưu',exact:true}).click();
  await flow.locator('.bot-summary[data-status=writing]').waitFor();
  assert.equal(await flow.locator('canvas[data-state=writing]').count(),1);
  assert.equal(await flow.locator('.badge').isVisible(),false);
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot').shadowRoot.querySelector('.bot-summary[data-status=failed]'));
  assert.ok((await stored()).queue.items[0].outputId);
  const mini=flow.locator('.mini');await mini.waitFor({state:'visible'});
  await mini.getByRole('button',{name:'Chi tiết',exact:true}).click();
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).getByRole('heading',{name:'Tiến trình tải',exact:true}).waitFor();
  assert.equal(await flow.locator('.item-row[data-issue="true"]').count(),1);
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'progress-error.png')});
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();
  await flow.getByRole('button',{name:'Tiến trình tải Xem chi tiết',exact:true}).click();
  assert.equal(await flow.locator('.item-row[data-issue="true"]').count(),1,'Unfinished work remains accessible from home');
  await picker();await chooseFolder();
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  await mini.waitFor({state:'visible'});
  await mini.screenshot({path:path.join(output,'mini-recovery.png')});
  await mini.getByRole('button',{name:'Khôi phục file đã xử lý',exact:true}).click();
  await mini.locator('.bot-summary[data-status=writing]').waitFor();
  assert.equal(await flow.locator('canvas[data-state=writing]').count(),1);
  assert.equal(await flow.locator('.badge').isVisible(),false);
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot').shadowRoot.querySelector('[role=status]')?.textContent.includes('Đã lưu đủ 1 file'));
  await openBot();await waitDone(1);
  assert.equal(await flow.evaluate(()=>window.nativeCount),beforeWriteFailure+1);
  await isolated('FlowZeroBatchFiles.writeUniqueFile=window.__qaWrite;void 0');
  // Simulate a lost acknowledgement after close(): the durable receipt must
  // reconcile completion after reload without another write or native action.
  const receiptSnapshot=await worker.evaluate(()=>globalThis.__qaCompletedSnapshot);
  const namesBeforeReceipt=await isolated(`(async()=>{const names=[];for await(const[name]of await navigator.storage.getDirectory())names.push(name);return names.sort();})()`);
  await worker.evaluate(async snapshot=>{
    const queue={...snapshot.queue,paused:true,items:snapshot.queue.items.map(item=>({...item,status:'writing',error:null}))};
    await chrome.storage.local.set({[snapshot.key]:queue});
  },receiptSnapshot);
  await flow.reload();await openBot();await flow.locator('.bot-summary[data-status=needs_review]').waitFor();
  assert.equal(await isolated('FlowZeroBotFolder.name'),'Thư mục đã chọn','Recovery after reload reuses the saved directory');
  // An interrupted write without a completion receipt must stay uncertain.
  const receiptId=receiptSnapshot.queue.items[0].outputId;
  const setReceiptState=state=>worker.evaluate(async({id,state})=>{
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('flowzero-batch-output-v1',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    await new Promise((resolve,reject)=>{const tx=db.transaction('outputs','readwrite'),store=tx.objectStore('outputs'),req=store.get(id);req.onsuccess=()=>store.put({...req.result,writeState:state});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
  },{id:receiptId,state});
  await setReceiptState('writing');
  await flow.getByRole('button',{name:'Khôi phục file đã xử lý',exact:true}).click();
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot').shadowRoot.querySelector('[role=status]')?.textContent.includes('chưa có xác nhận'));
  assert.equal((await stored()).queue.items[0].status,'needs_review');
  const namesWhileUncertain=await isolated(`(async()=>{const names=[];for await(const[name]of await navigator.storage.getDirectory())names.push(name);return names.sort();})()`);
  assert.deepEqual(namesWhileUncertain,namesBeforeReceipt);
  await setReceiptState('completed');
  await flow.getByRole('button',{name:'Khôi phục file đã xử lý',exact:true}).click();await waitDone(1);
  assert.equal(await flow.evaluate(()=>window.nativeCount),0);
  const namesAfterReceipt=await isolated(`(async()=>{const names=[];for await(const[name]of await navigator.storage.getDirectory())names.push(name);return names.sort();})()`);
  assert.deepEqual(namesAfterReceipt,namesBeforeReceipt);
  // Upload-only mode hides resolution choices and still dispatches the native
  // original exactly once, retaining the preferred generated-image resolution.
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Tải lên',exact:true}).click();
  assert.equal(await flow.locator('.qualities:visible').count(),0);
  await flow.getByRole('button',{name:'Chọn tất cả',exact:true}).click();
  await flow.getByRole('button',{name:'Bắt đầu lưu',exact:true}).click();await waitDone(1);
  assert.equal(await flow.evaluate(()=>window.nativeCount),1);
  assert.equal((await worker.evaluate(()=>globalThis.__qaCompletedSnapshot)).queue.items[0].quality,'original');
  assert.equal(await flow.locator('.qualities:visible').count(),0);
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'bot-upload-filter.png')});
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Trong Flow',exact:true}).click();
  assert.equal(await flow.getByRole('button',{name:'2K',exact:true}).getAttribute('aria-pressed'),'true');
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Tất cả',exact:true}).click();
  // Native Flow video cards often have only a thumbnail, no playable <video>.
  // Verify both generated and uploaded hotbars, identity after lazy playback,
  // and the request sent by the real native-menu/interceptor path.
  await flow.evaluate(()=>{
    const template=document.querySelector('flow-tile-container');
    for(const [i,origin]of [[1,'generated'],[2,'uploaded']]){
      const tile=document.createElement('flow-tile-container');tile.dataset.qaVideo=String(i);
      tile.innerHTML=`<div class="container"><flow-video-tile><img class="thumbnail" alt="Hình thu nhỏ của video đã tạo" src="https://flow.google.com/asb/qa-video-${i}">
        <mat-icon>play_circle</mat-icon><flow-video-hotbar><flow-hotbar-container>
        <button aria-label="Favorite"><mat-icon>favorite</mat-icon></button>
        ${origin==='generated'?'<button aria-label="Reuse prompt"><mat-icon>redo</mat-icon></button>':''}
        <button aria-label="More options" aria-haspopup="menu"><mat-icon>more_vert</mat-icon></button></flow-hotbar-container></flow-video-hotbar>
        <span class="footer-title">Video kiểm thử ${i}</span></flow-video-tile></div>`;
      tile.querySelector('[aria-haspopup=menu]').onclick=()=>{
        document.querySelector('#menu').hidden=true;
        let menu=document.querySelector('#qa-video-menu');if(menu)menu.remove();
        menu=document.createElement('div');menu.id='qa-video-menu';menu.role='menu';
        const download=document.createElement('button');download.role='menuitem';download.textContent='Download';
        download.onclick=()=>{
          menu.replaceChildren();const quality=document.createElement('button');quality.role='menuitem';quality.textContent='720p';
          quality.onclick=()=>{menu.hidden=true;window.qaVideoDispatch=(window.qaVideoDispatch||0)+1;
            const a=document.createElement('a');a.href='data:video/mp4;base64,AAAA';a.download='qa-video.mp4';a.click();};menu.append(quality);
        };menu.append(download);document.body.append(menu);
      };
      template.parentElement.append(tile);
    }
  });
  await flow.getByRole('button',{name:'Cập nhật',exact:true}).click();
  assert.equal(await flow.locator('.video-badge').count(),2);
  await projectSelect.click();
  const videoTile=flow.locator('[data-qa-video="1"]'),videoCheck=videoTile.locator('.flowzero-batch-checkbox');
  await videoCheck.waitFor();await videoTile.locator('img.thumbnail').click();
  assert.equal(await videoCheck.getAttribute('aria-pressed'),'true','Video thumbnail selects the video');
  await flow.locator('[data-qa-video="2"] img.thumbnail').click();
  await projectDownload.hover();await headerMenu.waitFor();
  assert.deepEqual(await headerMenu.getByRole('menuitem').allTextContents(),['720p'],'Video-only selection shows 720p');
  await flow.keyboard.press('Escape');
  await flow.locator('[data-qa-video="2"] img.thumbnail').click();
  await videoTile.locator('img.thumbnail').click();
  assert.equal(await videoCheck.getAttribute('aria-pressed'),'false');
  await projectSelect.click();await openBot();
  for(const i of [1,2]){
    const wrapper=flow.locator(`[data-qa-video="${i}"] .flowzero-btn-wrapper`);
    assert.equal(await wrapper.getAttribute('data-media-kind'),'video');
    assert.equal(await wrapper.locator('.flowzero-main-btn').getAttribute('aria-label'),'Tải video 720p');
    assert.equal(await wrapper.getByRole('group',{name:'Chất lượng tải video',includeHidden:true}).count(),1);
    assert.deepEqual(await wrapper.locator('.flowzero-menu-item').allTextContents(),['720p']);
    assert.equal(await wrapper.locator('[data-quality="1k"],[data-quality="2k"],[data-quality="4k"]').count(),0);
  }

  assert.equal(await flow.locator('.media-card[data-origin=generated]').filter({has:flow.locator('.video-badge')}).count(),1);
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Tải lên',exact:true}).click();
  assert.equal(await flow.locator('.video-badge').count(),1);
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Trong Flow',exact:true}).click();
  await flow.getByRole('checkbox',{name:'Chọn Video kiểm thử 1',exact:true}).check();
  await flow.evaluate(()=>{
    const tile=document.querySelector('[data-qa-video="1"]'),video=document.createElement('video');
    video.poster=tile.querySelector('img').src;tile.querySelector('flow-video-tile').prepend(video);
  });
  await flow.getByRole('button',{name:'Cập nhật',exact:true}).click();
  assert.equal(await flow.getByRole('checkbox',{name:'Chọn Video kiểm thử 1',exact:true}).isChecked(),true);
  assert.equal(await flow.locator('.video-badge').count(),1);
  // Isolated test-only processing stub: verifies acquisition/type/quality and
  // folder context without claiming the dummy MP4 was actually processed.
  await isolated(`window.__qaSend=chrome.runtime.sendMessage;window.__qaVideoRequests=[];window.__qaImageRequests=[];
    chrome.runtime.sendMessage=function(message,...args){
      if(message.action==='removeWatermarkAndDownload'){
        window.__qaImageRequests.push(message);document.documentElement.dataset.qaImageRequests=String(window.__qaImageRequests.length);const result={success:false,error:'QA image acquisition verified'};
        const callback=args.find(arg=>typeof arg==='function');if(callback){callback(result);return;}return Promise.resolve(result);
      }
      if(message.action==='removeVideoWatermarkAndDownload'){
        window.__qaVideoRequests.push(message);const result={success:false,error:'QA video acquisition verified'};
        const callback=args.find(arg=>typeof arg==='function');if(callback){callback(result);return;}return Promise.resolve(result);
      }return window.__qaSend.call(this,message,...args);
    };void 0`);
  await picker();await chooseFolder();
  await flow.getByRole('button',{name:'Bắt đầu lưu',exact:true}).click();
  await flow.locator('.bot-summary[data-status=failed]').waitFor();
  const videoRequests=await isolated('window.__qaVideoRequests');
  assert.equal(videoRequests.length,1);assert.equal(videoRequests[0].mediaType,'video');assert.ok(videoRequests[0].folderSessionId);
  assert.equal((await stored()).queue.items[0].kind,'video');assert.equal((await stored()).queue.items[0].quality,'720p');
  assert.equal(await flow.evaluate(()=>window.qaVideoDispatch),1);assert.equal(browserDownloads,0);
  await flow.getByRole('button',{name:'Đóng hàng đợi / chọn lại',exact:true}).click();
  // Quick video exposes its own 720p dropdown without image qualities.
  await flow.locator('[data-qa-video="1"]').hover();
  await flow.locator('[data-qa-video="1"] .flowzero-main-btn').hover();
  await flow.locator('[data-qa-video="1"] .flowzero-menu-item[data-quality="720p"]').click();
  await flow.locator('.mini .bot-summary[data-status=error]').waitFor({state:'visible'});
  const quickRequests=await isolated('window.__qaVideoRequests');
  assert.equal(quickRequests.length,2);assert.equal(quickRequests[1].mediaType,'video');
  assert.equal(quickRequests[1].folderSessionId,undefined);
  assert.equal(await flow.evaluate(()=>window.qaVideoDispatch),2);assert.equal(browserDownloads,0);
  await flow.locator('[data-qa-video="1"]').screenshot({path:path.join(output,'quick-video.png')});
  // Quick image menu selects the requested native resolution; uploaded image
  // skips that dropdown and dispatches the original through the image pipeline.
  const quickNativeBefore=await flow.evaluate(()=>window.nativeCount);
  await flow.locator('flow-tile-container').first().hover();
  await flow.locator('flow-tile-container').first().locator('.flowzero-main-btn').hover();
  await flow.locator('flow-tile-container').first().locator('.flowzero-menu-item[data-quality="2k"]').click();
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot').shadowRoot.querySelector('.bot-summary')?.textContent.includes('QA image acquisition verified'));
  const uploadTile=flow.locator('flow-tile-container[data-media-id="test-media-3"]');
  await uploadTile.hover();await uploadTile.locator('.flowzero-main-btn').click();
  await flow.waitForFunction(expected=>window.nativeCount===expected,quickNativeBefore+2);
  await flow.waitForFunction(()=>document.documentElement.dataset.qaImageRequests==='2');
  const imageRequests=await isolated('window.__qaImageRequests');
  assert.equal(imageRequests.length,2);assert.ok(imageRequests.every(request=>request.mediaType==='image'&&!request.folderSessionId));
  assert.equal(await flow.evaluate(()=>window.nativeCount),quickNativeBefore+2);assert.equal(browserDownloads,0);
  await uploadTile.screenshot({path:path.join(output,'quick-upload.png')});
  await isolated('chrome.runtime.sendMessage=window.__qaSend;void 0');
  await openBot();await flow.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'bot-video.png')});
  await flow.evaluate(()=>document.querySelectorAll('[data-qa-video]').forEach(el=>el.remove()));
  // A completed snapshot left by a previous version also clears on reload.
  await worker.evaluate(async snapshot=>chrome.storage.local.set({[snapshot.key]:snapshot.queue}),completedSnapshot);
  await flow.reload();
  await openBot();await waitDone();
  // With the mascot hidden, the panel header provides the drag surface.
  const launcher=flow.locator('#flowzero-bot').locator('.launcher');
  const beforeDrag=await flow.getByRole('dialog',{name:'FlowZero Bot'}).boundingBox();
  const mascotAnchor=await flow.locator('#flowzero-bot').boundingBox();
  await flow.mouse.move(beforeDrag.x+100,beforeDrag.y+38);await flow.mouse.down();
  await flow.mouse.move(135,150,{steps:8});await flow.mouse.up();
  assert.equal(await launcher.getAttribute('aria-expanded'),'true');
  assert.ok((await flow.getByRole('dialog',{name:'FlowZero Bot'}).boundingBox()).x<100);
  assert.deepEqual(await flow.locator('#flowzero-bot').boundingBox(),mascotAnchor,'Dragging the menu must not move its mascot');
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  assert.equal(await launcher.isVisible(),true,'Closing restores the mascot');
  await flow.setViewportSize({width:390,height:844});
  await openBot();
  const menuBox=await flow.getByRole('dialog',{name:'FlowZero Bot'}).boundingBox();
  assert.ok(menuBox.x>=0&&menuBox.x+menuBox.width<=390&&menuBox.y>=0&&menuBox.y+menuBox.height<=844);
  assert.equal(await flow.getByRole('tab',{name:'Hàng đợi',exact:true}).count(),0);
  await flow.getByRole('button',{name:'Cài đặt bot',exact:true}).click();await assertMenuBox(menuBox);
  await flow.getByRole('button',{name:'Quay lại',exact:true}).click();await assertMenuBox(menuBox);
  for(const name of ['Tất cả','Trong Flow','Tải lên']){
    await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name,exact:true}).click();await assertMenuBox(menuBox);
  }
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).getByRole('tab',{name:'Tất cả',exact:true}).click();
  const beforeMany=await assertSaveVisible();
  await flow.evaluate(()=>{
    const template=document.querySelector('flow-tile-container');
    for(let i=0;i<30;i++){
      const clone=template.cloneNode(true);clone.setAttribute('data-media-id','overflow-'+i);clone.dataset.qaOverflow='true';template.parentElement.append(clone);
    }
  });
  await flow.getByRole('button',{name:'Cập nhật',exact:true}).click();
  const afterMany=await assertSaveVisible();assert.equal(afterMany.gridScroll,true);
  // Standard scrollbar-color on :hover must stay auto, or Chromium switches
  // away from the custom 6px rail and brings back native arrows and sizing.
  async function scrollbarStyle(){return flow.locator('.media-grid').evaluate(el=>({
    color:getComputedStyle(el).scrollbarColor,width:getComputedStyle(el,'::-webkit-scrollbar').width,
    buttons:getComputedStyle(el,'::-webkit-scrollbar-button').display,
    radius:getComputedStyle(el,'::-webkit-scrollbar-thumb').borderTopLeftRadius,
    gutter:el.offsetWidth-el.clientWidth
  }));}
  await flow.getByRole('tablist',{name:'Lọc nguồn media'}).hover();
  const railBefore=await scrollbarStyle();assert.equal(railBefore.color,'auto');assert.equal(railBefore.width,'6px');assert.equal(railBefore.buttons,'none');
  const gridBox=await flow.locator('.media-grid').boundingBox();
  await flow.mouse.move(gridBox.x+gridBox.width-3,gridBox.y+gridBox.height/2);
  const railHover=await scrollbarStyle();assert.deepEqual(railHover,railBefore,'Hover must preserve the custom scrollbar geometry and native-property reset');
  await flow.screenshot({path:path.join(output,'scrollbar-hover.png'),animations:'disabled'});

  assert.ok(Math.abs(afterMany.buttonTop-beforeMany.buttonTop)<1,'More media must not move the download button');
  await flow.locator('.media-grid').evaluate(grid=>{grid.scrollTop=grid.scrollHeight;});
  const afterScroll=await assertSaveVisible();
  assert.ok(Math.abs(afterScroll.buttonTop-beforeMany.buttonTop)<1,'Scrolling media must leave the download button pinned');
  await assertMenuBox(menuBox);
  await flow.screenshot({path:path.join(output,'bot-mobile.png'),animations:'disabled'});
  const popup=await context.newPage();await popup.setViewportSize({width:360,height:620});
  await popup.goto(`chrome-extension://${extensionId}/popup/popup.html`);
  await popup.getByRole('button',{name:'Mở bot trên Flow'}).waitFor();
  await popup.screenshot({path:path.join(output,'bot-popup.png')});
  await popup.getByRole('checkbox',{name:'Bật FlowZero trên trang Flow'}).uncheck();
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot')?.hidden===true);
  assert.equal(await projectSelect.count(),0);
  await popup.getByRole('checkbox',{name:'Bật FlowZero trên trang Flow'}).check();
  await flow.waitForFunction(()=>document.querySelector('#flowzero-bot')?.hidden===false);
  await projectSelect.waitFor();assert.equal(await projectSelect.count(),1);
  await popup.getByRole('button',{name:'Mở bot trên Flow'}).click();
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).waitFor({state:'visible'});
  // Verify the mascot's sustained motion, success/review expressions and the
  // reduced-motion fallback. Test reports use the same isolated status channel
  // as content.js, including when the hover menu is collapsed.
  await flow.emulateMedia({reducedMotion:'no-preference'});
  await worker.evaluate(async()=>{const tabs=await chrome.tabs.query({url:'https://flow.google.com/project/qa-batch'});await chrome.tabs.sendMessage(tabs[0].id,{target:'content',action:'videoProgress',progress:{phase:'processing',percent:37}});});
  await flow.locator('canvas[data-state=working]').waitFor({state:'attached'});
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  await flow.locator('.mini').waitFor({state:'visible'});
  assert.equal(await flow.locator('.flowzero-toast').count(),0);
  const frameA=await isolated(`document.querySelector('#flowzero-bot').shadowRoot.querySelector('canvas').toDataURL()`);
  await flow.waitForTimeout(180);
  const frameB=await isolated(`document.querySelector('#flowzero-bot').shadowRoot.querySelector('canvas').toDataURL()`);
  assert.notEqual(frameA,frameB,'Working mascot must animate');
  await flow.screenshot({path:path.join(output,'bot-working.png'),animations:'allow'});
  await flow.emulateMedia({reducedMotion:'reduce'});await flow.waitForTimeout(100);
  const staticA=await isolated(`document.querySelector('#flowzero-bot').shadowRoot.querySelector('canvas').toDataURL()`);
  await flow.waitForTimeout(150);
  const staticB=await isolated(`document.querySelector('#flowzero-bot').shadowRoot.querySelector('canvas').toDataURL()`);
  assert.equal(staticA,staticB,'Reduced-motion mascot must remain static');
  await isolated(`FlowZeroBotStatus.report({text:'Đã lưu thành công',type:'success'});void 0`);
  await flow.locator('canvas[data-state=done]').waitFor({state:'attached'});
  await flow.screenshot({path:path.join(output,'bot-success.png'),animations:'disabled'});
  await openBot();
  assert.equal(await flow.locator('.home-view').isVisible(),true,'Single-file completion returns to home');
  await flow.getByRole('button',{name:'Thu gọn bot',exact:true}).click();
  await isolated(`FlowZeroBotStatus.report({text:'Chọn lại thư mục để tiếp tục',type:'error'});void 0`);
  await flow.locator('canvas[data-state=review]').waitFor({state:'attached'});
  await flow.screenshot({path:path.join(output,'bot-review.png'),animations:'disabled'});
  await flow.locator('.mini').getByRole('button',{name:'Đóng thông báo'}).click();
  await flow.locator('.mini').waitFor({state:'hidden'});
  await isolated(`FlowZeroBotStatus.report({text:'Chọn lại thư mục để tiếp tục',type:'error'});void 0`);
  await openBot();
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).getByRole('heading',{name:'Tiến trình tải',exact:true}).waitFor();
  assert.equal(await flow.locator('.flowzero-toast').count(),0);
  await flow.getByRole('dialog',{name:'FlowZero Bot'}).screenshot({path:path.join(output,'bot-status-menu.png')});
  await isolated(`FlowZeroBotStatus.reset();void 0`);
  await flow.goto('https://flow.google.com/');await openBot();
  assert.equal(await projectSelect.count(),0,'Only project pages have a selection button');
  await flow.goto('https://flow.google.com/project/qa-header-navigation');
  await projectSelect.waitFor();assert.equal(await projectSelect.count(),1);
  // Widening the panel adds columns; thumbnails retain a stable aspect ratio.
  await flow.setViewportSize({width:1400,height:1000});await openBot();
  await flow.getByRole('button',{name:'Tải hàng loạt Ảnh & video',exact:true}).click();
  const grip=flow.getByRole('button',{name:'Đổi kích thước menu',exact:true});
  const gripBox=await grip.boundingBox();
  await flow.mouse.move(gripBox.x+12,gripBox.y+12);await flow.mouse.down();
  await flow.mouse.move(gripBox.x+712,gripBox.y+12,{steps:10});await flow.mouse.up();
  const responsiveMetrics=()=>flow.locator('.media-grid').evaluate(grid=>({
    columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
    cards:Array.from(grid.querySelectorAll('.media-card')).map(card=>{
      const rect=card.getBoundingClientRect(),preview=card.querySelector('.media-preview').getBoundingClientRect();
      return {width:rect.width,ratio:preview.width/preview.height};
    }),horizontalOverflow:grid.scrollWidth>grid.clientWidth+1
  }));
  const wide=await responsiveMetrics();assert.ok(wide.columns>3);
  assert.ok(wide.cards.every(card=>card.width<150&&Math.abs(card.ratio-4/3)<.01));
  assert.equal(wide.horizontalOverflow,false);await assertSaveVisible();
  const tallGrip=await grip.boundingBox();await flow.mouse.move(tallGrip.x+12,tallGrip.y+12);await flow.mouse.down();
  await flow.mouse.move(tallGrip.x+12,tallGrip.y+112,{steps:8});await flow.mouse.up();
  assert.deepEqual(await responsiveMetrics(),wide,'Height-only resizing must not stretch media cards');
  assert.equal(await fixedMenu.evaluate(menu=>getComputedStyle(menu).position),'fixed');
  await fixedMenu.screenshot({path:path.join(output,'responsive-media-grid.png')});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ok:true,extensionId,files,browserDownloads,rememberedFolderRecovery:true,projectHeaderSelection:true,headerRemount:true,stableScrollbarHover:true,subtleViewTransitions:true,statusUpdatesDoNotAnimateViews:true,slidingSourceIndicator:true,typeAwareQuickDownloads:true,quickVideo720p:true,video720pDropdown:true,videoPosterCards:true,videoOriginFilters:true,videoLazyIdentity:true,videoNative720pAcquisition:true,contentVideoProgressStatus:true,singleProgressLabel:true,clearCircularOrbit:true,animatedMascot:true,reducedMotionVerified:true,progressScreen:true,miniErrorRecovery:true,noLegacyToast:true,mascotStatus:true,longerHoverDelay:true,hoverOpen:true,hoverGapRetention:true,hoverAutoClose:true,hoverDoesNotStealFocus:true,fixedMenuGeometry:true,pinnedDownloadButton:true,mediaOnlyScroll:true,threeSourceTabs:true,uploadedOriginalOnly:true,originFilters:true,compactMenu:true,folderSettings:true,collapsedDuringNativeMenu:true,collapsedDuringWrite:true,stagedWriteRecovery:true,lostWriteAckRecovery:true,noRewriteUncertainOutput:true,autoCloseCompletedQueue:true,retainIncompleteQueue:true,inlineFolder:true,multiChunkWrite:true,botMenu:true,botDrag:true,botMobile:true,botPopup:true,thirdItemDirectDownload:true,legacyRecoveryWithoutRedownload:true,noAutomaticRetry:true,permissionRecovery:true,remountSelection:true,errors,output},null,2));
}catch(error){
  for(const [index,page]of context.pages().entries()){
    console.error("PAGE",page.url(),await page.locator('body').innerText().catch(()=>""));
    await page.screenshot({path:path.join(output,`failure-${index}.png`),fullPage:true}).catch(()=>{});
  }
  console.error("ARTIFACTS",output);throw error;
}finally{await context.close();}
