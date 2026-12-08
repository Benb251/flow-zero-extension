/*
 * FlowZero Popup JS
 */

document.addEventListener("DOMContentLoaded", async () => {
  const I18n = globalThis.FlowZeroI18n;
  const t = (key, vars, fb) => (I18n ? I18n.t(key, vars) : fb);

  const toggleEnabled = document.getElementById("toggleEnabled");
  const statusBadge = document.getElementById("statusBadge");
  const detectedTier = document.getElementById("detectedTier");
  const appVersion = document.getElementById("appVersion");
  const feedbackLink = document.getElementById("feedbackLink");
  const openBot = document.getElementById("openBot");
  const langSwitch = document.getElementById("langSwitch");
  const heroEyebrow = document.getElementById("heroEyebrow");
  const heroTitle = document.getElementById("heroTitle");
  const heroDesc = document.getElementById("heroDesc");
  const toggleLabel = document.getElementById("toggleLabel");
  const toggleSub = document.getElementById("toggleSub");
  const imagesLabel = document.getElementById("imagesLabel");
  const videoLabel = document.getElementById("videoLabel");
  const planLabel = document.getElementById("planLabel");
  const openBotText = document.getElementById("openBotText");
  const popupNotice = document.getElementById("popupNotice");
  const footerLocal = document.getElementById("footerLocal");

  let isEnabled = true;
  let storedTier = "";
  let customNoticeError = false;

  function renderTier() {
    if (!storedTier) {
      detectedTier.textContent = t("popup.planUnscanned", null, "Chưa quét");
      detectedTier.style.color = "";
      return;
    }
    if (storedTier.includes("PAYGATE_TIER_") && !storedTier.includes("NOT_PAID")) {
      const tierStr = storedTier.replace("PAYGATE_TIER_", "");
      detectedTier.textContent = (tierStr === "ONE" ? "PRO (" : "ULTRA (") + tierStr + ")";
      detectedTier.style.color = "#f3f2ef";
    } else {
      detectedTier.textContent = t("popup.planFree", null, "Miễn phí");
      detectedTier.style.color = "#8b8e96";
    }
  }

  function renderLanguage() {
    const locale = I18n?.getLocale?.() || "vi";
    const pref = I18n?.getPreference?.() || "auto";
    document.documentElement.lang = locale;

    if (langSwitch) {
      langSwitch.setAttribute("aria-label", t("popup.langAria", null, "Ngôn ngữ giao diện"));
      const autoBtn = langSwitch.querySelector('[data-lang="auto"]');
      if (autoBtn) autoBtn.textContent = t("popup.langAuto", null, "Tự động");
      langSwitch.querySelectorAll("button[data-lang]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.lang === pref));
      });
    }

    if (heroEyebrow) heroEyebrow.textContent = t("popup.eyebrow", null, "KHÔNG GIAN SÁNG TẠO");
    if (heroTitle) {
      heroTitle.replaceChildren();
      const parts = t("popup.heroTitle", null, "Công cụ\ncủa bạn.").split("\n");
      parts.forEach((line, idx) => {
        if (idx > 0) heroTitle.append(document.createElement("br"));
        heroTitle.append(document.createTextNode(line));
      });
    }
    if (heroDesc) heroDesc.textContent = t("popup.heroDesc", null, "Tải ảnh, video và xử lý watermark ngay trên Flow.");
    if (toggleLabel) toggleLabel.textContent = t("popup.toggleLabel", null, "FlowZero trên trang Flow");
    if (toggleSub) toggleSub.textContent = t("popup.toggleSub", null, "Bot nổi và công cụ tải media");
    if (toggleEnabled) toggleEnabled.setAttribute("aria-label", t("popup.toggleAria", null, "Bật FlowZero trên trang Flow"));
    if (imagesLabel) imagesLabel.textContent = t("popup.images", null, "Ảnh");
    if (videoLabel) videoLabel.textContent = t("popup.video", null, "Video");
    if (planLabel) planLabel.textContent = t("popup.plan", null, "Gói Flow");
    if (openBotText) openBotText.textContent = t("popup.openBot", null, "Mở bot trên Flow");
    if (popupNotice && !customNoticeError) popupNotice.textContent = t("popup.notice", null, "Chọn media, chọn thư mục. Bot lo phần còn lại.");
    if (footerLocal) footerLocal.textContent = t("popup.localProcessing", null, "Xử lý cục bộ");
    if (feedbackLink) {
      feedbackLink.textContent = t("popup.feedbackLink", null, "Góp ý · Liên hệ ↗");
      if (globalThis.FlowZeroBotContact) {
        feedbackLink.href = globalThis.FlowZeroBotContact.featureRequestUrl("", { locale });
      }
    }
    renderTier();
    updateStatusUI(isEnabled);
  }

  langSwitch?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-lang]");
    if (!btn || !I18n) return;
    I18n.setPreference(btn.dataset.lang);
    renderLanguage();
  });

  openBot.addEventListener("click", async () => {
    try {
      const tabs = await chrome.tabs.query({ url: ["https://flow.google.com/*", "https://labs.google/*"] });
      const tab = tabs.find((item) => item.active) || tabs[0];
      if (!tab) {
        await chrome.tabs.create({ url: "https://flow.google.com/" });
        window.close();
        return;
      }
      await chrome.tabs.update(tab.id, { active: true });
      const result = await chrome.tabs.sendMessage(tab.id, { action: "flowzeroOpenBot" });
      if (!result?.ok) throw new Error(result?.error || t("popup.reloadError", null, "Tải lại trang Flow để mở bot."));
      window.close();
    } catch (error) {
      customNoticeError = true;
      popupNotice.textContent = error.message || t("popup.reloadError", null, "Tải lại trang Flow để mở bot.");
    }
  });

  if (appVersion && chrome.runtime?.getManifest) {
    appVersion.textContent = `v${chrome.runtime.getManifest().version}`;
  }

  chrome.storage.local.get(["flowzero_enabled", "flowzero_detected_tier"], (res) => {
    isEnabled = res.flowzero_enabled !== false;
    toggleEnabled.checked = isEnabled;
    if (res.flowzero_detected_tier) storedTier = res.flowzero_detected_tier;
    renderLanguage();
  });

  toggleEnabled.addEventListener("change", () => {
    isEnabled = toggleEnabled.checked;
    chrome.storage.local.set({ flowzero_enabled: isEnabled });
    updateStatusUI(isEnabled);
  });

  function updateStatusUI(enabled) {
    if (enabled) {
      statusBadge.textContent = t("popup.statusEnabled", null, "Đang bật");
      statusBadge.classList.remove("disabled");
    } else {
      statusBadge.textContent = t("popup.statusDisabled", null, "Đã tắt");
      statusBadge.classList.add("disabled");
    }
    openBot.disabled = !enabled;
  }

  I18n?.onChange?.(() => renderLanguage());
  renderLanguage();
});
