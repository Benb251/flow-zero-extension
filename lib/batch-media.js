// Classic script shared with isolated content scripts; also importable in tests.
(() => {
  const uuid = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;
  function sourceIdentity(source) {
    try {
      const url = new URL(source);
      if (url.protocol !== "https:") return null;
      const id = url.searchParams.get("name") || url.searchParams.get("mediaId");
      if (id && uuid.test(id)) return "uuid:" + id.match(uuid)[0].toLowerCase();
      const edit = url.pathname.match(/\/edit\/([0-9a-f-]{36})(?:\/|$)/i);
      if (edit && uuid.test(edit[1])) return "uuid:" + edit[1].toLowerCase();
      // Signed query parameters and preview dimensions can change on remount.
      // Retain unknown queries because they may carry the actual media identity.
      if (url.hostname.endsWith(".googleusercontent.com"))
        url.pathname=url.pathname.replace(/=[^/]*$/, "");
      if(url.hostname==="flow.google.com"&&url.pathname.startsWith("/asb/"))
        url.pathname=url.pathname.replace(/=(?:s\d+(?:-[a-z]+)*|mm,\d+,\d+)$/,"");
      url.hash = "";
      for (const key of ["token", "Expires", "Signature", "Key-Pair-Id", "X-Goog-Algorithm", "X-Goog-Credential", "X-Goog-Date", "X-Goog-Expires", "X-Goog-SignedHeaders", "X-Goog-Signature"]) url.searchParams.delete(key);
      return "source:" + url.href;
    } catch (_) { return null; }
  }
  function projectKey(value) {
    const url = new URL(value);
    const project = url.pathname.match(/^(.*?\/project\/[^/]+)/);
    return url.origin + (project ? project[1] : url.pathname);
  }
  function visible(rect, width, height) {
    return Math.max(rect.width, rect.height) >= 80 && Math.min(rect.width, rect.height) >= 24 && rect.bottom > 0 && rect.right > 0 && rect.top < height && rect.left < width;
  }
  const resultTimeout = kind => kind === "video" ? 12 * 60 * 1000 : 150 * 1000;
  function classifyOrigin({reuse=false,hotbar=false,favorite=false,more=false}={}) {
    const t = (key, fb) => globalThis.FlowZeroI18n?.t(key) || fb;
    if(reuse)return {origin:"generated",originReason:t("origin.generatedReason","Flow có nút Sử dụng lại câu lệnh")};
    // Observed Flow image hotbar schema: uploaded media has Favorite and More,
    // generated media additionally has Reuse prompt. Missing/lazy controls are
    // unknown. Filenames, image alt text and download behavior are not evidence.
    if(hotbar&&favorite&&more)return {origin:"uploaded",originReason:t("origin.uploadedReason","Bộ điều khiển ảnh tải lên của Flow; không có Sử dụng lại câu lệnh")};
    return {origin:"unknown",originReason:t("origin.unknownReason","Chưa đủ thông tin từ Flow")};
  }
  function originFromCard(card) {
    const bar=card.querySelector("flow-image-hotbar,flow-video-hotbar");
    if(!bar)return classifyOrigin();
    const buttons=Array.from(bar.querySelectorAll("button"));
    const normalize=text=>String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
    const labels=buttons.map(el=>normalize(el.getAttribute("aria-label")));
    const icons=buttons.map(el=>Array.from(el.querySelectorAll("mat-icon")).map(i=>i.textContent.trim()));
    return classifyOrigin({
      hotbar:!!bar.querySelector("flow-hotbar-container"),
      reuse:labels.some(label=>/^(reuse (?:the )?(?:text )?prompt|su dung lai cau lenh)$/.test(label))||icons.some(list=>list.includes("redo")),
      favorite:icons.some(list=>list.includes("favorite")),
      more:buttons.some((el,i)=>el.getAttribute("aria-haspopup")==="menu"&&icons[i].includes("more_vert"))
    });
  }
  function downloadQuality(item,preferred="2k") {
    return item.kind==="video"?"720p":item.origin==="uploaded"?"original":preferred==="1k"?"1k":"2k";
  }
  function cardKind(card){
    if(card.matches("flow-video-tile")||card.querySelector("flow-video-tile,video"))return "video";
    if(card.querySelector('[aria-label="Play" i],[aria-label="Play video" i]'))return "video";
    return Array.from(card.querySelectorAll("mat-icon,i,.material-symbols-outlined,.material-icons,.google-symbols"))
      .some(el=>/^(play_arrow|play_circle)$/.test(el.textContent.trim()))?"video":"image";
  }
  function quickDownloadOptions({kind,origin}){
    if(kind==="video")return ["720p"];
    if(origin==="uploaded")return ["original"];
    return ["1k","2k"];
  }
  globalThis.FlowZeroBatchMedia = { sourceIdentity, projectKey, visible, resultTimeout, classifyOrigin, originFromCard, downloadQuality, cardKind, quickDownloadOptions };
})();
