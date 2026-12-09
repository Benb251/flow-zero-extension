/*
 * FlowZero Batch Download V1 - opt-in, manual selection only.
 * Never crawls a project or automatically retries uncertain downloads.
 */
(() => {
  if (window.__flowZeroBatchInjected) return;
  window.__flowZeroBatchInjected = true;
  const CARD_SELECTOR = ".tile-image-container, [data-test-id='media-tile'], [data-tile-id], flow-tile-container, flow-video-tile, flow-image-tile";
  const LIMIT = 20;
  let STORE = null;
  const selected = new Map();
  const catalog = new Map();
  const media = globalThis.FlowZeroBatchMedia;
  const I18n = globalThis.FlowZeroI18n;
  const t = (key, vars, fb) => I18n ? I18n.t(key, vars) : fb;
  const ephemeral = new WeakMap();
  const patchedPositions = new Map();
  let serial = 0, mode = false, enabled = true, queue = null;
  let running = false, preparing = false, choosingFolder = false, pauseRequested = false, botUI = null;
  let imageQuality = "2k", originFilter="all";
  let observer = null, repaintScheduled = false;
  let folderNotice = "";
  let headerMenuOpen=false,headerMenuSignature="",headerMenuTimer=null,headerMenuKeyboard=false;
  const project = () => media.projectKey(location.href);
  const bridge = () => window.__flowZeroBatchBridge;
  const uuid = () => "batch_" + crypto.randomUUID();
  const send = (message) => new Promise(resolve => chrome.runtime.sendMessage(message, result =>
    resolve(chrome.runtime.lastError ? {ok:false,error:chrome.runtime.lastError.message} : result || {ok:false,error:"No response"})));
  const save = async () => {
    await chrome.storage.local.set({[STORE]:queue});
  };
  const cardKind = card => media.cardKind(card);
  const recoverable = item => !!queue?.folderSessionId&&["needs_review","failed"].includes(item.status)&&!!item.attemptId;
  function canonical(el) { return bridge()?.canonical?.(el) || null; }
  function identity(card) {
    // Flow may mount/unmount playback on hover. Keep the poster identity while
    // video.currentSrc changes, rather than borrowing an input image's UUID.
    if(cardKind(card)==="video"){
      const video=card.querySelector("video"),poster=video?.poster||cardImage(card)?.currentSrc||cardImage(card)?.src;
      const stable=media.sourceIdentity(poster);if(stable)return stable;
    }
    const native = card.getAttribute("data-media-id") || card.querySelector("[data-media-id]")?.getAttribute("data-media-id");
    if(native)return "media:"+native;
    const link=card.querySelector("a[href*='/edit/']");
    const durable=media.sourceIdentity(link?.href) || media.sourceIdentity(bridge()?.source?.(card));
    if(durable)return durable;
    const stable = card.getAttribute("data-tile-id") || card.querySelector("[data-tile-id]")?.getAttribute("data-tile-id");
    if (stable) return "tile:" + stable;
    if (!ephemeral.has(card)) ephemeral.set(card, "dom:" + (++serial));
    return ephemeral.get(card);
  }
  function mounted(item) {
    const cards = Array.from(document.querySelectorAll(CARD_SELECTOR))
      .map(canonical).filter(Boolean);
    const matches = [...new Set(cards)].filter(c => identity(c) === item.id && c.isConnected);
    return matches.length === 1 ? matches[0] : null;
  }
  function cardImage(card) {
    return Array.from(card.querySelectorAll("img:not(.flowzero-logo-icon)")).find(img=>img.currentSrc||img.src)||null;
  }
  function thumbnailFromCard(card) {
    const img=cardImage(card),video=card.querySelector("video");
    const drawable=img?.complete&&img.naturalWidth?img:video?.readyState>=2?video:null;
    if(!drawable)return null;
    try {
      const width=drawable.naturalWidth||drawable.videoWidth,height=drawable.naturalHeight||drawable.videoHeight;
      if(!width||!height)return null;
      const scale=Math.min(1,240/Math.max(width,height));
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
      canvas.getContext("2d").drawImage(drawable,0,0,canvas.width,canvas.height);
      const dataUrl=canvas.toDataURL("image/webp",.78);
      return dataUrl.length<=100000?dataUrl:null;
    }catch(_){return null;} // Cross-origin images may taint a canvas; the worker can fetch those.
  }
  function observeCards() {
    for(const card of new Set(Array.from(document.querySelectorAll(CARD_SELECTOR)).map(canonical).filter(Boolean))) {
      if(!bridge()?.source?.(card))continue;
      const id=identity(card), img=cardImage(card), video=card.querySelector("video");
      let scroller=card.parentElement;
      while(scroller && !(scroller.scrollHeight>scroller.clientHeight+30 && /auto|scroll/.test(getComputedStyle(scroller).overflowY)))scroller=scroller.parentElement;
      scroller ||= document.scrollingElement;
      const top=scroller.scrollTop+card.getBoundingClientRect().top-(scroller===document.scrollingElement?0:scroller.getBoundingClientRect().top);
      const thumbnail=video?.poster||img?.currentSrc||img?.src||"";
      const detected=media.originFromCard(card),previous=catalog.get(id);
      const origin=detected.origin!=="unknown"?detected:previous?.origin?{origin:previous.origin,originReason:previous.originReason}:detected;
      catalog.set(id,{id,kind:cardKind(card),project:project(),...origin,thumbnail:thumbnail.startsWith("https:")&&thumbnail.length<4096?thumbnail:"",
        label:card.querySelector(".footer-title")?.textContent?.trim()||card.querySelector(".footer-left[aria-label]")?.getAttribute("aria-label")||card.getAttribute("aria-label")||img?.alt||"",scroller,top});
      if(catalog.size>500)for(const [old]of catalog){if(!selected.has(old)){catalog.delete(old);break;}}
    }
    if(!running&&!queue&&originFilter!=="all")for(const id of selected.keys())
      if(catalog.get(id)?.origin!==originFilter)selected.delete(id);
  }
  async function resolve(item) {
    const current=mounted(item);if(current)return current;
    const known=catalog.get(item.id);
    if(!known?.scroller?.isConnected || known.project!==project())return null;
    known.scroller.scrollTop=Math.max(0,known.top-100);
    for(let i=0;i<15;i++){await sleep(120);const card=mounted(item);if(card)return card;}
    return null;
  }
  function css() {
    const style=document.createElement("style");style.id="flowzero-batch-css";
    style.textContent=`
      .flowzero-selectable-card{cursor:pointer}
      .flowzero-selectable-card.flowzero-card-selected{outline:1.5px solid #f3f2ef;outline-offset:-1.5px;border-radius:16px}
      .flowzero-batch-checkbox{box-sizing:border-box;position:absolute;bottom:10px;left:10px;z-index:2147483646;width:28px;height:28px;padding:0;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(24,26,32,.62));backdrop-filter:blur(18px) saturate(1.8);-webkit-backdrop-filter:blur(18px) saturate(1.8);color:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,.32),inset 0 1px 1px rgba(255,255,255,.42);pointer-events:auto;touch-action:manipulation;transition:background .18s,border-color .18s,color .18s,transform .16s}
      .flowzero-batch-checkbox svg{width:15px;height:15px;pointer-events:none}
      .flowzero-selectable-card:hover .flowzero-batch-checkbox:not([aria-pressed="true"]){background:linear-gradient(155deg,rgba(255,255,255,.24),rgba(32,35,42,.7));border-color:rgba(255,255,255,.45)}
      .flowzero-batch-checkbox[aria-pressed="true"]{background:rgba(243,242,239,.95);color:#141518;border-color:rgba(255,255,255,.9)}
      .flowzero-batch-checkbox:focus-visible{outline:none;box-shadow:0 0 0 1.5px rgba(243,242,239,.9),inset 0 1px 1px rgba(255,255,255,.45)}
      #flowzero-header-cluster{position:relative;display:inline-flex;align-items:center;gap:6px;z-index:1;flex:0 0 auto}
      #flowzero-cluster-liquid{position:absolute;inset:0;z-index:0;pointer-events:none}
      #flowzero-cluster-liquid[hidden],#flowzero-header-menu-liquid[hidden]{display:none}
      .flowzero-cluster-glass,.flowzero-menu-glass{position:absolute;inset:0;background:linear-gradient(155deg,rgba(255,255,255,.14) 0%,rgba(28,31,38,.58) 34%,rgba(18,20,25,.68) 100%);backdrop-filter:blur(26px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(26px) saturate(1.85) brightness(1.05);will-change:clip-path}
      .flowzero-cluster-rim,.flowzero-menu-rim{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
      .flowzero-menu-rim{filter:drop-shadow(0 16px 38px rgba(0,0,0,.42))}
      #flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-select,#flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-download{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      #flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-select[aria-pressed="true"]{color:#141518}
      #flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-select[aria-pressed="true"]::before{content:"";position:absolute;inset:3px;border-radius:999px;background:rgba(243,242,239,.94);z-index:-1;pointer-events:none;transition:background .16s}
      #flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-select[aria-pressed="true"]:hover::before{background:#ffffff}
      #flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-select:focus-visible,#flowzero-header-cluster.flowzero-cluster-joined #flowzero-project-download:focus-visible{box-shadow:0 0 0 1.5px rgba(243,242,239,.85) inset!important}
      #flowzero-header-menu-liquid{position:fixed;z-index:2147483646;pointer-events:none}
      #flowzero-header-menu.flowzero-menu-fused{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      #flowzero-project-select,#flowzero-project-download{position:relative;z-index:1;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:36px;height:36px;padding:0;border:1px solid rgba(255,255,255,.22);border-radius:999px;background:linear-gradient(155deg,rgba(255,255,255,.14) 0%,rgba(28,31,38,.58) 38%,rgba(18,20,25,.68) 100%);backdrop-filter:blur(22px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(22px) saturate(1.85) brightness(1.05);box-shadow:0 6px 18px rgba(0,0,0,.28),inset 0 1px 1px rgba(255,255,255,.42),inset 0 -1px 1px rgba(255,255,255,.08);color:#f3f2ef;cursor:pointer;transition:background .18s,color .18s,border-color .18s,box-shadow .18s,transform .16s}
      #flowzero-project-select svg,#flowzero-project-download svg{width:17px;height:17px;flex:none;pointer-events:none}
      #flowzero-project-select{position:relative;width:auto;min-width:74px;padding:0 16px;font:600 12.5px/1 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable",system-ui,sans-serif;white-space:nowrap}
      #flowzero-project-select:hover,#flowzero-project-download:hover:not(:disabled),#flowzero-project-download[aria-expanded=true]{background:linear-gradient(155deg,rgba(255,255,255,.22) 0%,rgba(36,40,48,.66) 38%,rgba(22,24,30,.74) 100%);border-color:rgba(255,255,255,.34)}
      #flowzero-project-select:active:not(:disabled),#flowzero-project-download:active:not(:disabled){transform:scale(.96)}
      #flowzero-header-menu{position:fixed;z-index:2147483647;box-sizing:border-box;width:128px;padding:6px;border:1px solid rgba(255,255,255,.22);border-radius:20px;background:linear-gradient(155deg,rgba(255,255,255,.14) 0%,rgba(28,31,38,.58) 32%,rgba(18,20,25,.68) 100%);backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);color:#f3f2ef;box-shadow:0 18px 48px rgba(0,0,0,.44),inset 0 1px 1px rgba(255,255,255,.42),inset 1px 0 1px rgba(255,255,255,.14);font:600 12.5px/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable",system-ui,sans-serif}
      #flowzero-header-menu[hidden]{display:none}
      #flowzero-header-menu button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;border:0;border-radius:12px;background:transparent;color:inherit;padding:9px 12px;cursor:pointer;text-align:center;font:inherit;transition:background .16s,color .16s}
      #flowzero-header-menu button:hover,#flowzero-header-menu button:focus-visible{background:rgba(243,242,239,.94);color:#141518;outline:none}
      #flowzero-project-select[aria-pressed="true"]{background:rgba(243,242,239,.94);color:#141518;border-color:rgba(255,255,255,.9);box-shadow:0 6px 20px rgba(0,0,0,.3),inset 0 1px 1px #fff}
      #flowzero-project-select[aria-pressed="true"]:hover{background:#ffffff;border-color:#ffffff}
      #flowzero-project-select:focus-visible,#flowzero-project-download:focus-visible{outline:none;box-shadow:0 0 0 1.5px rgba(243,242,239,.85),inset 0 1px 1px rgba(255,255,255,.45)}
      #flowzero-project-select:disabled,#flowzero-project-download:disabled{opacity:.38;cursor:default}
      #flowzero-project-select[hidden],#flowzero-project-download[hidden]{display:none}
      @media(prefers-reduced-motion:reduce){#flowzero-project-select,#flowzero-project-download,.flowzero-batch-checkbox,#flowzero-header-menu button{transition:none}}
    `;
    document.head.appendChild(style);
  }
  function toggleSelectionMode(){
    if(!enabled||running||preparing||choosingFolder||queue)return;
    mode=!mode;
    if(!mode)selected.clear();
    chrome.storage.local.set({flowzero_show_page_selection_v1:mode});
    renderSelection();renderToolbar();
  }
  function buildHorizontalJoinedPath(w1,w2,h,gap=6){
    const r=h/2,xM=w1,xH=w1+gap,xMid=w1+gap/2,pinch=6.5,f=v=>v.toFixed(1);
    const x1=xM-r*.55,x2=xH+r*.55,xR=xH+w2;
    return `M${f(r)},0 L${f(x1)},0 `
      +`C${f(xMid)},${f(pinch)} ${f(xMid)},${f(pinch)} ${f(x2)},0 `
      +`L${f(xR-r)},0 Q${f(xR)},0 ${f(xR)},${f(r)} Q${f(xR)},${f(h)} ${f(xR-r)},${f(h)} `
      +`L${f(x2)},${f(h)} C${f(xMid)},${f(h-pinch)} ${f(xMid)},${f(h-pinch)} ${f(x1)},${f(h)} `
      +`L${f(r)},${f(h)} Q0,${f(h)} 0,${f(r)} Q0,0 ${f(r)},0 Z`;
  }
  function buildHeaderMenuLiquidPath(pw,ph,neckCx,gap=5){
    const r=18,by=gap+3,nh=10,cx=Math.max(r,Math.min(pw-r,neckCx));
    const xL=Math.max(4,cx-nh),xR=Math.min(pw-r,cx+nh),xFlL=Math.max(0,xL-10),xFlR=Math.min(pw-r,xR+14);
    const f=v=>v.toFixed(1);
    const body=`M${f(xR)},0 C${f(xR)},${f(by*.45)} ${f(xR+4)},${f(by)} ${f(xFlR)},${f(by)} `
      +`L${f(pw-r)},${f(by)} Q${f(pw)},${f(by)} ${f(pw)},${f(by+r)} `
      +`L${f(pw)},${f(by+ph-r)} Q${f(pw)},${f(by+ph)} ${f(pw-r)},${f(by+ph)} `
      +`L${f(r)},${f(by+ph)} Q0,${f(by+ph)} 0,${f(by+ph-r)} `
      +`L0,${f(by+r)} `
      +(xFlL>0?`Q0,${f(by)} ${f(Math.min(r,xFlL))},${f(by)} L${f(xFlL)},${f(by)} `:"")
      +`C${f(Math.max(0,xL-4))},${f(by*.75)} ${f(xL)},${f(by*.35)} ${f(xL)},0`;
    return {clip:body+" Z",rim:body};
  }
  function syncHeaderClusterLiquid(){
    const cluster=document.getElementById("flowzero-header-cluster");
    const liquid=document.getElementById("flowzero-cluster-liquid");
    const btn=document.getElementById("flowzero-project-select");
    const dl=document.getElementById("flowzero-project-download");
    if(!cluster||!liquid||!btn||!dl||!dl.isConnected||btn.offsetWidth<1||dl.offsetWidth<1){
      if(liquid)liquid.hidden=true;
      cluster?.classList.remove("flowzero-cluster-joined");
      return;
    }
    const d=buildHorizontalJoinedPath(btn.offsetWidth,dl.offsetWidth,36,6);
    const glass=liquid.querySelector(".flowzero-cluster-glass");
    const rim=liquid.querySelector(".flowzero-cluster-rim path");
    if(glass)glass.style.clipPath=`path("${d}")`;
    if(rim)rim.setAttribute("d",d);
    liquid.hidden=false;
    cluster.classList.add("flowzero-cluster-joined");
  }
  function closeHeaderMenu(focus=false){
    clearTimeout(headerMenuTimer);headerMenuTimer=null;headerMenuKeyboard=false;headerMenuOpen=false;
    const panel=document.getElementById("flowzero-header-menu"),button=document.getElementById("flowzero-project-download"),liquid=document.getElementById("flowzero-header-menu-liquid");
    if(panel){panel.hidden=true;panel.classList.remove("flowzero-menu-fused");}
    if(liquid)liquid.hidden=true;
    if(button){button.setAttribute("aria-expanded","false");if(focus)button.focus({preventScroll:true});}
  }
  function positionHeaderMenu(){
    const button=document.getElementById("flowzero-project-download"),panel=document.getElementById("flowzero-header-menu"),liquid=document.getElementById("flowzero-header-menu-liquid");
    if(!headerMenuOpen||!button||!panel){if(liquid)liquid.hidden=true;return;}
    const rect=button.getBoundingClientRect();
    const gap=5;
    const pw=panel.offsetWidth||128,ph=panel.offsetHeight||88;
    const left=Math.max(8,Math.min(rect.left,innerWidth-pw-12));
    const top=Math.min(rect.bottom+gap,Math.max(8,innerHeight-ph-8));
    panel.style.left=left+"px";
    panel.style.top=top+"px";
    if(liquid){
      const canFuse=top>=rect.bottom&&pw>36&&ph>36;
      if(!canFuse){liquid.hidden=true;panel.classList.remove("flowzero-menu-fused");return;}
      const neckTop=rect.bottom-3,actualGap=Math.max(2,top-rect.bottom);
      liquid.style.left=left+"px";liquid.style.top=neckTop+"px";
      liquid.style.width=pw+"px";liquid.style.height=(ph+actualGap+3)+"px";
      const {clip,rim}=buildHeaderMenuLiquidPath(pw,ph,(rect.left+rect.width/2)-left,actualGap);
      const glass=liquid.querySelector(".flowzero-menu-glass"),rimPath=liquid.querySelector(".flowzero-menu-rim path");
      if(glass)glass.style.clipPath=`path("${clip}")`;
      if(rimPath)rimPath.setAttribute("d",rim);
      liquid.hidden=false;panel.classList.add("flowzero-menu-fused");
    }
  }
  function renderHeaderMenu(){
    const panel=document.getElementById("flowzero-header-menu");if(!panel||!headerMenuOpen)return;
    const items=[...selected.keys()].map(id=>catalog.get(id)).filter(Boolean);
    const images=items.some(item=>item.kind==="image"&&item.origin!=="uploaded");
    const originals=items.some(item=>item.kind==="image"&&item.origin==="uploaded"),videos=items.some(item=>item.kind==="video");
    const signature=JSON.stringify([images,originals,videos,selected.size,I18n?.getLocale?.()||"vi"]);
    if(signature!==headerMenuSignature){
      headerMenuSignature=signature;panel.replaceChildren();
      // Mixed selections use the image quality; uploaded images and videos
      // retain their own original/720p quality in media.downloadQuality.
      const choices=images?["1k","2k"]:originals&&videos?["original","720p"]:originals?["original"]:["720p"];
      for(const q of choices){
        const option=document.createElement("button");option.type="button";option.setAttribute("role","menuitem");
        option.textContent=q==="original"?t("common.original",null,"Gốc"):q==="720p"?"720p":q.toUpperCase();option.dataset.quality=q;
        option.addEventListener("click",event=>{
          event.stopPropagation();if(["1k","2k"].includes(q))imageQuality=q;
          closeHeaderMenu();renderToolbar();void downloadSelectedFromHeader();
        });panel.append(option);
      }
    }
    positionHeaderMenu();
  }
  function scheduleHeaderMenuClose(){
    clearTimeout(headerMenuTimer);headerMenuTimer=setTimeout(()=>{
      const button=document.getElementById("flowzero-project-download"),panel=document.getElementById("flowzero-header-menu");
      if(!button?.matches(":hover")&&!panel?.matches(":hover")&&!headerMenuKeyboard)closeHeaderMenu();
    },300);
  }
  function openHeaderMenu(keyboard=false){
    clearTimeout(headerMenuTimer);headerMenuTimer=null;
    if(headerMenuOpen){if(keyboard){headerMenuKeyboard=true;document.querySelector("#flowzero-header-menu button")?.focus({preventScroll:true});}return;}
    let panel=document.getElementById("flowzero-header-menu");
    if(!panel){panel=document.createElement("div");panel.id="flowzero-header-menu";panel.setAttribute("role","menu");panel.setAttribute("aria-label",t("batch.qualityAria",null,"Chọn chất lượng tải xuống"));
      panel.addEventListener("pointerenter",()=>{clearTimeout(headerMenuTimer);headerMenuTimer=null;});
      panel.addEventListener("pointerleave",scheduleHeaderMenuClose);
      panel.addEventListener("focusout",event=>{if(!panel.contains(event.relatedTarget)&&event.relatedTarget?.id!=="flowzero-project-download"){headerMenuKeyboard=false;scheduleHeaderMenuClose();}});
      document.body.append(panel);}
    if(!document.getElementById("flowzero-header-menu-liquid")){
      const liquid=document.createElement("div");liquid.id="flowzero-header-menu-liquid";liquid.hidden=true;liquid.setAttribute("aria-hidden","true");
      liquid.innerHTML='<div class="flowzero-menu-glass"></div><svg class="flowzero-menu-rim" aria-hidden="true"><path fill="none" stroke="rgba(255,255,255,.32)" stroke-width="1.25" stroke-linejoin="round"/></svg>';
      document.body.append(liquid);
    }
    headerMenuOpen=true;headerMenuKeyboard=keyboard;headerMenuSignature="";panel.hidden=false;
    document.getElementById("flowzero-project-download")?.setAttribute("aria-expanded","true");
    renderHeaderMenu();if(keyboard)panel.querySelector("button")?.focus({preventScroll:true});
  }
  document.addEventListener("pointerdown",event=>{if(headerMenuOpen&&!event.target.closest?.("#flowzero-project-download, #flowzero-header-menu"))closeHeaderMenu();},true);
  document.addEventListener("keydown",event=>{
    if(!headerMenuOpen)return;
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();closeHeaderMenu(true);return;}
    if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
    const panel=document.getElementById("flowzero-header-menu");if(!panel?.contains(document.activeElement))return;
    const buttons=[...panel.querySelectorAll("button:not(:disabled)")],index=buttons.indexOf(document.activeElement);
    const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+(event.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length;
    event.preventDefault();buttons[next]?.focus({preventScroll:true});
  },true);
  window.addEventListener("resize",()=>{positionHeaderMenu();syncHeaderClusterLiquid();});
  window.addEventListener("scroll",positionHeaderMenu,true);
  function renderProjectSelect(){
    let cluster=document.getElementById("flowzero-header-cluster"),button=document.getElementById("flowzero-project-select"),download=document.getElementById("flowzero-project-download");
    // Current Flow uses a hidden heading plus an editable project title.
    // Anchor to its wrapper, so renaming and Angular remounts keep working.
    const title=document.querySelector("nav.nav-header > .header-title")||
      document.querySelector("nav .header-title, nav h1, nav [role='heading'][aria-level='1']");
    if(!enabled||!title||!/\/project\/[^/]+/.test(location.pathname)){closeHeaderMenu();cluster?.remove();button?.remove();download?.remove();return;}
    if(!cluster){
      cluster=document.createElement("div");cluster.id="flowzero-header-cluster";
      const liquid=document.createElement("div");liquid.id="flowzero-cluster-liquid";liquid.hidden=true;liquid.setAttribute("aria-hidden","true");
      liquid.innerHTML='<div class="flowzero-cluster-glass"></div><svg class="flowzero-cluster-rim" aria-hidden="true"><path fill="none" stroke="rgba(255,255,255,.32)" stroke-width="1.25" stroke-linejoin="round"/></svg>';
      cluster.append(liquid);
    }
    if(cluster.previousElementSibling!==title)title.after(cluster);
    if(!button){
      button=document.createElement("button");button.id="flowzero-project-select";button.type="button";
      button.textContent=t("batch.select",null,"Chọn");
      button.setAttribute("aria-label",button.textContent);
      for(const type of ["pointerdown","pointerup","mousedown","mouseup","dblclick","click"])
        button.addEventListener(type,event=>{event.stopPropagation();if(type==="click"){event.preventDefault();toggleSelectionMode();}});
    }
    const selectText=t("batch.select",null,"Chọn");
    if(button.textContent!==selectText){button.textContent=selectText;button.setAttribute("aria-label",selectText);}
    if(button.parentElement!==cluster)cluster.append(button);
    const pressed=String(mode),label=mode?t("batch.selectHide",null,"Ẩn dấu chọn media trên Flow"):t("batch.selectShow",null,"Chọn media trên Flow");
    if(button.getAttribute("aria-pressed")!==pressed)button.setAttribute("aria-pressed",pressed);
    if(button.title!==label)button.title=label;
    button.disabled=running||preparing||choosingFolder||!!queue;
    if(selected.size<2){closeHeaderMenu();download?.remove();syncHeaderClusterLiquid();return;}
    if(!download){
      download=document.createElement("button");download.id="flowzero-project-download";download.type="button";
      download.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v11m-4-4 4 4 4-4M5 16v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      download.setAttribute("aria-haspopup","menu");download.setAttribute("aria-expanded","false");download.setAttribute("aria-controls","flowzero-header-menu");
      download.addEventListener("pointerenter",event=>{if(event.pointerType!=="touch"&&!download.disabled)openHeaderMenu();});
      download.addEventListener("pointerleave",scheduleHeaderMenuClose);
      for(const type of ["pointerdown","pointerup","mousedown","mouseup","dblclick","click"])
        download.addEventListener(type,event=>{event.stopPropagation();if(type==="click"){event.preventDefault();openHeaderMenu(event.detail===0);}});
    }
    if(download.parentElement!==cluster||download.previousElementSibling!==button)button.after(download);
    const downloadLabel=t("batch.downloadSelected",{count:selected.size},`Tải xuống ${selected.size} media đã chọn`);
    if(download.getAttribute("aria-label")!==downloadLabel)download.setAttribute("aria-label",downloadLabel);
    if(download.getAttribute("aria-expanded")!==String(headerMenuOpen))download.setAttribute("aria-expanded",String(headerMenuOpen));
    if(download.title!==downloadLabel)download.title=downloadLabel;
    download.disabled=running||preparing||choosingFolder||!!queue;
    syncHeaderClusterLiquid();
    if(download.disabled)closeHeaderMenu();else renderHeaderMenu();
  }
  function renderSelection() {
    document.querySelectorAll(".flowzero-batch-checkbox").forEach(btn=> {
      if(!mode || !enabled || running || !btn.parentElement?.isConnected) btn.remove();
    });
    if(!mode || !enabled || running) {
      document.querySelectorAll(".flowzero-selectable-card").forEach(card=>card.classList.remove("flowzero-selectable-card","flowzero-card-selected"));
      for(const [card,oldValue] of patchedPositions) if(card.isConnected) card.style.position=oldValue;
      patchedPositions.clear();
      return;
    }
    const cards = new Set(Array.from(document.querySelectorAll(CARD_SELECTOR)).map(canonical).filter(Boolean));
    for(const card of cards) {
      const rect=card.isConnected?card.getBoundingClientRect():null;
      if(!rect || Math.max(rect.width,rect.height)<80 || Math.min(rect.width,rect.height)<24) continue;
      if(!bridge()?.source?.(card)) continue;
      const id=identity(card), existing=Array.from(card.children).find(c=>c.classList?.contains("flowzero-batch-checkbox"));
      card.classList.add("flowzero-selectable-card");
      card.classList.toggle("flowzero-card-selected",selected.has(id));
      if(existing){
        const checked=selected.has(id);
        if(existing.getAttribute("aria-pressed")!==String(checked))existing.setAttribute("aria-pressed",String(checked));
        continue;
      }
      const btn=document.createElement("button");btn.type="button";btn.className="flowzero-batch-checkbox";
      btn.setAttribute("aria-label",t("batch.selectItemAria",null,"Chọn media cho FlowZero"));
      btn.setAttribute("aria-pressed",String(selected.has(id)));
      btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      for(const type of ["pointerdown","pointerup","mousedown","mouseup","touchstart","click"])
        btn.addEventListener(type,ev=>{ev.stopPropagation();if(type==="click"){ev.preventDefault();toggle(card);}});
      if(getComputedStyle(card).position==="static"){
        if(!patchedPositions.has(card))patchedPositions.set(card,card.style.position);
        card.style.position="relative";
      }
      card.appendChild(btn);
    }
  }
  // Treat the media surface as a selection target while preserving hotbars,
  // quick-download controls, and other independently interactive controls.
  document.addEventListener("click",event=>{
    if(!event.isTrusted||event.detail===0||event.button!==0||!mode||!enabled||running)return;
    const target=event.target instanceof Element?event.target:null;
    const card=target?.closest(".flowzero-selectable-card");
    if(!card||!card.isConnected||!bridge()?.source?.(card))return;
    if(target.closest(".flowzero-batch-checkbox, .flowzero-btn-wrapper, flow-image-hotbar, flow-video-hotbar, flow-hotbar-container, [role='menu'], [role='menuitem']"))return;
    const control=target.closest("button, a, input, select, textarea, [role='button'], [role='checkbox'], [role='switch'], [contenteditable='true']");
    if(control&&card.contains(control)&&!control.querySelector("img, video, flow-image-tile, flow-video-tile"))return;
    event.preventDefault();event.stopImmediatePropagation();toggle(card);
  },true);
  function toggle(card) {
    if(running || queue?.items?.some(i=>["resolving","native_triggered","download_started"].includes(i.status)))return;
    const id=identity(card);
    if(selected.has(id)) selected.delete(id);
    else {
      if(selected.size>=LIMIT) {alert(t("batch.limitAlert",null,"Batch V1 tối đa 20 file."));return;}
      if(originFilter!=="all"&&catalog.get(id)?.origin!==originFilter)originFilter="all";
      selected.set(id,{id,kind:cardKind(card),project:project()});
    }
    renderSelection();renderToolbar();
  }
  function selectFiltered() {
    observeCards();
    for(const item of catalog.values()){
      if(selected.size>=LIMIT)break;
      if(item.project!==project()||originFilter!=="all"&&item.origin!==originFilter)continue;
      const id=item.id;
      if(!selected.has(id))selected.set(id,{id,kind:item.kind,project:item.project});
    }
    renderSelection();renderToolbar();
  }
  async function openFolder(){
    if(running||choosingFolder)return;
    choosingFolder=true;renderToolbar();
    try{
      await globalThis.FlowZeroBotFolder.choose(queue?.folderSessionId||globalThis.FlowZeroBotFolder.sessionId,project());
      folderNotice="";
    }catch(error){if(error.name!=="AbortError")folderNotice=error.message;}
    finally{choosingFolder=false;renderToolbar();}
  }
  async function startFolder(){
    const sessionId=globalThis.FlowZeroBotFolder.sessionId;
    if(!sessionId)return;
    await withFolderAccess(async()=>{
      const result=await start({sessionId,ids:[...selected.keys()],quality:imageQuality});
      if(result&&!result.ok)folderNotice=result.error;
    });
  }
  async function downloadSelectedFromHeader(){
    if(!enabled||selected.size<2||running||preparing||choosingFolder||queue)return;
    if(!globalThis.FlowZeroBotFolder.sessionId){botUI?.openSettings();return;}
    await startFolder();
    if(folderNotice)botUI?.open();
  }
  async function withFolderAccess(action){
    if(running||choosingFolder)return;
    choosingFolder=true;
    try{
      const permission=globalThis.FlowZeroBotFolder.authorize();
      renderToolbar();await permission;
      folderNotice="";return await action();
    }catch(error){folderNotice=error.message;}
    finally{choosingFolder=false;renderToolbar();}
  }
  async function retryFailed(){
    if(running||!queue||queue.items.some(x=>x.status==="needs_review"))return;
    if(queue.folderSessionId&&queue.items.some(x=>x.status==="failed"&&x.outputId)){
      folderNotice=t("batch.recoverPrompt",null,"File đã được xử lý. Bấm Khôi phục file đã xử lý để lưu tiếp vào thư mục.");renderToolbar();return;
    }
    for(const item of queue.items)if(item.status==="failed"){
      item.status="queued";item.attemptId=null;item.downloadId=null;item.error=null;
    }
    queue.paused=false;await save();void run();
  }
  async function closeQueue(){
    if(running||!queue)return;
    if(queue.items.some(i=>i.status==="needs_review")&&
      !confirm(t("batch.closeUncertainConfirm",null,"Có tác vụ chưa rõ kết quả. Hãy kiểm tra thư mục và Chrome Downloads trước khi đóng hàng đợi. Bạn đã kiểm tra?")))return;
    await send({action:"batchRelease",batchId:queue.id});queue=null;selected.clear();
    folderNotice="";globalThis.FlowZeroBotStatus.reset();
    await save();renderToolbar();renderSelection();
  }
  async function closeCompletedQueue(){
    if(!queue?.items.length||queue.items.some(item=>item.status==="queued"))return false;
    const total=queue.items.length,completed=queue.items.filter(item=>item.status==="completed").length,skipped=total-completed;
    await send({action:"batchRelease",batchId:queue.id});
    queue=null;selected.clear();pauseRequested=false;
    folderNotice="";
    const text=!skipped?t("batch.summaryAllSaved",{completed},"Đã lưu đủ "+completed+" file."):completed>0?t("batch.summaryPartial",{completed,total,skipped},`Đã lưu ${completed}/${total} file · bỏ qua ${skipped} lỗi.`):t("batch.summaryAllSkipped",{skipped},`Đã bỏ qua ${skipped} file lỗi.`);
    globalThis.FlowZeroBotStatus.report({text,type:!skipped?"success":"info",duration:5500});
    return true;
  }
  function renderToolbar(){
    renderProjectSelect();
    if(!botUI)botUI=globalThis.FlowZeroBotUI.mount({
      selectFiltered,clearSelection:()=>{selected.clear();renderSelection();renderToolbar();},
      toggleSelectMode:toggleSelectionMode,
      setQuality:quality=>{if(running||queue||!["1k","2k"].includes(quality))return;imageQuality=quality;renderToolbar();},
      openFolder,startFolder,authorizeFolder:()=>withFolderAccess(()=>{}),
      clearNotice:()=>{folderNotice="";globalThis.FlowZeroBotStatus.reset();renderToolbar();},
      setFilter:value=>{
        if(!["all","generated","uploaded"].includes(value))return;
        originFilter=value;
        let pruned=false;
        if(!running&&!queue&&value!=="all")for(const id of selected.keys())if(catalog.get(id)?.origin!==value){selected.delete(id);pruned=true;}
        if(pruned||mode)renderSelection();
        renderToolbar();
      },
      refresh:()=>{observeCards();renderToolbar();},
      toggleMedia:id=>{
        if(running||queue)return;
        const item=catalog.get(id);if(!item||item.project!==project())return;
        if(selected.has(id))selected.delete(id);
        else if(selected.size<LIMIT)selected.set(id,{id,kind:item.kind,project:item.project});
        chrome.storage.local.set({flowzero_show_page_selection_v1:mode});renderSelection();renderToolbar();
      },
      pause:()=>{if(!queue)return;pauseRequested=true;queue.paused=true;save();renderToolbar();},
      resume:()=>withFolderAccess(resume),retry:()=>withFolderAccess(retryFailed),closeQueue,
      recover:()=>withFolderAccess(async()=>{const result=await recoverProcessed();if(!result.ok)folderNotice=result.error;else if(queue)folderNotice=t("batch.recoveredNotice",null,"Đã khôi phục file đã xử lý.");})
    });
    botUI.update({enabled,mode,selected:selected.size,quality:imageQuality,running,preparing:preparing||choosingFolder,pauseRequested,
      folderName:globalThis.FlowZeroBotFolder.name,folderNeedsPermission:globalThis.FlowZeroBotFolder.needsPermission,folderNotice,originFilter,
      media:[...catalog.values()].filter(x=>x.project===project()).map(x=>({id:x.id,kind:x.kind,label:x.label,thumbnail:x.thumbnail,origin:x.origin,originReason:x.originReason,selected:selected.has(x.id)})),
      queueId:queue?.id||null,paused:!!queue?.paused,folder:!!queue?.folderSessionId,
      recoverable:!!queue?.items.some(recoverable),
      items:(queue?.items||[]).map(item=>({...item,label:item.filename||catalog.get(item.id)?.label||null}))});
  }
  function renderPanel(){renderToolbar();}
  async function start(options){
    const folder=options?.sessionId;
    if(running||preparing||queue||!enabled||!folder)return {ok:false,error:t("batch.closeCurrentFirst",null,"Hãy đóng hàng đợi hiện tại trước khi bắt đầu.")};
    preparing=true;
    try {
    observeCards();
    const items=folder?options.ids.map(id=>catalog.get(id)).filter(Boolean).map(({id,kind,project,origin})=>({id,kind,project,origin})):[...selected.values()];
    if(!items.length||items.length>LIMIT||new Set(items.map(x=>x.id)).size!==items.length||folder&&items.length!==options.ids.length)
      return {ok:false,error:t("batch.invalidSelectionRange",null,"Chọn từ 1 đến 20 media hợp lệ.")};
    if(items.some(x=>x.project!==project())){alert(t("batch.projectChangedAlert",null,"Project đã thay đổi, hãy chọn lại."));return;}
    // Persist identity, not media bytes. Revalidate the card before every action.
    const id=uuid();
    queue={id,project:project(),folderSessionId:folder||null,paused:false,items:items.map(x=>({
      ...x,quality:media.downloadQuality(x,folder?options.quality:imageQuality),status:"queued",attemptId:null,downloadId:null,error:null
    }))};
    folderNotice="";
    await save();renderToolbar();renderPanel(true);void run();
    return {ok:true};
    } finally {preparing=false;}
  }
  async function resume(){
    if(!queue || queue.items.some(x=>x.status==="needs_review"))return;
    queue.paused=false;await save();run();
  }
  async function recoverProcessed(){
    if(running||!queue?.folderSessionId)return {ok:false,error:t("batch.queueNotReady",null,"Hàng đợi chưa sẵn sàng")};
    running=true;renderToolbar();renderPanel(true);renderSelection();
    try{
      const lease=await send({action:"batchAcquire",batchId:queue.id});
      if(!lease.ok)throw new Error(lease.error);
      const ready=await send({action:"folderReady",sessionId:queue.folderSessionId,batchId:queue.id});
      if(!ready.ok)throw new Error(t("batch.reselectFolderBeforeRecover",null,"Chọn lại thư mục trong menu bot trước khi khôi phục."));
      let failure=null;
      for(const item of queue.items.filter(recoverable)){
        const legacySafe=item.legacyBeforeWrite===true||item.error==="Native menu outcome uncertain; check Chrome Downloads";
        if(legacySafe)item.legacyBeforeWrite=true;
        const staged=await send({action:"folderRecover",sessionId:queue.folderSessionId,batchId:queue.id,attemptId:item.attemptId,legacySafe});
        if(!staged.ok){
          item.error=staged.error;failure=staged.error;
          if(staged.uncertain)item.status="needs_review";
          await save();continue;
        }
        if(staged.kind!==item.kind)throw new Error(t("batch.mediaTypeMismatch",null,"Loại media không khớp lượt cũ"));
        if(staged.completed){item.status="completed";item.filename=staged.filename;item.error=null;await save();continue;}
        // Only reuse a verified, not-yet-written Blob. A durable completion
        // receipt above can reconcile an acknowledgement lost after close().
        item.status="writing";item.outputId=staged.outputId;if(legacySafe)item.quality="original";
        item.filename=staged.filename||item.filename||`flowzero_recovered_${item.attemptId.slice(-8)}${item.kind==="video"?".mp4":".png"}`;
        await save();renderPanel(true);
        const written=await send({action:"folderWrite",sessionId:queue.folderSessionId,batchId:queue.id,
          attemptId:item.attemptId,outputId:staged.outputId,filename:item.filename});
        item.status=written.ok?"completed":written.uncertain?"needs_review":"failed";
        item.filename=written.filename||item.filename;item.error=written.error||null;await save();
        if(!written.ok)throw new Error(written.error||t("batch.writeFailed",null,"Chưa ghi được file"));
      }
      return failure?{ok:false,error:failure}:{ok:true};
    }catch(error){return {ok:false,error:error.message};}
    finally{
      queue.paused=true;
      if(!await closeCompletedQueue()&&!queue.items.some(x=>x.status==="needs_review"))await send({action:"batchRelease",batchId:queue.id});
      running=false;
      await save();renderPanel(true);renderToolbar();renderSelection();
    }
  }
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  async function waitForResult(promise,timeout) {
    let timer;try {
      return await Promise.race([promise,new Promise(resolve=>timer=setTimeout(()=>resolve({
        success:false,uncertain:true,error:"Native download result unknown"}),timeout))]);
    } finally {clearTimeout(timer);}
  }
  async function waitForChromeDownload(downloadId) {
    const deadline=Date.now()+10*60*1000;
    while(Date.now()<deadline){
      const response=await send({action:"batchDownloadStatus",downloadId});
      if(response.ok&&response.state==="complete")return {status:"completed"};
      if(response.ok&&response.state==="interrupted")return {status:"failed",error:response.error||"Chrome download interrupted"};
      if(!response.ok)return {status:"needs_review",error:response.error||"Download status unavailable"};
      await sleep(650);
    }
    return {status:"needs_review",error:"Chrome download completion not confirmed"};
  }
  async function run() {
    if(running||!queue||!enabled)return;
    running=true;pauseRequested=false;renderToolbar();renderPanel(true);renderSelection();
    let acquired=false;
    try {
      const lease=await send({action:"batchAcquire",batchId:queue.id});
      if(!lease?.ok)throw new Error(lease?.error||"Cannot acquire batch lock");
      acquired=true;
      for(const item of queue.items){
        if(queue.paused||pauseRequested||!enabled||project()!==queue.project)break;
        if(item.status!=="queued")continue;
        const refreshed=await send({action:"batchAcquire",batchId:queue.id});
        if(!refreshed?.ok) {
          queue.paused=true;
          item.error=refreshed?.error||"Batch lease expired";
          await save();break;
        }
        if(queue.folderSessionId){
          const ready=await send({action:"folderReady",sessionId:queue.folderSessionId,batchId:queue.id});
          if(!ready.ok){queue.paused=true;item.error=ready.error||t("batch.reselectFolder",null,"Chọn lại thư mục trong menu bot.");await save();break;}
        }
        const card=await resolve(item);
        if(!card||cardKind(card)!==item.kind||!bridge()?.source?.(card)){
          item.status="skipped";item.error="Selected card missing or changed";await save();renderPanel(true);continue;
        }
        item.status="resolving";item.attemptId=uuid();await save();renderPanel(true);
        let initiated;
        try {
          if(queue.folderSessionId){
            const armed=await send({action:"folderArm",sessionId:queue.folderSessionId,batchId:queue.id,attemptId:item.attemptId});
            if(!armed.ok)throw new Error(armed.error||t("batch.armFolderFailed",null,"Không thể chuẩn bị lưu thư mục"));
          }
          initiated=await bridge().trigger(card,item.kind,item.quality,queue.id,item.attemptId,queue.folderSessionId);
          item.status="native_triggered";await save();renderPanel(true);
          if(!initiated.triggered){
            item.status="skipped";
            item.error=initiated.retryable?t("batch.flowClosedMenu",null,"Flow đã đóng menu trước khi tải"):t("batch.triggerMenuFailed",null,"Không kích hoạt được menu tải");
            await save();renderPanel(true);continue;
          }
          const result=await waitForResult(initiated.result,media.resultTimeout(item.kind));
          bridge()?.finish(queue.id,item.attemptId);
          if(result.uncertain){
            item.status="skipped";item.error=result.error;await save();renderPanel(true);continue;
          }
          if(result.nativeQuality)item.quality=result.nativeQuality;
          if(!result.success || (queue.folderSessionId ? !result.outputId : !Number.isInteger(result.downloadId))){
            item.status="failed";item.error=result.error||"Verified cleaned file unavailable";await save();renderPanel(true);continue;
          }
          if(queue.folderSessionId){
            item.status="writing";item.filename=result.filename;item.outputId=result.outputId;await save();renderPanel(true);
            const written=await send({action:"folderWrite",sessionId:queue.folderSessionId,batchId:queue.id,
              attemptId:item.attemptId,outputId:result.outputId,filename:result.filename});
            item.status=written.ok?"completed":"failed";
            item.filename=written.filename||result.filename;item.error=written.error||null;
            await save();renderPanel(true);continue;
          }
          item.downloadId=result.downloadId;item.status="download_started";await save();renderPanel(true);
          const verified=await waitForChromeDownload(result.downloadId);
          item.status=verified.status==="needs_review"?"skipped":verified.status;item.error=verified.error||null;await save();renderPanel(true);
        } catch(err) {
          item.status="failed";item.error=err.message||"Unknown attempt state";
          await save();renderPanel(true);continue;
        } finally {
          bridge()?.finish(queue.id,item.attemptId);
          if(queue.folderSessionId)await send({action:"folderDisarm",sessionId:queue.folderSessionId,batchId:queue.id,attemptId:item.attemptId});
        }
      }
    }catch(err){
      queue.paused=true;
      const first=queue.items.find(x=>x.status==="queued");
      if(first){first.error=err.message||"Cannot start batch";}
      await save();
    }finally{
      if(!queue.items.some(x=>x.status==="queued"))
        queue.paused=true;
      if(!await closeCompletedQueue()&&acquired)await send({action:"batchRelease",batchId:queue.id});
      running=false;
      await save();renderPanel(true);renderToolbar();renderSelection();
    }
  }
  let initPromise = null, initDone = false, lastInitError = "";
  function ensureInit(){
    if(initDone)return Promise.resolve(true);
    if(initPromise)return initPromise;
    initPromise=init().finally(()=>{initPromise=null;});
    return initPromise;
  }
  async function init(){
    try{
      css();
      let context={ok:false,error:"No response"};
      for(let attempt=0;attempt<6;attempt++){
        context=await send({action:"batchTabContext"});
        if(context.ok)break;
        if(attempt<5)await new Promise(resolve=>setTimeout(resolve,300));
      }
      if(!context.ok){
        lastInitError=context.error||"Invalid Flow tab";
        console.warn("[FlowZero] batch init skipped:",lastInitError);
        return false;
      }
      STORE="flowzero_batch_snapshot_v2_tab_"+context.tabId;
      const stored=await chrome.storage.local.get(["flowzero_show_page_selection_v1","flowzero_enabled",STORE,"flowzero_batch_snapshot_v1","flowzero_batch_legacy_imported"]);
      const legacy=stored.flowzero_batch_snapshot_v1;
      if(!stored[STORE]&&legacy?.items?.length&&stored.flowzero_batch_legacy_imported!==legacy.id){
        try {
          if(media.projectKey(legacy.project)===project()){
            stored[STORE]={...legacy,project:project()};
            await chrome.storage.local.set({[STORE]:stored[STORE],flowzero_batch_legacy_imported:legacy.id});
          }
        }catch(_){}
      }
      mode=stored.flowzero_show_page_selection_v1===true;
      enabled=stored.flowzero_enabled!==false;
      if(stored[STORE]?.items?.length){
        queue=stored[STORE];
        queue.paused=true;
        // In-flight work might have completed before the browser/tab restarted.
        // Never retry automatically without reconciliation.
        for(const item of queue.items) {
          if(["resolving","native_triggered","intercepted","processing","download_started","writing"].includes(item.status)) {
            item.status="needs_review";item.error="Interrupted: check Chrome Downloads before restarting";
          }
        }
        await closeCompletedQueue();await save();
      }
      renderToolbar();if(queue)renderPanel(true);
      observeCards();renderToolbar();
      if(mode)renderSelection();
      try{await globalThis.FlowZeroBotFolder.restore(queue?.project===project()?queue.folderSessionId:null,project());}
      catch(error){folderNotice=t("batch.restoreFolderError",{error:error.message},"Không khôi phục được thư mục đã nhớ: "+error.message);}
      renderToolbar();if(queue)renderPanel(true);
      observer=new MutationObserver(()=>{
        if(repaintScheduled)return;repaintScheduled=true;
        requestAnimationFrame(()=>{repaintScheduled=false;observeCards();renderSelection();renderToolbar();});
      });
      observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["src","poster","data-media-id","data-tile-id","aria-label"]});
      chrome.storage.onChanged.addListener((changes,area)=>{
        if(area==="local"&&changes.flowzero_enabled){
          enabled=changes.flowzero_enabled.newValue!==false;
          if(!enabled && queue){queue.paused=true;pauseRequested=true;save();}
          renderToolbar();renderSelection();if(queue)renderPanel(true);
        }
      });
      I18n?.onChange?.(() => {
        headerMenuSignature="";
        observeCards();
        renderToolbar();
        renderSelection();
      });
      let lastProject=project();
      const navigation=setInterval(async()=>{if(project()===lastProject)return;lastProject=project();
        if(queue){queue.paused=true;save();} selected.clear();catalog.clear();
        try{await globalThis.FlowZeroBotFolder.restore(queue?.project===project()?queue.folderSessionId:null,project());}
        catch(error){folderNotice=t("batch.restoreFolderError",{error:error.message},"Không khôi phục được thư mục đã nhớ: "+error.message);}
        observeCards();renderSelection();renderToolbar();},1000);
      window.addEventListener("pagehide",()=>clearInterval(navigation),{once:true});
      lastInitError="";
      initDone=true;
      return true;
    }catch(err){
      lastInitError=err?.message||String(err);
      console.error("[FlowZero] batch init error:",err);
      return false;
    }
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id || sender.tab && !sender.url?.startsWith(chrome.runtime.getURL("")))return;
    if(message.action==="flowzeroOpenBot"){
      if(botUI){botUI.open();respond({ok:true});return;}
      ensureInit().then(()=>{
        if(botUI){botUI.open();respond({ok:true});return;}
        respond({ok:false,error:lastInitError?t("batch.botNotReady",{error:lastInitError},"FlowZero Bot chưa sẵn sàng: "+lastInitError):t("batch.flowNotReady",null,"Flow chưa sẵn sàng. Tải lại trang Flow rồi mở bot.")});
      });
      return true;
    }
    if(message.action==="batchNativeEscaped"){
      const pending=window.__flowZeroBatchPending;
      if(pending?.batchId===message.batchId&&pending?.attemptId===message.attemptId)
        pending.settle({success:false,uncertain:true,error:t("batch.outsideSaveIntercepted",null,"Flow đã mở lượt tải ngoài trình lưu thư mục. Đã chặn; kiểm tra Downloads trước khi thử lại.")});
      return;
    }
    if(message.action==="batchFolderThumbnail"){
      if(message.project!==project()||typeof message.id!=="string"){
        respond({ok:false,error:t("batch.projectOrMediaChanged",null,"Project hoặc media đã thay đổi")});return;
      }
      const item=catalog.get(message.id);
      if(!item||item.project!==project()){respond({ok:false,error:t("batch.mediaNotFound",null,"Không tìm thấy media")});return;}
      const card=mounted(item);
      const dataUrl=card?thumbnailFromCard(card):null;
      respond({ok:true,dataUrl,url:item.thumbnail||null});return;
    }

  });
  window.addEventListener("beforeunload",event=>{if(running||preparing){event.preventDefault();event.returnValue="";}});
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",()=>void ensureInit(),{once:true});
  else void ensureInit();
})();