/*
 * FlowZero Offscreen Script — Manifest V3 Media Processor (Image & Video)
 *
 * Capabilities:
 *   - Image: Strict Deterministic Anchors + NCC Alpha Unblending (LocalGeminiWatermarkRemover V7)
 *   - Video: Hardware-accelerated WebCodecs Demux/Decode/Unblend/Encode/Mux (VideoWatermarkRemover)
 */

import { isAllowedFlowMediaUrl } from "../lib/flowzero-utils.js";
import { putOutput } from "../lib/batch-output-store.js";

async function stageBatchOutput(context, blob, kind, stats) {
  const processed = kind === "image" ? stats?.touched : stats?.frames;
  if (!Number.isFinite(processed) || processed <= 0 || !blob?.size || !blob.type.startsWith(kind + "/"))
    throw new Error("Unverified batch output");
  await putOutput({ ...context, blob, kind, cleaned: true, stats });
  return { success: true, cleaned: true, outputId: context.id, stats };
}

// Helper to convert Blob to DataURL
function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Helper to convert DataURL to Blob
function dataURLToBlob(dataUrl) {
  const parts = dataUrl.split(";base64,");
  const contentType = parts[0].split(":")[1] || "application/octet-stream";
  const raw = atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);
  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }
  return new Blob([uInt8Array], { type: contentType });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "offscreen") {
    return false;
  }

  // ── 1. Image Watermark Processing ──────────────────────────────────────────
  if (message.action === "processWatermark") {
    (async () => {
      try {
        const { dataUrl, mime = "image/png" } = message;
        if (!dataUrl) {
          sendResponse({ success: false, error: "No dataUrl provided" });
          return;
        }

        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload  = resolve;
          img.onerror = () => reject(new Error("Failed to load image into Offscreen DOM"));
          img.src     = dataUrl;
        });

        const canvas = document.createElement("canvas");
        canvas.width  = img.naturalWidth  || img.width;
        canvas.height = img.naturalHeight || img.height;

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const remover = window.LocalGeminiWatermarkRemover || self.LocalGeminiWatermarkRemover;
        if (!remover) {
          throw new Error("LocalGeminiWatermarkRemover is not defined in Offscreen context");
        }

        const result = await remover.process(imageData);
        console.log("[FlowZero Offscreen] Image Watermark process result:", result);

        if (result?.applied) {
          ctx.putImageData(imageData, 0, 0);
          if (message.batchOutput) {
            const blob = await new Promise((resolve, reject) => canvas.toBlob(
              value => value ? resolve(value) : reject(new Error("Image encoding failed")), "image/png"));
            sendResponse(await stageBatchOutput(message.batchOutput, blob, "image", { touched: result.touched, ncc: result.ncc }));
            return;
          }
          sendResponse({
            success:      true,
            cleaned:      true,
            cleanDataUrl: canvas.toDataURL(mime),
            variantId:    result.variantId || "v8-detector-v7-restore",
            stats: {
              // Image-typed diagnostics only. Video-only fields (frames /
              // totalMs) must NOT appear here — the content formatter guards
              // on them (V8 plan Phase 5 UI contract cleanup).
              ncc:       result.ncc,
              mode:      result.mode,
              threshold: result.threshold,
              pos:       result.pos,
              gain:      result.gain,
              touched:   result.touched,
            },
          });
        } else {
          if (message.batchOutput) {
            sendResponse({ success: false, cleaned: false, error: "Không xác minh được watermark; chưa lưu file", reason: result?.reason });
            return;
          }
          sendResponse({
            success:      true,
            cleaned:      false,
            reason:       result?.reason || "watermark_not_found",
            cleanDataUrl: dataUrl,
            stats:        result?.ncc !== undefined
              ? { ncc: result.ncc, mode: result.mode, threshold: result.threshold }
              : undefined,
          });
        }
      } catch (err) {
        console.error("[FlowZero Offscreen Image Error]:", err);
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }

  // ── 2. Video Watermark Processing (WebCodecs) ──────────────────────────────
  if (message.action === "processVideoWatermark") {
    (async () => {
      try {
        const { dataUrl, fallbackDataUrl, sourceUrl, taskId, originTabId } = message;
        const targetDataUrl = fallbackDataUrl || dataUrl;

        if (!targetDataUrl && !sourceUrl) {
          sendResponse({ success: false, error: "No video input provided" });
          return;
        }

        const remover = window.VideoWatermarkRemover || self.VideoWatermarkRemover;
        if (!remover) {
          throw new Error("VideoWatermarkRemover is not defined in Offscreen context");
        }

        console.log("[FlowZero Offscreen] Starting video watermark removal...");

        let inputBlob = null;
        if (sourceUrl && isAllowedFlowMediaUrl(sourceUrl)) {
          try {
            console.log("[FlowZero Offscreen] Fetching video stream directly from trusted HTTP(S) URL:", sourceUrl);
            const resp = await fetch(sourceUrl, { cache: "no-store" });
            if (resp.ok) inputBlob = await resp.blob();
          } catch (e) {
            console.warn("[FlowZero Offscreen] Direct HTTP fetch failed, falling back to DataURL:", e.message);
          }
        }

        if (!inputBlob && targetDataUrl) {
          console.log("[FlowZero Offscreen] Loading video from preloaded DataURL fallback...");
          inputBlob = dataURLToBlob(targetDataUrl);
        }

        if (!inputBlob) {
          throw new Error("Could not acquire valid video input Blob from sourceUrl or fallbackDataUrl");
        }

        const result = await remover.process(inputBlob, {
          onProgress: (progress) => {
            // Forward progress updates with originTabId to background service worker
            chrome.runtime.sendMessage({
              target: "content",
              action: "videoProgress",
              taskId,
              originTabId,
              progress,
            }).catch(() => {});
          },
        });

        if (result?.applied && result.blob) {
          if (message.batchOutput) {
            sendResponse(await stageBatchOutput(message.batchOutput, result.blob, "video", result.stats));
            return;
          }
          const cleanDataUrl = await blobToDataURL(result.blob);
          sendResponse({
            success: true,
            cleaned: true,
            cleanDataUrl,
            stats: result.stats,
          });
        } else {
          if (message.batchOutput) {
            sendResponse({ success: false, cleaned: false, error: "Không xác minh được watermark video; chưa lưu file", reason: result?.reason });
            return;
          }
          sendResponse({
            success: true,
            cleaned: false,
            cleanDataUrl: targetDataUrl || null,
            passthroughUrl: sourceUrl || null,
            reason: result?.reason || "watermark_not_applied",
          });
        }
      } catch (err) {
        console.error("[FlowZero Offscreen Video Error]:", err);
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }
});
