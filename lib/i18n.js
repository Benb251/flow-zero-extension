// Shared EN/VI localization helper for content scripts, popup, and unit tests.
(() => {
  const STORAGE_KEY = "flowzero_lang";
  const VALID_PREFS = new Set(["auto", "vi", "en"]);

  const MESSAGES = {
    vi: {
      // Common
      "common.image": "ảnh",
      "common.imageTitle": "Ảnh",
      "common.video": "video",
      "common.videoTitle": "Video",
      "common.original": "Gốc",
      "common.back": "Quay lại",
      "common.home": "Về trang chủ",
      "common.local": "Cục bộ",
      "common.auto": "Tự động",

      // Popup
      "popup.statusEnabled": "Đang bật",
      "popup.statusDisabled": "Đã tắt",
      "popup.eyebrow": "KHÔNG GIAN SÁNG TẠO",
      "popup.heroTitle": "Công cụ\ncủa bạn.",
      "popup.heroDesc": "Tải ảnh, video và xử lý watermark ngay trên Flow.",
      "popup.toggleLabel": "FlowZero trên trang Flow",
      "popup.toggleSub": "Bot nổi và công cụ tải media",
      "popup.toggleAria": "Bật FlowZero trên trang Flow",
      "popup.images": "Ảnh",
      "popup.video": "Video",
      "popup.plan": "Gói Flow",
      "popup.planUnscanned": "Chưa quét",
      "popup.planFree": "Miễn phí",
      "popup.openBot": "Mở bot trên Flow",
      "popup.notice": "Chọn media, chọn thư mục. Bot lo phần còn lại.",
      "popup.reloadError": "Tải lại trang Flow để mở bot.",
      "popup.localProcessing": "Xử lý cục bộ",
      "popup.feedbackLink": "Góp ý · Liên hệ ↗",
      "popup.langAuto": "Tự động",
      "popup.langAria": "Ngôn ngữ giao diện",

      // Bot status
      "status.saving": "Đang lưu",
      "status.processing": "Đang xử lý",
      "status.needsAttention": "Có file cần xử lý",
      "status.paused": "Đã tạm dừng",
      "status.ready": "Sẵn sàng",

      // Batch media origin reasons
      "origin.generatedReason": "Flow có nút Sử dụng lại câu lệnh",
      "origin.uploadedReason": "Bộ điều khiển ảnh tải lên của Flow; không có Sử dụng lại câu lệnh",
      "origin.unknownReason": "Chưa đủ thông tin từ Flow",

      // Contact & Issue templates
      "contact.featureDefaultTitle": "[Tính năng] Đề xuất tính năng mới",
      "contact.featureTopicTitle": "[Tính năng] {topic}",
      "contact.featureTopicLine": "Tính năng quan tâm: {topic}",
      "contact.featureDefaultLine": "Mô tả tính năng mong muốn:",
      "contact.featureContext": "Ngữ cảnh sử dụng trên Google Flow:",
      "contact.bugTitle": "[Lỗi] Báo lỗi khi sử dụng FlowZero",
      "contact.bugDesc": "Mô tả lỗi gặp phải:",
      "contact.bugSteps": "Các bước tái hiện:",

      // Content script quick download & toasts
      "content.preparingVideo": "Đang chuẩn bị xử lý video WebCodecs...",
      "content.removingWatermark": "Đang tự động xóa watermark...",
      "content.convertError": "Không thể chuyển đổi dữ liệu từ liên kết",
      "content.savedFolderProgress": "Đã xử lý watermark · đang lưu vào thư mục đã chọn",
      "content.processingFailed": "Không thành công",
      "content.cleanedSaved": "Đã xóa watermark & lưu {kind} thành công!{stats}",
      "content.noLogoKept": "Không tìm thấy logo · giữ {kind} gốc",
      "content.removeError": "Lỗi khi xóa watermark: {error}",
      "content.downloadError": "Lỗi xử lý tải: {error}",
      "content.optionUnavailable": "Tùy chọn {res} không khả dụng cho tài khoản hiện tại",
      "content.downloadTitle": "Tải {name} {label}",
      "content.qualityAria": "Chất lượng tải {name}",
      "content.batchBusy": "Bot đang xử lý lượt tải. Chờ file hiện tại hoàn tất.",
      "content.mediaMissing": "Không tìm thấy media trên thẻ này.",
      "content.triggerFailed": "Không mở được lượt tải từ Flow. Hãy thử lại.",
      "content.genericDownloadError": "Không tải được media",
      "content.finalizingVideo": "Đóng gói...",
      "content.processingPercent": "Đang xử lý ({percent}%)",

      // Batch & Flow header controls
      "batch.qualityAria": "Chọn chất lượng tải xuống",
      "batch.select": "Chọn",
      "batch.selectHide": "Ẩn dấu chọn media trên Flow",
      "batch.selectShow": "Chọn media trên Flow",
      "batch.downloadSelected": "Tải xuống {count} media đã chọn",
      "batch.selectItemAria": "Chọn media cho FlowZero",
      "batch.limitAlert": "Batch V1 tối đa 20 file.",
      "batch.recoverPrompt": "File đã được xử lý. Bấm Khôi phục file đã xử lý để lưu tiếp vào thư mục.",
      "batch.closeUncertainConfirm": "Có tác vụ chưa rõ kết quả. Hãy kiểm tra thư mục và Chrome Downloads trước khi đóng hàng đợi. Bạn đã kiểm tra?",
      "batch.summaryAllSaved": "Đã lưu đủ {completed} file.",
      "batch.summaryPartial": "Đã lưu {completed}/{total} file · bỏ qua {skipped} lỗi.",
      "batch.summaryAllSkipped": "Đã bỏ qua {skipped} file lỗi.",
      "batch.recoveredNotice": "Đã khôi phục file đã xử lý.",
      "batch.closeCurrentFirst": "Hãy đóng hàng đợi hiện tại trước khi bắt đầu.",
      "batch.invalidSelectionRange": "Chọn từ 1 đến 20 media hợp lệ.",
      "batch.projectChangedAlert": "Project đã thay đổi, hãy chọn lại.",
      "batch.queueNotReady": "Hàng đợi chưa sẵn sàng",
      "batch.reselectFolderBeforeRecover": "Chọn lại thư mục trong menu bot trước khi khôi phục.",
      "batch.mediaTypeMismatch": "Loại media không khớp lượt cũ",
      "batch.writeFailed": "Chưa ghi được file",
      "batch.reselectFolder": "Chọn lại thư mục trong menu bot.",
      "batch.armFolderFailed": "Không thể chuẩn bị lưu thư mục",
      "batch.flowClosedMenu": "Flow đã đóng menu trước khi tải",
      "batch.triggerMenuFailed": "Không kích hoạt được menu tải",
      "batch.restoreFolderError": "Không khôi phục được thư mục đã nhớ: {error}",
      "batch.botNotReady": "FlowZero Bot chưa sẵn sàng: {error}",
      "batch.flowNotReady": "Flow chưa sẵn sàng. Tải lại trang Flow rồi mở bot.",
      "batch.outsideSaveIntercepted": "Flow đã mở lượt tải ngoài trình lưu thư mục. Đã chặn; kiểm tra Downloads trước khi thử lại.",
      "batch.projectOrMediaChanged": "Project hoặc media đã thay đổi",
      "batch.mediaNotFound": "Không tìm thấy media",
      "batch.mediaTypeDiffers": "Loại media không khớp mục đã chọn",
      "batch.nativeTimeout": "Flow chưa phản hồi lượt tải. Thử lại sau.",
      "batch.resultTimeout": "Hết thời gian chờ xử lý media.",

      // Bot folder
      "folder.saveDbError": "Không lưu được thư mục",
      "folder.connectError": "Không kết nối được tiện ích",
      "folder.selectedFallback": "Thư mục đã chọn",
      "folder.chooseInSettings": "Hãy chọn thư mục trong cài đặt bot.",
      "folder.permissionDenied": "Chưa có quyền ghi vào thư mục đã nhớ. Bấm Cấp quyền lưu để thử lại.",
      "folder.currentlyWriting": "Đang ghi file hiện tại",
      "folder.pickerUnsupported": "Trình duyệt chưa hỗ trợ chọn thư mục",
      "folder.rememberError": "Đã chọn thư mục nhưng chưa ghi nhớ được. Hãy chọn lại để lưu cho lần sau.",
      "folder.grantBeforeResume": "Cấp quyền lưu cho thư mục đã nhớ trong menu bot trước khi tiếp tục.",
      "folder.grantInBotMenu": "Cấp quyền lưu cho thư mục đã nhớ trong menu bot.",
      "folder.extensionDisabled": "FlowZero đang tắt",
      "folder.uncertainWrite": "Lượt ghi trước chưa rõ kết quả. Kiểm tra thư mục trước khi tải lại.",
      "folder.incompleteTransfer": "File truyền thiếu dữ liệu",

      // Bot UI shell & views
      "ui.toggleCollapse": "Thu gọn FlowZero (Alt+B)",
      "ui.toggleOpen": "Mở FlowZero (Alt+B)",
      "ui.handleTitleActive": "{text} · bấm để mở (Alt+B)",
      "ui.handleTitleIdle": "FlowZero · bấm để mở (Alt+B) · kéo để đổi vị trí",
      "ui.headerExpandedTitle": "Menu đang căn giữa Flow",
      "ui.headerDragTitle": "Kéo thanh này để di chuyển menu",
      "ui.tipsAria": "Mẹo sử dụng",
      "ui.tipsTitle": "Mẹo sử dụng (Alt+H)",
      "ui.shrinkLabel": "Thu nhỏ về mặc định",
      "ui.expandLabel": "Phóng to căn giữa Flow",
      "ui.shrinkTitle": "Thu về cỡ mặc định",
      "ui.expandTitle": "Phóng to giữa màn hình",
      "ui.unpinAria": "Bỏ ghim cửa sổ",
      "ui.pinAria": "Ghim cửa sổ",
      "ui.unpinTitle": "Bỏ ghim (click ngoài sẽ đóng)",
      "ui.pinTitle": "Ghim cửa sổ luôn mở",
      "ui.settingsAria": "Cài đặt bot",
      "ui.settingsTitle": "Cài đặt",
      "ui.closeAria": "Thu gọn bot",
      "ui.footnotePlatform": "Google Flow · Cục bộ",
      "ui.footnoteFeedback": "Góp ý · Liên hệ ↗",

      // Home
      "ui.homeTitle": "Công cụ\ncủa bạn.",
      "ui.homeSubtitle": "Chọn một công cụ để bắt đầu.",
      "ui.toolBatchTitle": "Tải hàng loạt",
      "ui.toolBatchSub": "Ảnh & video",
      "ui.toolAutoTitle": "Tự động tạo",
      "ui.toolPromptsTitle": "Thư viện prompt",
      "ui.toolAnglesTitle": "Góc máy",
      "ui.toolEffectsTitle": "Hiệu ứng",
      "ui.comingSoon": "Sắp có",
      "ui.upcomingHint": "Bấm để đề xuất ưu tiên tính năng này",

      // Media view
      "ui.mediaTitle": "Tải hàng loạt",
      "ui.sourceAll": "Tất cả",
      "ui.sourceGenerated": "Trong Flow",
      "ui.sourceUploaded": "Tải lên",
      "ui.sourceUnknown": "Chưa rõ",
      "ui.sourceTabsAria": "Lọc nguồn media",
      "ui.selectAll": "Chọn tất cả",
      "ui.clearSelection": "Bỏ chọn",
      "ui.refresh": "Cập nhật",
      "ui.refreshTitle": "Cập nhật danh sách",
      "ui.mediaListAria": "Danh sách media",
      "ui.selectCardAria": "Chọn {title}",
      "ui.noPreview": "Chưa có ảnh",
      "ui.emptyGroup": "Không có media trong nhóm này.",
      "ui.emptyAll": "Cuộn Flow rồi bấm Cập nhật.",
      "ui.qualityLabel": "Ảnh",
      "ui.qualityGroupAria": "Chất lượng ảnh hàng loạt",
      "ui.grantAndSave": "Cấp quyền và lưu",
      "ui.saveWithCount": "Lưu {count} file",
      "ui.savePlain": "Lưu",
      "ui.chooseFolderBtn": "Chọn thư mục",
      "ui.startSaveAria": "Bắt đầu lưu",

      // Settings view
      "ui.settingsHeading": "Cài đặt",
      "ui.settingsDesc": "Chọn nơi lưu ảnh và video của bạn.",
      "ui.folderUnset": "Chưa chọn thư mục",
      "ui.folderNeedsPerm": "Cần cấp quyền ghi",
      "ui.folderSavedHint": "Thư mục lưu trên máy · Đã ghi nhớ",
      "ui.folderHint": "Thư mục lưu trên máy",
      "ui.changeFolderBtn": "Đổi thư mục…",
      "ui.chooseFolderEllipsis": "Chọn thư mục…",
      "ui.grantWriteBtn": "Cấp quyền lưu",
      "ui.langHeading": "Ngôn ngữ",
      "ui.langDesc": "Tự động theo trình duyệt hoặc chọn thủ công.",
      "ui.langOptionAuto": "Tự động",
      "ui.langOptionVi": "Tiếng Việt",
      "ui.langOptionEn": "English",
      "ui.contactHeading": "Góp ý & Liên hệ",
      "ui.contactDesc": "Đề xuất tính năng mới, báo lỗi hoặc tham gia cộng đồng Benb Labs.",
      "ui.contactFeatureBtn": "Đề xuất tính năng ↗",
      "ui.contactBugBtn": "Báo lỗi ↗",
      "ui.copyLabel": "Chép {label}: {handle}",
      "ui.copyTitle": "Chép {handle}",
      "ui.copiedTitle": "Đã chép {handle}",
      "ui.copyDiag": "Chép thông tin phiên bản",
      "ui.copiedDiag": "Đã chép ✓",

      // Mini / Progress controls
      "ui.progressAria": "Tiến độ lưu media",
      "ui.saveFolderBtn": "Thư mục lưu",
      "ui.stopping": "Đang dừng…",
      "ui.stopAfterCurrent": "Dừng sau file hiện tại",
      "ui.resumeQueued": "Tiếp tục file đang chờ",
      "ui.closeQueue": "Đóng hàng đợi",

      // Tips & CoachMark
      "ui.tipsHeading": "Mẹo sử dụng",
      "ui.tipsAutoShow": "Gợi ý tự động",
      "ui.tipShowMe": "Chỉ vị trí",
      "ui.tipPrevAria": "Mẹo trước",
      "ui.tipNextAria": "Mẹo tiếp",
      "ui.tipDone": "Xong",
      "ui.tipNext": "Tiếp",
      "ui.tipGenericSection": "Mẹo",
      "ui.shortcutOpenClose": "mở / đóng",
      "ui.shortcutTips": "mẹo",
      "ui.shortcutCollapse": "thu gọn",
      "ui.shortcutSwitch": "chuyển mẹo",
      "coach.onboardEyebrow": "Bắt đầu nhanh",
      "coach.onboardTitle": "Thanh FlowZero mới",
      "coach.onboardBody": "Nằm gọn ở mép màn hình — bấm hoặc nhấn Alt+B để mở, kéo dọc mép hoặc kéo sang mép đối diện tùy ý.",
      "coach.onboardAction": "Xem mẹo",
      "coach.moreAria": "Tùy chọn mẹo",
      "coach.viewAll": "Xem tất cả mẹo",
      "coach.turnOffAuto": "Tắt gợi ý tự động",
      "coach.gotIt": "Đã hiểu",

      "tips.sec.basics": "Cơ bản",
      "tips.sec.download": "Tải media",
      "tips.sec.batch": "Tải hàng loạt",
      "tips.sec.privacy": "Bảo mật",

      "tips.edgeHandle.label": "Thanh mép & Alt+B",
      "tips.edgeHandle.title": "Thanh mép nổi & phím tắt Alt+B",
      "tips.edgeHandle.body": "Bấm pill ở mép màn hình hoặc nhấn Alt+B để mở/đóng nhanh. Kéo dọc theo cạnh hoặc kéo qua giữa màn hình để lật sang mép trái — không còn che nội dung Flow.",
      "tips.edgeHandle.action": "Thử ghim cửa sổ",

      "tips.pinResize.label": "Ghim & phóng to",
      "tips.pinResize.title": "Ghim cửa sổ & chuyển 2 cỡ cố định",
      "tips.pinResize.body": "Bấm nút Phóng to trên thanh tiêu đề để mở rộng căn giữa Flow hoặc thu về cỡ gọn mặc định. Bấm Ghim để cửa sổ luôn mở; ở cỡ gọn có thể kéo thanh tiêu đề để di chuyển.",
      "tips.pinResize.action": "Bật ghim ngay",

      "tips.quickDownload.label": "Tải nhanh trên thẻ",
      "tips.quickDownload.title": "Tải 1-click ngay trên từng ảnh & video",
      "tips.quickDownload.body": "Rê chuột vào góc trên-phải mỗi thẻ Flow để hiện nút tải Liquid Glass nối liền menu 1K / 2K (hoặc 720p cho video). Ảnh tự động xóa watermark ngôi sao và metadata C2PA.",
      "tips.quickDownload.action": "Mở tải hàng loạt",

      "tips.pageSelect.label": "Chọn ngay trên Flow",
      "tips.pageSelect.title": "Tích chọn nhiều file trực tiếp trên dự án",
      "tips.pageSelect.body": "Bấm nút Chọn trên thanh tiêu đề dự án để tích trực tiếp nhiều ảnh/video. Khi chọn từ 2 file trở lên, nút tải dính liền ngay cạnh sẽ hiện ra để tải nhanh 1K hoặc 2K.",
      "tips.pageSelect.action": "Bật chế độ Chọn",

      "tips.folderSave.label": "Lưu thẳng thư mục",
      "tips.folderSave.title": "Chọn thư mục lưu tự động đến 20 file",
      "tips.folderSave.body": "Chọn sẵn 1 thư mục trên máy trong Cài đặt để tải hàng loạt vào thẳng ổ cứng mà không bật hộp thoại lưu từng file. Quyền thư mục được ghi nhớ cho phiên sau.",
      "tips.folderSave.action": "Chọn thư mục",

      "tips.sourceFilter.label": "Lọc nguồn & khôi phục",
      "tips.sourceFilter.title": "Tách riêng ảnh Flow, ảnh Tải lên & dừng an toàn",
      "tips.sourceFilter.body": "Trong Tải hàng loạt, lọc riêng ảnh tạo Trong Flow (1K / 2K) và ảnh Tải lên (giữ bản Gốc). Có thể dừng sau file hiện tại hoặc bỏ qua lỗi tự động.",
      "tips.sourceFilter.action": "Mở tải hàng loạt",

      "tips.cleanLocal.label": "Xử lý cục bộ & C2PA",
      "tips.cleanLocal.title": "Xóa sạch Watermark & C2PA hoàn toàn cục bộ",
      "tips.cleanLocal.body": "Ảnh 1K/2K và video 720p được giải mã, xóa dấu ngôi sao và đóng gói lại ngay trên trình duyệt — loại bỏ toàn bộ metadata C2PA/EXIF mà không gửi dữ liệu ra ngoài.",
      "tips.cleanLocal.action": "Đã hiểu"
    },
    en: {
      // Common
      "common.image": "image",
      "common.imageTitle": "Image",
      "common.video": "video",
      "common.videoTitle": "Video",
      "common.original": "Original",
      "common.back": "Back",
      "common.home": "Back to home",
      "common.local": "Local",
      "common.auto": "Auto",

      // Popup
      "popup.statusEnabled": "Active",
      "popup.statusDisabled": "Disabled",
      "popup.eyebrow": "CREATIVE WORKSPACE",
      "popup.heroTitle": "Your\ntools.",
      "popup.heroDesc": "Download images & videos and remove Flow watermarks locally.",
      "popup.toggleLabel": "FlowZero on Google Flow",
      "popup.toggleSub": "Floating dock & media tools",
      "popup.toggleAria": "Enable FlowZero on Google Flow",
      "popup.images": "Images",
      "popup.video": "Video",
      "popup.plan": "Flow Plan",
      "popup.planUnscanned": "Not scanned",
      "popup.planFree": "Free",
      "popup.openBot": "Open FlowZero on Flow",
      "popup.notice": "Pick media, choose a folder. FlowZero handles the rest.",
      "popup.reloadError": "Reload the Google Flow tab to open FlowZero.",
      "popup.localProcessing": "Local processing",
      "popup.feedbackLink": "Feedback · Contact ↗",
      "popup.langAuto": "Auto",
      "popup.langAria": "Interface language",

      // Bot status
      "status.saving": "Saving",
      "status.processing": "Processing",
      "status.needsAttention": "Items need attention",
      "status.paused": "Paused",
      "status.ready": "Ready",

      // Batch media origin reasons
      "origin.generatedReason": "Flow card has Reuse prompt button",
      "origin.uploadedReason": "Flow upload controls without Reuse prompt button",
      "origin.unknownReason": "Not enough metadata from Flow",

      // Contact & Issue templates
      "contact.featureDefaultTitle": "[Feature] New feature request",
      "contact.featureTopicTitle": "[Feature] {topic}",
      "contact.featureTopicLine": "Requested feature: {topic}",
      "contact.featureDefaultLine": "Describe the feature you would like:",
      "contact.featureContext": "Use case on Google Flow:",
      "contact.bugTitle": "[Bug] Issue while using FlowZero",
      "contact.bugDesc": "Describe the bug:",
      "contact.bugSteps": "Steps to reproduce:",

      // Content script quick download & toasts
      "content.preparingVideo": "Preparing WebCodecs video processing...",
      "content.removingWatermark": "Removing watermark...",
      "content.convertError": "Unable to read media data from link",
      "content.savedFolderProgress": "Watermark removed · saving to selected folder",
      "content.processingFailed": "Failed",
      "content.cleanedSaved": "Watermark removed & saved {kind}!{stats}",
      "content.noLogoKept": "No watermark detected · kept original {kind}",
      "content.removeError": "Watermark removal failed: {error}",
      "content.downloadError": "Download failed: {error}",
      "content.optionUnavailable": "{res} is not available for this Flow account",
      "content.downloadTitle": "Download {label} {name}",
      "content.qualityAria": "Download quality for {name}",
      "content.batchBusy": "Batch download in progress. Wait for the current file.",
      "content.mediaMissing": "No media found on this card.",
      "content.triggerFailed": "Could not start download from Flow. Please try again.",
      "content.genericDownloadError": "Unable to download media",
      "content.finalizingVideo": "Packaging...",
      "content.processingPercent": "Processing ({percent}%)",

      // Batch & Flow header controls
      "batch.qualityAria": "Choose download quality",
      "batch.select": "Select",
      "batch.selectHide": "Hide media selection checkboxes on Flow",
      "batch.selectShow": "Select media on Flow",
      "batch.downloadSelected": "Download {count} selected items",
      "batch.selectItemAria": "Select media for FlowZero",
      "batch.limitAlert": "Batch limit is 20 files at a time.",
      "batch.recoverPrompt": "Processed file ready. Click Recover processed file to save it to your folder.",
      "batch.closeUncertainConfirm": "Some items have an uncertain state. Check your save folder and Chrome Downloads before closing the queue. Have you checked?",
      "batch.summaryAllSaved": "Saved all {completed} files.",
      "batch.summaryPartial": "Saved {completed}/{total} files · skipped {skipped} errors.",
      "batch.summaryAllSkipped": "Skipped {skipped} failed items.",
      "batch.recoveredNotice": "Recovered processed file.",
      "batch.closeCurrentFirst": "Close the current queue before starting a new batch.",
      "batch.invalidSelectionRange": "Select between 1 and 20 valid media items.",
      "batch.projectChangedAlert": "Project changed, please select items again.",
      "batch.queueNotReady": "Queue is not ready",
      "batch.reselectFolderBeforeRecover": "Re-select the save folder in Settings before recovering.",
      "batch.mediaTypeMismatch": "Media type does not match queued item",
      "batch.writeFailed": "Could not write file",
      "batch.reselectFolder": "Re-select your save folder in Settings.",
      "batch.armFolderFailed": "Could not prepare folder saving",
      "batch.flowClosedMenu": "Flow closed the menu before downloading",
      "batch.triggerMenuFailed": "Could not trigger Flow download menu",
      "batch.restoreFolderError": "Could not restore remembered folder: {error}",
      "batch.botNotReady": "FlowZero is not ready: {error}",
      "batch.flowNotReady": "Flow is not ready yet. Reload the Flow tab and try again.",
      "batch.outsideSaveIntercepted": "Flow started a download outside folder mode. Blocked; check Chrome Downloads before retrying.",
      "batch.projectOrMediaChanged": "Project or media changed",
      "batch.mediaNotFound": "Media not found",
      "batch.mediaTypeDiffers": "Media type differs from selected item",
      "batch.nativeTimeout": "Flow did not respond to download request. Try again.",
      "batch.resultTimeout": "Media processing timed out.",

      // Bot folder
      "folder.saveDbError": "Could not save folder handle",
      "folder.connectError": "Could not connect to extension",
      "folder.selectedFallback": "Selected folder",
      "folder.chooseInSettings": "Choose a save folder in FlowZero Settings.",
      "folder.permissionDenied": "Write permission denied for remembered folder. Click Grant write access to retry.",
      "folder.currentlyWriting": "Currently writing a file",
      "folder.pickerUnsupported": "Folder picker is not supported in this browser",
      "folder.rememberError": "Folder selected, but could not be remembered. Please pick it again next time.",
      "folder.grantBeforeResume": "Grant write access to the remembered folder in Settings before resuming.",
      "folder.grantInBotMenu": "Grant write access to the remembered folder in Settings.",
      "folder.extensionDisabled": "FlowZero is disabled",
      "folder.uncertainWrite": "Previous write result was uncertain. Check your folder before retrying.",
      "folder.incompleteTransfer": "Incomplete file data transfer",

      // Bot UI shell & views
      "ui.toggleCollapse": "Collapse FlowZero (Alt+B)",
      "ui.toggleOpen": "Open FlowZero (Alt+B)",
      "ui.handleTitleActive": "{text} · click to open (Alt+B)",
      "ui.handleTitleIdle": "FlowZero · click to open (Alt+B) · drag to reposition",
      "ui.headerExpandedTitle": "Panel centered over Flow",
      "ui.headerDragTitle": "Drag header to move panel",
      "ui.tipsAria": "Tips",
      "ui.tipsTitle": "Tips (Alt+H)",
      "ui.shrinkLabel": "Shrink to compact size",
      "ui.expandLabel": "Expand & center on Flow",
      "ui.shrinkTitle": "Compact size",
      "ui.expandTitle": "Expand & center",
      "ui.unpinAria": "Unpin panel",
      "ui.pinAria": "Pin panel open",
      "ui.unpinTitle": "Unpin (auto-closes on outside click)",
      "ui.pinTitle": "Keep panel pinned open",
      "ui.settingsAria": "Settings",
      "ui.settingsTitle": "Settings",
      "ui.closeAria": "Collapse panel",
      "ui.footnotePlatform": "Google Flow · Local",
      "ui.footnoteFeedback": "Feedback · Contact ↗",

      // Home
      "ui.homeTitle": "Your\ntools.",
      "ui.homeSubtitle": "Pick a tool to get started.",
      "ui.toolBatchTitle": "Batch download",
      "ui.toolBatchSub": "Images & videos",
      "ui.toolAutoTitle": "Auto generate",
      "ui.toolPromptsTitle": "Prompt library",
      "ui.toolAnglesTitle": "Camera angles",
      "ui.toolEffectsTitle": "Effects",
      "ui.comingSoon": "Coming soon",
      "ui.upcomingHint": "Click to upvote or request this feature",

      // Media view
      "ui.mediaTitle": "Batch download",
      "ui.sourceAll": "All",
      "ui.sourceGenerated": "Flow",
      "ui.sourceUploaded": "Uploaded",
      "ui.sourceUnknown": "Unknown",
      "ui.sourceTabsAria": "Filter media source",
      "ui.selectAll": "Select all",
      "ui.clearSelection": "Clear",
      "ui.refresh": "Refresh",
      "ui.refreshTitle": "Refresh list",
      "ui.mediaListAria": "Media list",
      "ui.selectCardAria": "Select {title}",
      "ui.noPreview": "No preview",
      "ui.emptyGroup": "No media in this category.",
      "ui.emptyAll": "Scroll Flow, then click Refresh.",
      "ui.qualityLabel": "Image",
      "ui.qualityGroupAria": "Batch image quality",
      "ui.grantAndSave": "Grant access & save",
      "ui.saveWithCount": "Save {count} files",
      "ui.savePlain": "Save",
      "ui.chooseFolderBtn": "Choose folder",
      "ui.startSaveAria": "Start saving",

      // Settings view
      "ui.settingsHeading": "Settings",
      "ui.settingsDesc": "Choose where to save your images and videos.",
      "ui.folderUnset": "No folder selected",
      "ui.folderNeedsPerm": "Write permission needed",
      "ui.folderSavedHint": "Local folder · Remembered",
      "ui.folderHint": "Local folder",
      "ui.changeFolderBtn": "Change folder…",
      "ui.chooseFolderEllipsis": "Choose folder…",
      "ui.grantWriteBtn": "Grant write access",
      "ui.langHeading": "Language",
      "ui.langDesc": "Follow browser language automatically or override manually.",
      "ui.langOptionAuto": "Auto",
      "ui.langOptionVi": "Tiếng Việt",
      "ui.langOptionEn": "English",
      "ui.contactHeading": "Feedback & Contact",
      "ui.contactDesc": "Suggest new features, report bugs, or join the Benb Labs community.",
      "ui.contactFeatureBtn": "Request a feature ↗",
      "ui.contactBugBtn": "Report a bug ↗",
      "ui.copyLabel": "Copy {label}: {handle}",
      "ui.copyTitle": "Copy {handle}",
      "ui.copiedTitle": "Copied {handle}",
      "ui.copyDiag": "Copy version info",
      "ui.copiedDiag": "Copied ✓",

      // Mini / Progress controls
      "ui.progressAria": "Media save progress",
      "ui.saveFolderBtn": "Save folder",
      "ui.stopping": "Stopping…",
      "ui.stopAfterCurrent": "Stop after current file",
      "ui.resumeQueued": "Resume queued files",
      "ui.closeQueue": "Close queue",

      // Tips & CoachMark
      "ui.tipsHeading": "Tips",
      "ui.tipsAutoShow": "Auto tips",
      "ui.tipShowMe": "Show me",
      "ui.tipPrevAria": "Previous tip",
      "ui.tipNextAria": "Next tip",
      "ui.tipDone": "Done",
      "ui.tipNext": "Next",
      "ui.tipGenericSection": "Tip",
      "ui.shortcutOpenClose": "open / close",
      "ui.shortcutTips": "tips",
      "ui.shortcutCollapse": "collapse",
      "ui.shortcutSwitch": "switch tips",
      "coach.onboardEyebrow": "Quick start",
      "coach.onboardTitle": "New FlowZero Dock",
      "coach.onboardBody": "Tucked neatly at the screen edge — click or press Alt+B to open, drag vertically or across to the opposite edge.",
      "coach.onboardAction": "View tips",
      "coach.moreAria": "Tip options",
      "coach.viewAll": "View all tips",
      "coach.turnOffAuto": "Turn off auto tips",
      "coach.gotIt": "Got it",

      "tips.sec.basics": "Basics",
      "tips.sec.download": "Downloads",
      "tips.sec.batch": "Batch",
      "tips.sec.privacy": "Privacy",

      "tips.edgeHandle.label": "Edge Dock & Alt+B",
      "tips.edgeHandle.title": "Floating edge handle & Alt+B shortcut",
      "tips.edgeHandle.body": "Click the edge pill or press Alt+B to toggle FlowZero. Drag along the edge or across the screen to dock on the left or right without covering Flow.",
      "tips.edgeHandle.action": "Try pinning panel",

      "tips.pinResize.label": "Pin & expand",
      "tips.pinResize.title": "Pin panel & switch between 2 fixed sizes",
      "tips.pinResize.body": "Click Expand in the header to center a large workspace over Flow, or shrink back to compact mode. Pin keeps it open; drag the header in compact mode to move it.",
      "tips.pinResize.action": "Pin panel now",

      "tips.quickDownload.label": "Card quick-save",
      "tips.quickDownload.title": "1-click watermark removal on every card",
      "tips.quickDownload.body": "Hover the top-right corner of any Flow card for the Liquid Glass download button with 1K / 2K image options (or 720p video). Watermarks and C2PA metadata are removed automatically.",
      "tips.quickDownload.action": "Open batch download",

      "tips.pageSelect.label": "Select on Flow",
      "tips.pageSelect.title": "Multi-select right on the Flow project grid",
      "tips.pageSelect.body": "Click Select next to the project title to pick multiple images or videos directly on Flow. Once 2+ items are selected, a quick 1K/2K batch button appears right beside it.",
      "tips.pageSelect.action": "Toggle Select mode",

      "tips.folderSave.label": "Direct folder save",
      "tips.folderSave.title": "Save up to 20 files straight to a folder",
      "tips.folderSave.body": "Pick a local folder in Settings once so batch downloads write straight to disk without per-file Save As dialogs. Folder access is remembered across sessions.",
      "tips.folderSave.action": "Choose folder",

      "tips.sourceFilter.label": "Filter & auto-skip",
      "tips.sourceFilter.title": "Separate Flow vs Uploaded & skip errors",
      "tips.sourceFilter.body": "Filter generated Flow items (1K / 2K) from Uploaded images (kept Original). Stop safely after the current file anytime, while failed items skip automatically.",
      "tips.sourceFilter.action": "Open batch download",

      "tips.cleanLocal.label": "Local & C2PA strip",
      "tips.cleanLocal.title": "100% local watermark & C2PA removal",
      "tips.cleanLocal.body": "1K/2K images and 720p videos are decoded, cleaned, and re-packaged locally inside your browser — stripping C2PA/EXIF metadata without uploading files anywhere.",
      "tips.cleanLocal.action": "Got it"
    }
  };

  function detectLocale(raw) {
    let hint = typeof raw === "string" ? raw : "";
    if (!hint) {
      try {
        if (typeof globalThis.chrome?.i18n?.getUILanguage === "function") {
          hint = globalThis.chrome.i18n.getUILanguage();
        }
      } catch {}
    }
    if (!hint && typeof window !== "undefined") {
      hint = globalThis.navigator?.language || "";
    }
    if (!hint) return "vi";
    return String(hint).trim().toLowerCase().startsWith("vi") ? "vi" : "en";
  }

  function resolveLocale(pref, uiLang) {
    if (pref === "vi" || pref === "en") return pref;
    return detectLocale(uiLang);
  }

  let preference = "auto";
  const listeners = new Set();

  function notify() {
    const lang = getLocale();
    for (const fn of listeners) {
      try { fn(lang, preference); } catch {}
    }
  }

  function getPreference() {
    return preference;
  }

  function getLocale() {
    return resolveLocale(preference);
  }

  function setPreference(next, persist = true) {
    const normalized = VALID_PREFS.has(next) ? next : "auto";
    const changed = normalized !== preference;
    preference = normalized;
    if (persist) {
      try {
        globalThis.chrome?.storage?.local?.set?.({ [STORAGE_KEY]: normalized });
      } catch {}
    }
    if (changed) notify();
    return preference;
  }

  function t(key, vars, langOverride) {
    const lang = langOverride === "vi" || langOverride === "en" ? langOverride : getLocale();
    const dict = MESSAGES[lang] || MESSAGES.vi;
    let template = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (Object.prototype.hasOwnProperty.call(MESSAGES.vi, key) ? MESSAGES.vi[key] : key);
    if (vars && typeof vars === "object") {
      template = String(template).replace(/\{(\w+)\}/g, (_, k) => (
        Object.prototype.hasOwnProperty.call(vars, k) && vars[k] != null ? String(vars[k]) : ""
      ));
    }
    return template;
  }

  function onChange(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  try {
    globalThis.chrome?.storage?.local?.get?.([STORAGE_KEY], (res) => {
      const stored = VALID_PREFS.has(res?.[STORAGE_KEY]) ? res[STORAGE_KEY] : "auto";
      if (stored !== preference) {
        preference = stored;
        notify();
      }
    });
    globalThis.chrome?.storage?.onChanged?.addListener?.((changes, area) => {
      if (area !== "local" || !changes?.[STORAGE_KEY]) return;
      const next = VALID_PREFS.has(changes[STORAGE_KEY].newValue) ? changes[STORAGE_KEY].newValue : "auto";
      if (next !== preference) {
        preference = next;
        notify();
      }
    });
  } catch {}

  globalThis.FlowZeroI18n = {
    STORAGE_KEY,
    MESSAGES,
    detectLocale,
    resolveLocale,
    getPreference,
    getLocale,
    setPreference,
    t,
    onChange
  };
})();
