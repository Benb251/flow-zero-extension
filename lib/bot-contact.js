// Classic script shared with isolated content scripts & popup; also importable in tests.
(() => {
  const CONFIG = {
    repoUrl: "https://github.com/Benb251/flow-zero-extension",
    storeUrl: "https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?hl=vi",
    // FILL: dán link Google Form / Notion Form nếu muốn nhận góp ý ngoài GitHub (để trống = dùng GitHub Issues điền sẵn)
    featureFormUrl: "",
    // FILL: điền url / handle cho các kênh liên hệ trực tiếp (kênh trống sẽ tự ẩn trên UI)
    direct: [
      { id: "discord", label: "Discord", handle: "", url: "https://discord.gg/zXqfbaHUfN" },
      { id: "telegram", label: "Telegram", handle: "", url: "" },
      { id: "facebook", label: "Facebook", handle: "", url: "" },
      { id: "zalo", label: "Zalo", handle: "", url: "" },
      { id: "email", label: "Email", handle: "", url: "" }
    ]
  };

  function getVersion() {
    try {
      const v = globalThis.chrome?.runtime?.getManifest?.()?.version;
      if (v) return String(v);
    } catch {}
    return "1.5.1";
  }

  function isSafeExternalUrl(url) {
    if (typeof url !== "string" || !url.trim()) return false;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === "https:" || parsed.protocol === "mailto:";
    } catch {
      return false;
    }
  }

  function detectBrowserLabel(ua) {
    const raw = typeof ua === "string" ? ua : (globalThis.navigator?.userAgent || "");
    const m = raw.match(/Edg\/([\d.]+)/) || raw.match(/OPR\/([\d.]+)/) || raw.match(/Chrome\/([\d.]+)/);
    if (!m) return "Chromium";
    const name = m[0].startsWith("Edg/") ? "Edge" : m[0].startsWith("OPR/") ? "Opera" : "Chrome";
    return `${name} ${m[1]}`;
  }

  function diagnosticText(env = {}) {
    const version = env.version || getVersion();
    const browser = env.browser || detectBrowserLabel(env.userAgent);
    return `FlowZero v${version} · ${browser}`;
  }

  function buildIssueUrl(params) {
    const base = `${CONFIG.repoUrl.replace(/\/+$/, "")}/issues/new`;
    const query = new URLSearchParams(params);
    return `${base}?${query.toString()}`;
  }

  function tx(key, vars, lang, fallback) {
    const I18n = globalThis.FlowZeroI18n;
    return I18n ? I18n.t(key, vars, lang) : fallback;
  }

  function featureRequestUrl(topic = "", env = {}) {
    if (isSafeExternalUrl(CONFIG.featureFormUrl)) return CONFIG.featureFormUrl.trim();
    const cleanTopic = typeof topic === "string" ? topic.trim() : "";
    const diag = diagnosticText(env);
    const lang = env.locale;
    const title = cleanTopic
      ? tx("contact.featureTopicTitle", { topic: cleanTopic }, lang, `[Tính năng] ${cleanTopic}`)
      : tx("contact.featureDefaultTitle", null, lang, "[Tính năng] Đề xuất tính năng mới");
    const body = [
      cleanTopic
        ? tx("contact.featureTopicLine", { topic: cleanTopic }, lang, `Tính năng quan tâm: ${cleanTopic}`)
        : tx("contact.featureDefaultLine", null, lang, "Mô tả tính năng mong muốn:"),
      "",
      tx("contact.featureContext", null, lang, "Ngữ cảnh sử dụng trên Google Flow:"),
      "",
      `---`,
      diag
    ].join("\n");
    return buildIssueUrl({ labels: "enhancement", title, body });
  }

  function bugReportUrl(env = {}) {
    const diag = diagnosticText(env);
    const lang = env.locale;
    const title = tx("contact.bugTitle", null, lang, "[Lỗi] Báo lỗi khi sử dụng FlowZero");
    const body = [
      tx("contact.bugDesc", null, lang, "Mô tả lỗi gặp phải:"),
      "",
      tx("contact.bugSteps", null, lang, "Các bước tái hiện:"),
      "1. ",
      "2. ",
      "",
      `---`,
      diag
    ].join("\n");
    return buildIssueUrl({ labels: "bug", title, body });
  }

  function activeDirectChannels(list = CONFIG.direct) {
    if (!Array.isArray(list)) return [];
    const result = [];
    for (const entry of list) {
      if (!entry || typeof entry !== "object") continue;
      const handle = typeof entry.handle === "string" ? entry.handle.trim() : "";
      let url = typeof entry.url === "string" ? entry.url.trim() : "";
      if (!url && entry.id === "email" && handle && handle.includes("@")) {
        url = `mailto:${handle}`;
      }
      if (!isSafeExternalUrl(url)) continue;
      result.push({
        id: String(entry.id || entry.label || "contact"),
        label: String(entry.label || entry.id || "Liên hệ"),
        handle,
        url
      });
    }
    return result;
  }

  globalThis.FlowZeroBotContact = {
    CONFIG,
    getVersion,
    isSafeExternalUrl,
    diagnosticText,
    featureRequestUrl,
    bugReportUrl,
    activeDirectChannels
  };
})();
