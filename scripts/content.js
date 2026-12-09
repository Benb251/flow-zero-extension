/*
 * FlowZero Content Script - Google Flow UI Injector
 * Injects type-aware quick downloads: generated image qualities, uploaded
 * image original, and video 720p via Flow native menus.
 */

(() => {
  if (window.__flowZeroContentInjected) return;
  window.__flowZeroContentInjected = true;
  // Startup beacon: confirms the content script is actually injected on this
  // host after manifest match-pattern changes (labs.google → flow.google.com).
  console.log("[FlowZero] content script active on", location.host);

  const WRAPPER_CLASS = "flowzero-btn-wrapper";
  const PROCESSED_ATTR = "data-flowzero-injected";
  // labs.google legacy classes + flow.google.com custom elements (2026 UI):
  // per-tile card = flow-tile-container (video) or flow-image-tile (image).
  // flow-grid-tile-container is deliberately NOT matched — it may host the
  // context menu for the whole grid and would fuse every tile into one card.
  const MEDIA_OWNER_SELECTOR = ".tile-image-container, [data-test-id='media-tile'], [data-tile-id], flow-tile-container, flow-video-tile, flow-image-tile";

  let isExtensionEnabled = false;
  let userFlowTier = "FREE";
  let nativeInterceptSequence = 0;
  const I18n = globalThis.FlowZeroI18n;
  const t = (key, vars, fb) => I18n ? I18n.t(key, vars) : fb;

  function forwardStateToInterceptor(enabled) {
    const origin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    window.postMessage({ type: "FLOWZERO_STATE_CHANGE", enabled }, origin);
  }

  // Startup state bootstrap at document_start: query storage and notify MAIN interceptor immediately
  chrome.storage.local.get(["flowzero_enabled", "flowzero_detected_tier"], (res) => {
    isExtensionEnabled = res.flowzero_enabled !== false;
    if (res.flowzero_detected_tier) {
      userFlowTier = res.flowzero_detected_tier;
    }
    forwardStateToInterceptor(isExtensionEnabled);
    if (document.readyState !== "loading") {
      updateButtonsVisibility();
      if (isExtensionEnabled) scanAndInject();
    }
  });

  // Listen for storage toggle updates
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.flowzero_enabled !== undefined) {
      isExtensionEnabled = changes.flowzero_enabled.newValue !== false;
      forwardStateToInterceptor(isExtensionEnabled);
      updateButtonsVisibility();
      if (isExtensionEnabled) scanAndInject();
    }
  });

  // Listen for tier detection & intercepted downloads from Main World Interceptor
  window.addEventListener("message", async (event) => {
    if (event.source !== window || !event.data) return;
    const targetOrigin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    if (targetOrigin !== "*" && event.origin !== targetOrigin) return;

    if (event.data.type === "FLOWZERO_TIER_DETECTED" && typeof event.data.tier === "string") {
      userFlowTier = event.data.tier;
      console.log("[FlowZero] Content received tier:", userFlowTier);
      chrome.storage.local.set({ flowzero_detected_tier: userFlowTier });
      updateButtonsVisibility();
      return;
    }

    if (event.data.type === "FLOWZERO_INTERCEPT_DOWNLOAD") {
      const { dataUrl: preloadedDataUrl, url, filename, mediaType } = event.data;
      if (url && typeof url !== "string") return;
      if (preloadedDataUrl && typeof preloadedDataUrl !== "string") return;
      if (!preloadedDataUrl && !url) return;
      nativeInterceptSequence++;
      const batchContext = window.__flowZeroBatchPending || null;
      if (batchContext) {
        batchContext.intercepts++;
        if (batchContext.intercepts > 1) {
          batchContext.settle({success:false,uncertain:true,error:"Multiple intercepts during batch item"});
        }
      }

      if (!isExtensionEnabled) {
        // Just download directly without processing
        const a = document.createElement("a");
        a.href = url || preloadedDataUrl;
        a.download = filename || "download";
        a.setAttribute("data-flowzero-passthrough", "true");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      let isVideo = mediaType === "video" || (typeof filename === "string" && filename.toLowerCase().endsWith(".mp4"));
      if (preloadedDataUrl && preloadedDataUrl.startsWith("data:video/")) isVideo = true;
      if (preloadedDataUrl && preloadedDataUrl.startsWith("data:application/mp4")) isVideo = true;
      if (window._flowZeroPendingVideo) isVideo = true;
      window._flowZeroPendingVideo = false;
      if (batchContext && ((batchContext.kind === "video") !== isVideo)) {
        batchContext.settle({success:false,uncertain:true,error:"Media type differs from selected item"});
        return;
      }
      if (batchContext?.intercepts > 1) return;

      const taskId = "task_" + Date.now();

      if (isVideo) {
        showToast(t("content.preparingVideo", null, "Đang chuẩn bị xử lý video WebCodecs..."), "info", 0, 5);
      } else {
        showToast(t("content.removingWatermark", null, "Đang tự động xóa watermark..."), "info", 3500);
      }

      try {
        let dataUrl = preloadedDataUrl;
        if (!isVideo && !dataUrl && url) {
          dataUrl = await urlToDataUrl(url);
          if (!dataUrl) throw new Error(t("content.convertError", null, "Không thể chuyển đổi dữ liệu từ liên kết"));
        }

        const response = await new Promise((resolve) => {
          chrome.runtime.sendMessage(
            {
              action: isVideo ? "removeVideoWatermarkAndDownload" : "removeWatermarkAndDownload",
              imageUrl: !isVideo ? dataUrl : undefined,
              videoUrl: isVideo ? preloadedDataUrl : undefined,
              mediaUrl: url || undefined,
              mediaType: isVideo ? "video" : "image",
              taskId,
              folderSessionId: batchContext?.folderSessionId || undefined,
              batchAttempt: batchContext ? {batchId:batchContext.batchId,attemptId:batchContext.attemptId} : undefined,
              filename: filename || (isVideo ? `flowzero_${Date.now()}.mp4` : `flowzero_${Date.now()}.png`)
            },
            (res) => resolve(res || { success: false })
          );
        });

        if (response && response.success) {
          if (batchContext) batchContext.settle(response);
          if (batchContext?.folderSessionId) {
            showToast(t("content.savedFolderProgress", null, "Đã xử lý watermark · đang lưu vào thư mục đã chọn"), "info", 2500);
            return;
          }
          // V8 plan Phase 5 UI contract: only format video timing stats when
          // media is a video AND the video-only fields actually exist. Image
          // stats (ncc/mode/threshold/pos) must never render as
          // "undefined frames / NaN s".
          const isNumericVideoStat =
            isVideo &&
            response.stats &&
            typeof response.stats.frames === "number" &&
            typeof response.stats.totalMs === "number";
          const statsMsg = isNumericVideoStat
            ? ` (${response.stats.frames} frames, ${(response.stats.totalMs / 1000).toFixed(1)}s)`
            : "";
          const kindLabel = t(isVideo ? "common.video" : "common.image", null, isVideo ? "video" : "ảnh");
          showToast(
            response.cleaned
              ? t("content.cleanedSaved", { kind: kindLabel, stats: statsMsg }, `Đã xóa watermark & lưu ${kindLabel} thành công!${statsMsg}`)
              : t("content.noLogoKept", { kind: kindLabel }, `Không tìm thấy logo · giữ ${kindLabel} gốc`),
            response.cleaned ? "success" : "warning",
            4000
          );
        } else {
          if (batchContext) batchContext.settle({success:false,error:response?.error || "Processing failed"});
          showToast(t("content.removeError", { error: response?.error || t("content.processingFailed", null, "Không thành công") }, "Lỗi khi xóa watermark: " + (response?.error || "Không thành công")), "error", 4000);
        }
      } catch (err) {
        if (batchContext) batchContext.settle({success:false,error:err.message});
        console.error("[FlowZero Content Message Error]:", err);
        showToast(t("content.downloadError", { error: err.message }, "Lỗi xử lý tải: " + err.message), "error", 4000);
      }
    }
  });

  // Inject modern CSS styles for FlowZero UI elements & hover quality menu
  function injectStyles() {
    if (document.getElementById("flowzero-styles")) return;

    const style = document.createElement("style");
    style.id = "flowzero-styles";
    style.textContent = `
      .${WRAPPER_CLASS}{position:absolute;top:10px;right:120px;z-index:2147483647;pointer-events:auto;display:inline-flex;flex-direction:column;align-items:flex-end;user-select:none;opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .18s,transform .18s cubic-bezier(.22,1,.36,1),visibility .18s;font:12px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable",system-ui,sans-serif}
      .flowzero-container:hover>.${WRAPPER_CLASS},.${WRAPPER_CLASS}:focus-within{opacity:1;visibility:visible;transform:none}.flowzero-hidden{display:none!important}
      .flowzero-main-btn{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;box-sizing:border-box;background:linear-gradient(155deg,rgba(255,255,255,.16) 0%,rgba(28,31,38,.58) 38%,rgba(18,20,25,.68) 100%);backdrop-filter:blur(24px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(24px) saturate(1.85) brightness(1.05);color:#f3f2ef;border:1px solid rgba(255,255,255,.24);border-radius:13px;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.32),inset 0 1px 1px rgba(255,255,255,.44),inset 0 -1px 1px rgba(255,255,255,.08);pointer-events:auto;transition:background .16s,border-color .16s,transform .16s}
      .flowzero-main-btn:hover{background:linear-gradient(155deg,rgba(255,255,255,.24) 0%,rgba(36,40,48,.66) 38%,rgba(22,24,30,.74) 100%);border-color:rgba(255,255,255,.36)}.flowzero-main-btn:active{transform:scale(.95)}.flowzero-main-btn:focus-visible,.flowzero-menu-item:focus-visible{outline:none;box-shadow:0 0 0 1.5px rgba(243,242,239,.88),inset 0 1px 1px rgba(255,255,255,.45)}.flowzero-logo-icon{width:18px;height:18px;display:block;fill:currentColor}.flowzero-main-btn.is-loading{pointer-events:none;opacity:.7}.flowzero-main-btn.is-loading .flowzero-logo-icon{animation:flowzero-spin 1s linear infinite}@keyframes flowzero-spin{to{transform:rotate(360deg)}}
      .flowzero-dropdown-menu{position:absolute;top:calc(100% + 5px);right:0;z-index:1;min-width:68px;box-sizing:border-box;background:linear-gradient(155deg,rgba(255,255,255,.14) 0%,rgba(28,31,38,.58) 32%,rgba(18,20,25,.68) 100%);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);border-radius:18px;padding:5px;gap:2px;box-shadow:0 16px 40px rgba(0,0,0,.42),inset 0 1px 1px rgba(255,255,255,.42),inset 1px 0 1px rgba(255,255,255,.14);opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .16s,transform .16s cubic-bezier(.22,1,.36,1),visibility .16s;pointer-events:none;display:flex;flex-direction:column}
      .flowzero-dropdown-menu:before{content:'';position:absolute;top:-14px;left:0;right:0;height:18px;pointer-events:auto}.${WRAPPER_CLASS}:hover .flowzero-dropdown-menu,.${WRAPPER_CLASS}:focus-within .flowzero-dropdown-menu{opacity:1;visibility:visible;transform:none;pointer-events:auto}
      .flowzero-card-liquid{position:absolute;top:0;right:0;pointer-events:none;z-index:0;opacity:0;transition:opacity .16s}
      .flowzero-card-glass{position:absolute;inset:0;background:linear-gradient(155deg,rgba(255,255,255,.15) 0%,rgba(28,31,38,.58) 34%,rgba(18,20,25,.68) 100%);backdrop-filter:blur(26px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(26px) saturate(1.85) brightness(1.05);will-change:clip-path}
      .flowzero-card-rim{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 12px 28px rgba(0,0,0,.38))}
      .${WRAPPER_CLASS}.flowzero-liquid-fused .flowzero-card-liquid{opacity:1}
      .${WRAPPER_CLASS}.flowzero-liquid-fused .flowzero-main-btn,.${WRAPPER_CLASS}.flowzero-liquid-fused .flowzero-dropdown-menu{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      .flowzero-menu-item{display:flex;align-items:center;justify-content:center;width:100%;padding:7px 10px;background:transparent;border:0;border-radius:12px;color:#f3f2ef;font:600 12px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable",system-ui,sans-serif;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s}.flowzero-menu-item:hover{background:rgba(243,242,239,.94);color:#141518}
      @media(prefers-reduced-motion:reduce){.${WRAPPER_CLASS},.flowzero-dropdown-menu,.flowzero-main-btn,.flowzero-menu-item{transition:none}.flowzero-main-btn.is-loading .flowzero-logo-icon{animation:none}}
    `;
    document.head.appendChild(style);
  }

  // Feed the mascot instead of creating the legacy page-level toast.
  function showToast(message, type="info", duration=3200, percent=null) {
    globalThis.FlowZeroBotStatus?.report({text:message,type,duration,percent,
      busy:type==="info"&&(duration===0||/^(Đang |Đóng gói|Preparing|Removing|Packaging|Processing|Saving)/i.test(String(message))||/đang lưu|saving to/i.test(String(message)))});
  }

  // Split Google CDN size suffix (=s..., =w..., =...)
  function _splitCdnSizeSuffix(url) {
    const s = String(url || "");
    const qi = s.indexOf("?");
    const path = qi < 0 ? s : s.slice(0, qi);
    const query = qi < 0 ? "" : s.slice(qi);
    if (!/googleusercontent\.com|storage\.googleapis\.com|lh\d+\.google/i.test(s) || !/=[^/?]*$/.test(path)) {
      return { path, query, stripped: false };
    }
    return { path: path.replace(/=[^/]*$/, ""), query, stripped: true };
  }

  // Convert Google Flow Image CDN URL to target resolution (1K: 1024px, 2K: 2048px, 4K: 4096px)
  function applyResolutionToUrl(url, resolution) {
    if (!url || resolution === "original") return url;
    const resLower = String(resolution || "").toLowerCase();
    const targetWidth = resLower === "2k" ? 2048 : resLower === "4k" ? 4096 : 1024;

    try {
      if (/googleusercontent\.com|storage\.googleapis\.com|lh\d+\.google/i.test(url)) {
        const { path, query, stripped } = _splitCdnSizeSuffix(url);
        return `${path}=w${targetWidth}${query}`;
      }
      const urlObj = new URL(url, window.location.origin);
      if (urlObj.searchParams.has("w") || urlObj.searchParams.has("width") || urlObj.searchParams.has("sz") || urlObj.searchParams.has("s")) {
        if (urlObj.searchParams.has("w")) urlObj.searchParams.set("w", targetWidth.toString());
        if (urlObj.searchParams.has("width")) urlObj.searchParams.set("width", targetWidth.toString());
        if (urlObj.searchParams.has("sz")) urlObj.searchParams.set("sz", targetWidth.toString());
        if (urlObj.searchParams.has("s")) urlObj.searchParams.set("s", targetWidth.toString());
        return urlObj.toString();
      }
      return url;
    } catch (e) {
      console.warn("[FlowZero] URL resolution transform error:", e);
      return url;
    }
  }

  // Extract best image URL from image container
  function getImageUrl(container) {
    if (!container) return null;

    const nearbyDownload = container.querySelector("a[download]") ||
                           container.closest(".modal, [role='dialog'], .tile, [data-tile-id]")?.querySelector("a[download]");
    if (nearbyDownload && nearbyDownload.href) {
      return nearbyDownload.href;
    }

    const scope = container.closest(".modal, [role='dialog'], .tile, [data-tile-id], [data-test-id='media-tile']") || container;
    const video = scope.querySelector("video");
    const videoSource=video?.currentSrc||video?.src||video?.querySelector("source[src]")?.src;
    if(videoSource)return videoSource;

    if (container.tagName === "IMG" && container.src && !container.classList.contains("flowzero-logo-icon")) {
      return container.currentSrc || container.src;
    }
    const img = Array.from(scope.querySelectorAll("img")).find(i => !i.classList.contains("flowzero-logo-icon"));
    if (img) return img.currentSrc || img.src;
    if(video?.poster)return video.poster;

    const bgImage = window.getComputedStyle(container).backgroundImage;
    if (bgImage && bgImage !== "none") {
      const match = bgImage.match(/url\(["']?(.*?)["']?\)/);
      if (match && match[1]) return match[1];
    }

    return null;
  }

  // Convert URL to DataURL and upgrade resolution (1K: 1024px, 2K: 2048px, 4K: 4096px)
  async function urlToDataUrl(url, resolution = "1k") {
    if (!url) return null;
    if (url.startsWith("data:")) return url;

    const resKey = (resolution || "1k").toLowerCase();

    try {
      let targetUrl = applyResolutionToUrl(url, resKey);

      let resp;
      try {
        resp = await fetch(targetUrl, { cache: "no-store" });
      } catch (_) {
        resp = await fetch(targetUrl, { credentials: "include", cache: "no-store" });
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const redirectedUrl = resp.url || "";
      if (redirectedUrl && /googleusercontent\.com|storage\.googleapis\.com|lh\d+\.google/i.test(redirectedUrl)) {
        const highResCdnUrl = applyResolutionToUrl(redirectedUrl, resKey);
        if (highResCdnUrl && highResCdnUrl !== redirectedUrl) {
          try {
            let highResResp;
            try {
              highResResp = await fetch(highResCdnUrl, { cache: "no-store" });
            } catch (_) {
              highResResp = await fetch(highResCdnUrl, { credentials: "include", cache: "no-store" });
            }
            if (highResResp && highResResp.ok) {
              resp = highResResp;
            }
          } catch (err) {
            console.warn("[FlowZero] Could not fetch upgraded CDN stream, using base response:", err.message);
          }
        }
      }

      const blob = await resp.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("FileReader failed to convert blob"));
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.warn("[FlowZero] Direct fetch fallback:", err.message);
      return url;
    }
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isVisibleMenuElement(el) {
    if (!(el instanceof Element)) return false;
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  }

  function getNormalizedMenuText(el) {
    return (el?.textContent || "").replace(/\s+/g, " ").trim();
  }

  const FLOW_MENU_ACTION_SELECTOR = [
    '[role="menuitem"]',
    'button',
    '[tabindex]',
    '[aria-haspopup="menu"]',
    '.mat-mdc-menu-item',
    '.mat-menu-item',
    '[class*="menu-item"]',
    '[class*="menuitem"]'
  ].join(', ');

  function getMenuActionElement(labelEl, root) {
    if (!(labelEl instanceof Element)) return null;

    const labelText = getNormalizedMenuText(labelEl);
    let current = labelEl;
    let sameTextAncestor = labelEl;

    while (current && current !== root) {
      if (current.matches?.(FLOW_MENU_ACTION_SELECTOR)) return current;
      if (getNormalizedMenuText(current) === labelText) sameTextAncestor = current;
      current = current.parentElement;
    }

    // Flow sometimes puts the Angular click/hover handler on a wrapper that has
    // no role/tabindex. Prefer the outermost wrapper whose text is still exactly
    // the requested label so events reach that handler instead of only the span.
    return sameTextAncestor;
  }

  function activateFlowMenuItem(el) {
    if (!(el instanceof Element)) return false;

    const rect = el.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2;
    const clientY = rect.top + rect.height / 2;
    const pointerOpts = {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      pointerId: 1,
      pointerType: "mouse"
    };

    // Angular Material has used both hover-open and click-open menu triggers.
    // Send the normal pointer hover sequence, focus the action host, then click.
    for (const type of ["pointerover", "pointerenter", "pointermove"]) {
      el.dispatchEvent(new PointerEvent(type, pointerOpts));
    }
    for (const type of ["mouseover", "mouseenter", "mousemove"]) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }));
    }
    try { el.focus?.({ preventScroll: true }); } catch (_) { el.focus?.(); }
    el.click();
    return true;
  }

  // Flow's current Angular menu renders the visible label as
  // <span class="label">...</span>. The clickable ancestor no longer reliably
  // exposes role="menuitem", button, or tabindex, so include label nodes and
  // other menu-like ancestors instead of depending on one DOM shape.
  function findMenuTextElement(root, predicate) {
    if (!(root instanceof Element)) return null;

    const candidates = root.querySelectorAll([
      FLOW_MENU_ACTION_SELECTOR,
      '.label',
      'span',
      'div'
    ].join(', '));

    let bestMatch = null;
    let bestTextLength = Infinity;

    for (const item of candidates) {
      if (!isVisibleMenuElement(item)) continue;
      const text = getNormalizedMenuText(item);
      if (!text || !predicate(text, item)) continue;

      // Nested Angular wrappers often contain the concatenated text of every
      // child item. Prefer the smallest matching text node/element so "2K"
      // resolves to the 2K action instead of the whole submenu container.
      if (text.length < bestTextLength) {
        bestMatch = item;
        bestTextLength = text.length;
      }
    }

    return bestMatch;
  }

  function findMenuAction(root, predicate) {
    const labelEl = findMenuTextElement(root, predicate);
    if (!labelEl) return null;
    return {
      labelEl,
      actionEl: getMenuActionElement(labelEl, root) || labelEl
    };
  }

  function getVisibleFlowMenus() {
    return Array.from(document.querySelectorAll([
      '[role="menu"]',
      '[data-radix-menu-content]',
      '.submenu',
      '[id^="mat-menu-panel-"]',
      '.mat-mdc-menu-panel'
    ].join(', '))).filter(isVisibleMenuElement);
  }

  function findResolutionMenu(resUpper, excludedMenu = null) {
    let samePanelFallback = null;
    for (const menu of getVisibleFlowMenus()) {
      const match = findMenuAction(menu, (text) => text.toUpperCase().startsWith(resUpper));
      if (!match) continue;
      if (menu !== excludedMenu) return menu;
      samePanelFallback = menu;
    }
    return samePanelFallback;
  }

  function findNativeMenuTrigger(container) {
    if (!(container instanceof Element)) return null;
    const candidates = container.querySelectorAll([
      'button[aria-label*="more options" i]',
      '[role="button"][aria-label*="more options" i]',
      'button[title*="more options" i]',
      'button[aria-haspopup="menu"]'
    ].join(', '));

    for (const candidate of candidates) {
      if (candidate.closest(`.${WRAPPER_CLASS}`)) continue;
      if (isVisibleMenuElement(candidate)) return candidate;
    }
    return null;
  }

  function findDownloadContextMenu() {
    for (const menu of getVisibleFlowMenus()) {
      if (findMenuAction(menu, (text) => {
        const normalized = text.toLowerCase();
        return normalized === "download" || normalized === "tải xuống" || normalized === "tải về";
      })) return menu;
    }
    return null;
  }

  async function triggerFlowNativeDownload(container, resolution = "2k", batchContext = null) {
    const resUpper = resolution.toUpperCase();
    console.log("[FlowZero] Requested native resolution:", resUpper);

    const imgEl = container.querySelector("img") || container.querySelector("video") || container;
    if (!imgEl) return false;

    imgEl.scrollIntoView({ behavior: "instant", block: "center" });
    await sleep(100);

    // Prefer Flow's own More-options trigger. It is more stable than fabricating
    // a right-click and makes Angular create the same menu path as a real user.
    const nativeMenuTrigger = findNativeMenuTrigger(container);
    if (nativeMenuTrigger) {
      nativeMenuTrigger.click();
    } else {
      const rect = imgEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      imgEl.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: cx,
        clientY: cy,
        button: 2
      }));
    }

    let contextMenu = null;
    for (let i = 0; i < 15; i++) {
      await sleep(120);
      contextMenu = findDownloadContextMenu();
      if (contextMenu) break;
    }

    if (!contextMenu) {
      console.warn("[FlowZero] Context menu did not appear.");
      return false;
    }
    await sleep(100);

    const downloadItem = findMenuAction(contextMenu, (text) => {
      const normalized = text.toLowerCase();
      return normalized === "download" || normalized === "tải xuống" || normalized === "tải về";
    });

    if (!downloadItem) {
      console.warn("[FlowZero] Download menu item not found in context menu.");
      return false;
    }

    // Activate the real menu-action host rather than only the visible <span>
    // label. On current Flow this opens 1K / 2K / 4K reliably.
    const beforeDownload = nativeInterceptSequence;
    if(batchContext)batchContext.nativeDispatchStarted=true;
    activateFlowMenuItem(downloadItem.actionEl);

    let subMenu = null;
    for (let i = 0; i < 15; i++) {
      await sleep(120);
      // Uploaded assets may emit the original immediately, in every locale.
      // An observed intercept proves dispatch; closing the menu does not.
      if (nativeInterceptSequence > beforeDownload) {
        if (batchContext) batchContext.nativeQuality = "original";
        console.log("[FlowZero] Native direct download intercepted (no resolution submenu).");
        return true;
      }
      subMenu = findResolutionMenu(resUpper, contextMenu);
      if (subMenu) break;
    }

    if (!subMenu) {
      downloadItem.actionEl.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));
      await sleep(150);
      subMenu = findResolutionMenu(resUpper, contextMenu);
    }

    if (!subMenu) {
      console.warn("[FlowZero] Resolution submenu not found.");
      return false;
    }

    console.log("[FlowZero] Resolution submenu found");
    await sleep(150);

    const targetSubItem = findMenuAction(subMenu, (text) => text.toUpperCase().startsWith(resUpper));

    if (!targetSubItem) {
      console.warn(`[FlowZero] Submenu item for ${resUpper} not found. Available text:`, getNormalizedMenuText(subMenu));
      return false;
    }

    const disabledHost = targetSubItem.actionEl.closest('[aria-disabled="true"], [disabled], .mat-mdc-menu-item[aria-disabled="true"], .mat-menu-item[aria-disabled="true"]');
    if (disabledHost) {
      console.warn(`[FlowZero] Option ${resUpper} is disabled in Flow.`);
      showToast(t("content.optionUnavailable", { res: resUpper }, `Tùy chọn ${resUpper} không khả dụng cho tài khoản hiện tại`), "warning", 3500);
      return false;
    }

    const clickedText = getNormalizedMenuText(targetSubItem.labelEl).toUpperCase();
    console.log("[FlowZero] Clicking native resolution:", clickedText);
    activateFlowMenuItem(targetSubItem.actionEl);
    return true;
  }

  function quickDownloadConfig(container){
    const media=globalThis.FlowZeroBatchMedia,kind=media.cardKind(container),origin=media.originFromCard(container).origin;
    return {kind,options:media.quickDownloadOptions({kind,origin})};
  }
  function buildCardLiquidPath(w, th, bh, gap = 5) {
    const tw = 36, tr = 13, br = 18, tx = Math.max(0, w - tw), by = th + gap;
    const xJoin = Math.max(br, tx - 14);
    const f = v => v.toFixed(1);
    return `M${f(tx + tr)},0 L${f(w - tr)},0 Q${f(w)},0 ${f(w)},${f(tr)} L${f(w)},${f(th - tr)} `
      + `C${f(w - 4.5)},${f(th + gap * 0.25)} ${f(w - 4.5)},${f(th + gap * 0.75)} ${f(w)},${f(by + br)} `
      + `L${f(w)},${f(by + bh - br)} Q${f(w)},${f(by + bh)} ${f(w - br)},${f(by + bh)} `
      + `L${f(br)},${f(by + bh)} Q0,${f(by + bh)} 0,${f(by + bh - br)} `
      + `L0,${f(by + br)} Q0,${f(by)} ${f(br)},${f(by)} L${f(xJoin)},${f(by)} `
      + `C${f(tx)},${f(by)} ${f(tx)},${f(by - gap * 0.3)} ${f(tx)},${f(th - tr)} `
      + `L${f(tx)},${f(tr)} Q${f(tx)},0 ${f(tx + tr)},0 Z`;
  }
  function syncCardLiquid(wrapper, active) {
    const liquid = wrapper.querySelector(".flowzero-card-liquid");
    const main = wrapper.querySelector(".flowzero-main-btn");
    const menu = wrapper.querySelector(".flowzero-dropdown-menu");
    if (!liquid || !main || !menu) return;
    if (!active) {
      wrapper.classList.remove("flowzero-liquid-fused");
      return;
    }
    const w = Math.max(36, menu.offsetWidth || 68), th = Math.max(36, main.offsetHeight || 36), bh = Math.max(40, menu.offsetHeight || 68), gap = 5;
    liquid.style.width = w + "px";
    liquid.style.height = (th + gap + bh) + "px";
    const d = buildCardLiquidPath(w, th, bh, gap);
    const glass = liquid.querySelector(".flowzero-card-glass");
    const rimPath = liquid.querySelector(".flowzero-card-rim path");
    if (glass) glass.style.clipPath = `path("${d}")`;
    if (rimPath) rimPath.setAttribute("d", d);
    wrapper.classList.add("flowzero-liquid-fused");
  }
  function syncQuickDownload(container,wrapper){
    const config=quickDownloadConfig(container),locale=I18n?.getLocale?.()||"vi",key=config.kind+":"+config.options.join(",")+":"+locale;
    wrapper.classList.toggle("flowzero-hidden",!isExtensionEnabled);
    if(wrapper.dataset.quickConfig===key)return;
    wrapper.dataset.quickConfig=key;wrapper.dataset.mediaKind=config.kind;
    wrapper.replaceChildren();
    wrapper.classList.remove("flowzero-liquid-fused");
    const main=document.createElement("button");main.type="button";main.className="flowzero-main-btn";
    const first=config.options[0],label=first==="original"?t("common.original",null,"Gốc"):first==="720p"?"720p":first.toUpperCase(),name=t(config.kind==="video"?"common.video":"common.image",null,config.kind==="video"?"video":"ảnh");
    main.title=t("content.downloadTitle",{name,label},`Tải ${name} ${label}`);main.setAttribute("aria-label",main.title);
    main.innerHTML='<svg class="flowzero-logo-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    main.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();void executeDownload(main,container,first);});
    if(config.options.length>1||config.kind==="video"){
      const liquid=document.createElement("div");liquid.className="flowzero-card-liquid";liquid.setAttribute("aria-hidden","true");
      liquid.innerHTML='<div class="flowzero-card-glass"></div><svg class="flowzero-card-rim" aria-hidden="true"><path fill="none" stroke="rgba(255,255,255,.30)" stroke-width="1.25" stroke-linejoin="round"/></svg>';
      wrapper.append(liquid);
      const menu=document.createElement("div");menu.className="flowzero-dropdown-menu";menu.setAttribute("role","group");menu.setAttribute("aria-label",t("content.qualityAria",{name},`Chất lượng tải ${name}`));
      for(const quality of config.options){
        const qualityLabel=quality==="720p"?"720p":quality.toUpperCase();
        const item=document.createElement("button");item.type="button";item.className="flowzero-menu-item";item.dataset.quality=quality;item.textContent=qualityLabel;item.setAttribute("aria-label",t("content.downloadTitle",{name,label:qualityLabel},`Tải ${name} ${qualityLabel}`));
        item.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();void executeDownload(main,container,quality);});menu.append(item);
      }
      wrapper.append(menu);
      if(!wrapper.dataset.liquidBound){
        wrapper.dataset.liquidBound="1";
        wrapper.addEventListener("pointerenter",()=>syncCardLiquid(wrapper,true));
        wrapper.addEventListener("focusin",()=>syncCardLiquid(wrapper,true));
        wrapper.addEventListener("pointerleave",()=>requestAnimationFrame(()=>{if(!wrapper.matches(":hover")&&!wrapper.matches(":focus-within"))syncCardLiquid(wrapper,false);}));
        wrapper.addEventListener("focusout",()=>requestAnimationFrame(()=>{if(!wrapper.matches(":hover")&&!wrapper.matches(":focus-within"))syncCardLiquid(wrapper,false);}));
      }
    }
    wrapper.append(main);
  }
  async function executeDownload(btn,container,quality){
    if(btn.classList.contains("is-loading"))return;
    if(window.__flowZeroBatchPending){showToast(t("content.batchBusy",null,"Bot đang xử lý lượt tải. Chờ file hiện tại hoàn tất."),"warning");return;}
    // Revalidate a virtualized card at click time; stale UI cannot request the
    // image pipeline on video, or an image resolution on an uploaded original.
    if(!isExtensionEnabled||!container.isConnected||!quickDownloadConfig(container).options.includes(quality))return;
    if(!getImageUrl(container)){showToast(t("content.mediaMissing",null,"Không tìm thấy media trên thẻ này."),"error");return;}
    window.dispatchEvent(new CustomEvent("flowzero:feature-used",{detail:"quickDownload"}));
    btn.classList.add("is-loading");btn.setAttribute("aria-busy","true");
    try{
      window._flowZeroPendingVideo=quickDownloadConfig(container).kind==="video";
      const triggered=await triggerFlowNativeDownload(container,quality);
      if(!triggered){window._flowZeroPendingVideo=false;showToast(t("content.triggerFailed",null,"Không mở được lượt tải từ Flow. Hãy thử lại."),"error");}
    }catch(error){window._flowZeroPendingVideo=false;showToast(error.message||t("content.genericDownloadError",null,"Không tải được media"),"error");}
    finally{setTimeout(()=>{btn.classList.remove("is-loading");btn.removeAttribute("aria-busy");},1500);}
  }
  function updateButtonsVisibility(){
    document.querySelectorAll(`.${WRAPPER_CLASS}`).forEach(wrapper=>{
      const container=getCanonicalMediaContainer(wrapper.parentElement);if(container)syncQuickDownload(container,wrapper);
    });
  }
  I18n?.onChange?.(() => updateButtonsVisibility());

  // Locate native top-right action cluster inside media card container
  function findNativeActionCluster(container) {
    if (!container) return null;

    const candidates = Array.from(
      container.querySelectorAll("button:not(.flowzero-main-btn):not(.flowzero-menu-item)")
    );
    if (candidates.length < 2) return null;

    const cardRect = container.getBoundingClientRect();
    if (cardRect.width === 0 || cardRect.height === 0) return null;

    // Filter buttons strictly located in the top-right zone of the card
    const maxTopOffset = Math.max(50, cardRect.height * 0.25);
    const maxRightOffset = Math.max(160, cardRect.width * 0.55);

    const topRightButtons = candidates.filter((btn) => {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const isTop = (r.top - cardRect.top) >= -5 && (r.top - cardRect.top) <= maxTopOffset;
      const isRight = (cardRect.right - r.right) >= -5 && (cardRect.right - r.right) <= maxRightOffset;
      return isTop && isRight;
    });

    if (topRightButtons.length < 2) return null;

    // Group buttons by their direct parent container
    const parentGroups = new Map();
    for (const btn of topRightButtons) {
      const parent = btn.parentElement;
      if (!parent || parent === container) continue;
      if (!parentGroups.has(parent)) {
        parentGroups.set(parent, []);
      }
      parentGroups.get(parent).push(btn);
    }

    let validCluster = null;
    let minDistanceToTopRight = Infinity;

    for (const [parent, buttons] of parentGroups.entries()) {
      // Must contain at least 2 visible native action buttons
      if (buttons.length < 2) continue;

      const parentRect = parent.getBoundingClientRect();
      if (parentRect.width === 0 || parentRect.height === 0) continue;

      // Validate cluster compactness: reject broad overlays or tall full-card containers
      const maxClusterWidth = Math.min(220, Math.max(cardRect.width * 0.7, Math.min(cardRect.width, 160)));
      const maxClusterHeight = Math.min(60, Math.max(cardRect.height * 0.35, Math.min(cardRect.height, 48)));

      if (parentRect.width > maxClusterWidth || parentRect.height > maxClusterHeight) {
        continue;
      }

      // Check vertical alignment among button children (horizontal layout check)
      const firstBtnTop = buttons[0].getBoundingClientRect().top;
      const isAligned = buttons.every((b) => Math.abs(b.getBoundingClientRect().top - firstBtnTop) < 16);
      if (!isAligned) continue;

      // Ensure the cluster is anchored near the top-right
      const topOffset = parentRect.top - cardRect.top;
      const rightOffset = cardRect.right - parentRect.right;
      if (topOffset > maxTopOffset || rightOffset > maxRightOffset) {
        continue;
      }

      const distance = Math.hypot(Math.max(0, topOffset), Math.max(0, rightOffset));
      if (distance < minDistanceToTopRight) {
        minDistanceToTopRight = distance;
        validCluster = parent;
      }
    }

    return validCluster;
  }

  // Derive transform-independent layout top position relative to container
  function getLayoutTopWithin(container, element) {
    if (!container || !element) return null;

    let top = 0;
    let current = element;

    while (current && current !== container) {
      top += current.offsetTop || 0;
      current = current.offsetParent;
    }

    return current === container ? top : null;
  }

  // Calculate and apply position of FlowZero wrapper relative to native top-right cluster
  function positionFlowZeroWrapper(container, wrapper) {
    if (!container || !wrapper) return;

    const GAP = 6;
    const BUTTON_SIZE = 36;
    const FALLBACK_TOP = 10;
    const FALLBACK_RIGHT = 120; // Safe offset to the left of expected 3-icon native cluster (~110px)

    const cluster = findNativeActionCluster(container);
    if (cluster) {
      const cardRect = container.getBoundingClientRect();
      const clusterRect = cluster.getBoundingClientRect();

      if (cardRect.width > 0 && clusterRect.width > 0) {
        let referenceButton = null;
        if (cluster.tagName === "BUTTON" && !cluster.classList.contains("flowzero-main-btn") && !cluster.classList.contains("flowzero-menu-item")) {
          const r = cluster.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) referenceButton = cluster;
        } else {
          const nativeButtons = Array.from(
            cluster.querySelectorAll("button:not(.flowzero-main-btn):not(.flowzero-menu-item)")
          ).filter((btn) => {
            const r = btn.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          if (nativeButtons.length > 0) {
            referenceButton = nativeButtons[0];
          }
        }

        const hasRoomLeft = (clusterRect.left - cardRect.left) >= (BUTTON_SIZE + GAP + 4);
        const maxRight = Math.max(6, Math.floor(cardRect.width - BUTTON_SIZE - 6));

        let computedRight;
        let computedTop;

        if (hasRoomLeft) {
          computedRight = Math.min(maxRight, Math.max(8, Math.round(cardRect.right - clusterRect.left + GAP)));
          const layoutTop = referenceButton ? getLayoutTopWithin(container, referenceButton) : null;

          if (layoutTop !== null) {
            const buttonHeight = referenceButton.offsetHeight || BUTTON_SIZE;
            const verticalCenterOffset = (buttonHeight - BUTTON_SIZE) / 2;
            computedTop = Math.max(4, Math.round(layoutTop + verticalCenterOffset));
          } else {
            // Fallback to bounding rect if offsetParent chain cannot resolve to container
            const verticalRect = referenceButton
              ? referenceButton.getBoundingClientRect()
              : clusterRect;
            const verticalCenterOffset = (verticalRect.height - BUTTON_SIZE) / 2;
            computedTop = Math.max(4, Math.round(verticalRect.top - cardRect.top + verticalCenterOffset));
          }
        } else {
          // Narrow tile (e.g. 1:4 / 1:8): native cluster spans top width, so place cleanly below it
          const clusterTop = getLayoutTopWithin(container, cluster);
          const clusterHeight = cluster.offsetHeight || clusterRect.height || BUTTON_SIZE;
          computedTop = Math.max(4, Math.round((clusterTop !== null ? clusterTop : (clusterRect.top - cardRect.top)) + clusterHeight + GAP));
          computedRight = Math.max(6, Math.min(maxRight, Math.round(cardRect.right - clusterRect.right)));
        }

        wrapper.style.top = `${computedTop}px`;
        wrapper.style.right = `${computedRight}px`;
        wrapper.style.bottom = "auto";
        wrapper.style.left = "auto";
        return;
      }
    }

    // Safe isolated fallback position near top-right, clamped inside narrow cards
    const fallbackRect = container.getBoundingClientRect();
    const maxFallbackRight = fallbackRect.width > 0
      ? Math.max(6, Math.floor(fallbackRect.width - BUTTON_SIZE - 6))
      : FALLBACK_RIGHT;
    wrapper.style.top = `${FALLBACK_TOP}px`;
    wrapper.style.right = `${Math.min(FALLBACK_RIGHT, maxFallbackRight)}px`;
    wrapper.style.bottom = "auto";
    wrapper.style.left = "auto";
  }

  // Resolve any nested media tile element to its outermost canonical card container
  function getCanonicalMediaContainer(el) {
    if (!el) return null;
    if (el.tagName === "IMG" || el.tagName === "VIDEO") el = el.parentElement || el;

    let current = el.matches?.(MEDIA_OWNER_SELECTOR)
      ? el
      : el.closest?.(MEDIA_OWNER_SELECTOR);

    if (!current) return null;

    let ancestor = current.parentElement?.closest?.(MEDIA_OWNER_SELECTOR) || null;
    while (ancestor) {
      current = ancestor;
      ancestor = current.parentElement?.closest?.(MEDIA_OWNER_SELECTOR) || null;
    }

    return current;
  }

  function injectButtonInto(container) {
    container = getCanonicalMediaContainer(container);
    if (!container) return;

    if (window.getComputedStyle(container).position === "static") container.style.position = "relative";
    container.classList.add("flowzero-container");

    const wrappers = Array.from(container.querySelectorAll(`.${WRAPPER_CLASS}`));
    if (!container.dataset.flowzeroHoverBound) {
      container.dataset.flowzeroHoverBound = "true";
      container.addEventListener("mouseenter", () => {
        const currentWrapper = container.querySelector(`.${WRAPPER_CLASS}`);
        if (currentWrapper) {
          positionFlowZeroWrapper(container, currentWrapper);
        }
      });
    }

    if (wrappers.length > 0) {
      const directWrapper = wrappers.find((w) => w.parentElement === container);
      const primaryWrapper = directWrapper || wrappers[0];

      // Remove any extra duplicate wrappers
      for (const w of wrappers) {
        if (w !== primaryWrapper) {
          w.remove();
        }
      }

      // Ensure the retained wrapper is a direct child of the canonical card root
      if (primaryWrapper.parentElement !== container) {
        container.appendChild(primaryWrapper);
      }

      syncQuickDownload(container,primaryWrapper);positionFlowZeroWrapper(container, primaryWrapper);
      return;
    }

    container.setAttribute(PROCESSED_ATTR, "true");

    const wrapper = document.createElement("div");
    wrapper.className = WRAPPER_CLASS;
    syncQuickDownload(container,wrapper);

    // Shield the native tile handlers from pointer activity on the wrapper:
    // the flow.google.com UI opens media previews on pointerdown/mousedown,
    // which fire BEFORE our click handler — without this, pressing the
    // FlowZero button opens the media preview (feels like clicking the tile).
    // stopPropagation only (NOT preventDefault) so button clicks still work.
    for (const type of ["pointerdown", "pointerup", "pointerenter", "pointerleave", "mousedown", "mouseup", "touchstart", "touchend", "contextmenu"]) {
      wrapper.addEventListener(type, (e) => e.stopPropagation());
    }

    container.appendChild(wrapper);
    positionFlowZeroWrapper(container, wrapper);

    updateButtonsVisibility();
  }

  function scanAndInject() {
    if (!isExtensionEnabled) return;
    const seen = new Set();
    document.querySelectorAll(MEDIA_OWNER_SELECTOR).forEach(el => {
      const container = getCanonicalMediaContainer(el);
      if (!container || seen.has(container)) return;
      seen.add(container);

      if (Math.max(container.offsetWidth, container.offsetHeight) >= 80 && Math.min(container.offsetWidth, container.offsetHeight) >= 24) {
        injectButtonInto(container);
      }
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.target === "content" && message.action === "videoProgress" && message.progress) {
      showToast(
        message.progress.phase === "finalizing"
          ? t("content.finalizingVideo", null, "Đóng gói...")
          : t("content.processingPercent", { percent: message.progress.percent }, `Đang xử lý (${message.progress.percent}%)`),
        "info",
        0,
        message.progress.percent
      );
    }
  });

  // Batch adapter: the normal single-file action remains untouched. A batch
  // request only asks Flow's native menu to start a selected item; completion
  // is separately confirmed via the extension-created Chrome download ID.
  window.__flowZeroBatchBridge = {
    canonical: getCanonicalMediaContainer,
    source: getImageUrl,
    enabled: () => isExtensionEnabled,
    trigger: async (container, kind, quality, batchId, attemptId, folderSessionId = null) => {
      if (!isExtensionEnabled || window.__flowZeroBatchPending) throw new Error("Batch not ready");
      const canonical = getCanonicalMediaContainer(container);
      if (!canonical || !canonical.isConnected || !getImageUrl(canonical)) throw new Error("Selected card unavailable");
      if ((kind === "video" && quality !== "720p") ||
          (kind === "image" && !["1k","2k","original"].includes(quality))) throw new Error("Invalid quality");
      let settle;
      const result = new Promise(resolve => { settle = resolve; });
      let settled = false;
      const ctx = {batchId,attemptId,kind,folderSessionId,intercepts:0,nativeDispatchStarted:false,
        settle: (value) => { if (!settled) {settled=true;settle(value);} }};
      window.__flowZeroBatchPending = ctx;
      if (kind === "video") window._flowZeroPendingVideo = true;
      let triggered = false;
      try {
        // A user can collapse the bot while Flow's menu is open. Reopen only
        // before any Download action has been activated; never redispatch a file.
        for(let i=0;i<2;i++){
          triggered=await triggerFlowNativeDownload(canonical,quality,ctx);
          if(triggered||ctx.nativeDispatchStarted||ctx.intercepts||!canonical.isConnected||!isExtensionEnabled)break;
        }
      }
      catch (error) { ctx.settle({success:false,error:error.message}); }
      // A real intercept can race the menu adapter's timeout. Preserve its
      // processing result instead of overwriting it with a guessed menu error.
      if (!triggered && ctx.intercepts > 0) ctx.nativeQuality ||= "original";
      triggered = triggered || ctx.intercepts > 0;
      if (!triggered) {
        ctx.settle({success:false,error:"Native menu did not confirm selection"});
        window._flowZeroPendingVideo = false;
      }
      return {triggered,retryable:!ctx.nativeDispatchStarted&&!ctx.intercepts,
        result:result.then(value=>({...value,nativeQuality:ctx.nativeQuality||quality}))};
    },
    finish: (batchId,attemptId) => {
      const current = window.__flowZeroBatchPending;
      if (current?.batchId === batchId && current?.attemptId === attemptId)
        window.__flowZeroBatchPending = null;
      window._flowZeroPendingVideo = false;
    }
  };

  function init() {
    injectStyles();
    updateButtonsVisibility();
    if (isExtensionEnabled) scanAndInject();

    let scanScheduled = false;
    const observer = new MutationObserver((mutations) => {
      if (!isExtensionEnabled || scanScheduled) return;

      let hasRelevantNodes = false;
      for (const mutation of mutations) {
        if (mutation.addedNodes && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === 1) {
              hasRelevantNodes = true;
              break;
            }
          }
        }
        if (hasRelevantNodes) break;
      }

      if (hasRelevantNodes) {
        scanScheduled = true;
        requestAnimationFrame(() => {
          scanScheduled = false;
          scanAndInject();
        });
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
