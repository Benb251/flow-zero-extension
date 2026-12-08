// Classic script shared with isolated content scripts; also importable in tests.
(() => {
  const STORAGE_KEY = "flowzero_tips_v1";
  const INLINE_DELAY_MS = 4000;
  const ONBOARD_DELAY_MS = 1800;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const SECTIONS = [
    { id: "basics", label: "Cơ bản" },
    { id: "download", label: "Tải media" },
    { id: "batch", label: "Tải hàng loạt" },
    { id: "privacy", label: "Bảo mật" }
  ];

  const TIPS = [
    {
      id: "edgeHandle",
      section: "basics",
      icon: "spark",
      shortcut: "Alt+B",
      label: "Thanh mép & Alt+B",
      title: "Thanh mép nổi & phím tắt Alt+B",
      body: "Bấm pill ở mép màn hình hoặc nhấn Alt+B để mở/đóng nhanh. Kéo dọc theo cạnh hoặc kéo qua giữa màn hình để lật sang mép trái — không còn che nội dung Flow.",
      actionLabel: "Thử ghim cửa sổ",
      action: { kind: "pin" },
      anchors: ["edge-handle"],
      inUse: u => Array.isArray(u?.used) && u.used.includes("edgeHandle")
    },
    {
      id: "pinResize",
      section: "basics",
      icon: "pin",
      label: "Ghim & phóng to",
      title: "Ghim cửa sổ & chuyển 2 cỡ cố định",
      body: "Bấm nút Phóng to trên thanh tiêu đề để mở rộng căn giữa Flow hoặc thu về cỡ gọn mặc định. Bấm Ghim để cửa sổ luôn mở; ở cỡ gọn có thể kéo thanh tiêu đề để di chuyển.",
      actionLabel: "Bật ghim ngay",
      action: { kind: "pin" },
      anchors: ["header-pin", "edge-handle"],
      inUse: u => u?.pinned === true || (Array.isArray(u?.used) && u.used.includes("pinResize"))
    },
    {
      id: "quickDownload",
      section: "download",
      icon: "download",
      label: "Tải nhanh trên thẻ",
      title: "Tải 1-click ngay trên từng ảnh & video",
      body: "Rê chuột vào góc trên-phải mỗi thẻ Flow để hiện nút tải Liquid Glass nối liền menu 1K / 2K (hoặc 720p cho video). Ảnh tự động xóa watermark ngôi sao và metadata C2PA.",
      actionLabel: "Mở tải hàng loạt",
      action: { kind: "tab", tab: "media" },
      anchors: ["card-download", "edge-handle"],
      inUse: u => Array.isArray(u?.used) && u.used.includes("quickDownload")
    },
    {
      id: "pageSelect",
      section: "batch",
      icon: "select",
      label: "Chọn ngay trên Flow",
      title: "Tích chọn nhiều file trực tiếp trên dự án",
      body: "Bấm nút Chọn trên thanh tiêu đề dự án để tích trực tiếp nhiều ảnh/video. Khi chọn từ 2 file trở lên, nút tải dính liền ngay cạnh sẽ hiện ra để tải nhanh 1K hoặc 2K.",
      actionLabel: "Bật chế độ Chọn",
      action: { kind: "toggleSelectMode" },
      anchors: ["header-select", "edge-handle"],
      inUse: u => u?.mode === true || (Array.isArray(u?.used) && u.used.includes("pageSelect"))
    },
    {
      id: "folderSave",
      section: "batch",
      icon: "folder",
      label: "Lưu thẳng thư mục",
      title: "Chọn thư mục lưu tự động đến 20 file",
      body: "Chọn sẵn 1 thư mục trên máy trong Cài đặt để tải hàng loạt vào thẳng ổ cứng mà không bật hộp thoại lưu từng file. Quyền thư mục được ghi nhớ cho phiên sau.",
      actionLabel: "Chọn thư mục",
      action: { kind: "settings" },
      anchors: ["header-settings", "edge-handle"],
      inUse: u => Boolean(u?.folderName) || (Array.isArray(u?.used) && u.used.includes("folderSave"))
    },
    {
      id: "sourceFilter",
      section: "batch",
      icon: "list",
      label: "Lọc nguồn & khôi phục",
      title: "Tách riêng ảnh Flow, ảnh Tải lên & dừng an toàn",
      body: "Trong Tải hàng loạt, lọc riêng ảnh tạo Trong Flow (1K / 2K) và ảnh Tải lên (giữ bản Gốc). Có thể dừng sau file hiện tại, thử lại file lỗi hoặc khôi phục file đã xử lý.",
      actionLabel: "Mở tải hàng loạt",
      action: { kind: "tab", tab: "media" },
      anchors: ["edge-handle"],
      inUse: u => Array.isArray(u?.used) && u.used.includes("sourceFilter")
    },
    {
      id: "cleanLocal",
      section: "privacy",
      icon: "check",
      label: "Xử lý cục bộ & C2PA",
      title: "Xóa sạch Watermark & C2PA hoàn toàn cục bộ",
      body: "Ảnh 1K/2K và video 720p được giải mã, xóa dấu ngôi sao và đóng gói lại ngay trên trình duyệt — loại bỏ toàn bộ metadata C2PA/EXIF mà không gửi dữ liệu ra ngoài.",
      actionLabel: "Đã hiểu",
      action: { kind: "close" },
      anchors: ["edge-handle"],
      inUse: u => Array.isArray(u?.seen) && u.seen.includes("cleanLocal")
    }
  ];

  const isKnownTip = id => typeof id === "string" && TIPS.some(t => t.id === id);
  const getTip = id => TIPS.find(t => t.id === id) || null;

  function translateTip(tip, lang) {
    const I18n = globalThis.FlowZeroI18n;
    if (!I18n || !tip) return tip;
    return {
      ...tip,
      label: I18n.t(`tips.${tip.id}.label`, null, lang) || tip.label,
      title: I18n.t(`tips.${tip.id}.title`, null, lang) || tip.title,
      body: I18n.t(`tips.${tip.id}.body`, null, lang) || tip.body,
      actionLabel: I18n.t(`tips.${tip.id}.action`, null, lang) || tip.actionLabel
    };
  }

  function getSections(lang) {
    const I18n = globalThis.FlowZeroI18n;
    if (!I18n) return SECTIONS;
    return SECTIONS.map(s => ({ ...s, label: I18n.t(`tips.sec.${s.id}`, null, lang) || s.label }));
  }

  function getTips(lang) {
    return TIPS.map(tip => translateTip(tip, lang));
  }

  function uniqueValidIds(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    for (const id of list) if (isKnownTip(id)) seen.add(id);
    return [...seen];
  }

  function normalizeState(raw) {
    return {
      autoShow: raw?.autoShow !== false,
      seen: uniqueValidIds(raw?.seen),
      used: uniqueValidIds(raw?.used),
      onboarded: raw?.onboarded === true,
      lastAutoAt: Number.isFinite(raw?.lastAutoAt) && raw.lastAutoAt > 0 ? raw.lastAutoAt : 0,
      pinnedTip: isKnownTip(raw?.pinnedTip) ? raw.pinnedTip : null
    };
  }

  function withUsage(state, usage) {
    return { ...(usage || {}), used: state.used, seen: state.seen };
  }

  function unseenTips(state, usage) {
    const s = normalizeState(state);
    const u = withUsage(s, usage);
    return TIPS.filter(tip => !s.seen.includes(tip.id) && !tip.inUse(u));
  }

  function unreadCount(state) {
    const s = normalizeState(state);
    return TIPS.filter(tip => !s.seen.includes(tip.id)).length;
  }

  function pickDailyTip(state, usage, now = Date.now(), random = Math.random) {
    const s = normalizeState(state);
    if (!s.autoShow || !s.onboarded) return null;
    const u = withUsage(s, usage);
    if (s.pinnedTip) {
      const pinned = getTip(s.pinnedTip);
      if (pinned && !s.seen.includes(pinned.id) && !pinned.inUse(u)) return pinned;
    }
    if (s.lastAutoAt > 0 && now - s.lastAutoAt < DAY_MS) return null;
    const candidates = unseenTips(s, usage);
    if (!candidates.length) return null;
    const idx = Math.max(0, Math.min(candidates.length - 1, Math.floor(random() * candidates.length)));
    return candidates[idx];
  }

  function markSeen(state, id) {
    const s = normalizeState(state);
    if (!isKnownTip(id)) return s;
    const seen = s.seen.includes(id) ? s.seen : [...s.seen, id];
    const pinnedTip = s.pinnedTip === id ? null : s.pinnedTip;
    return { ...s, seen, pinnedTip };
  }

  function markUsed(state, id) {
    const s = normalizeState(state);
    if (!isKnownTip(id) || s.used.includes(id)) return s;
    return { ...s, used: [...s.used, id] };
  }

  function markOnboarded(state) {
    const s = normalizeState(state);
    return s.onboarded ? s : { ...s, onboarded: true };
  }

  function setAutoShow(state, enabled) {
    const s = normalizeState(state);
    const autoShow = Boolean(enabled);
    return { ...s, autoShow, pinnedTip: autoShow ? s.pinnedTip : null };
  }

  function pinDailyTip(state, id, now = Date.now()) {
    const s = normalizeState(state);
    if (!isKnownTip(id)) return s;
    return { ...s, pinnedTip: id, lastAutoAt: now };
  }

  function clearPinnedTip(state) {
    const s = normalizeState(state);
    return s.pinnedTip === null ? s : { ...s, pinnedTip: null };
  }

  globalThis.FlowZeroBotTips = {
    SECTIONS,
    TIPS,
    getSections,
    getTips,
    localizeTip: translateTip,
    INLINE_DELAY_MS,
    ONBOARD_DELAY_MS,
    DAY_MS,
    STORAGE_KEY,
    isKnownTip,
    getTip,
    normalizeState,
    unseenTips,
    unreadCount,
    pickDailyTip,
    markSeen,
    markUsed,
    markOnboarded,
    setAutoShow,
    pinDailyTip,
    clearPinnedTip
  };
})();
