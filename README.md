<div align="center">

<img src="assets/icon128.png" alt="FlowZero" width="104" height="104" />

# FlowZero

### Google Flow Image & Video Watermark Remover

**Tiện ích Chrome giúp tải và xử lý watermark của ảnh/video từ Google Flow ngay trong trình duyệt.**

[![Release](https://img.shields.io/badge/Release-v1.5.0-22c55e?style=for-the-badge)](https://github.com/Benb251/flow-zero-extension/releases/tag/v1.5.0)
![Chrome](https://img.shields.io/badge/Chrome-116%2B-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-34A853?style=for-the-badge)
![Local Processing](https://img.shields.io/badge/Processing-Local-111827?style=for-the-badge)

[**🌐 Cài đặt trên Chrome Web Store**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)
&nbsp;•&nbsp;
[**⭐ Đánh giá FlowZero**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)
&nbsp;•&nbsp;
[**📦 GitHub Releases**](https://github.com/Benb251/flow-zero-extension/releases)

</div>

---

## ✨ Giới thiệu

**FlowZero** tích hợp trực tiếp vào giao diện **Google Flow (`flow.google.com`)**, cho phép chọn chất lượng và tải media với quy trình xử lý watermark tự động.

Ảnh và video được xử lý **cục bộ trong trình duyệt của người dùng**. FlowZero không cần máy chủ riêng để nhận và xử lý file media.

Phiên bản stable hiện tại của repository là **`v1.5.0`**.

## 🚀 Tính năng chính

- 🖼️ **Xử lý watermark ảnh** trực tiếp trong trình duyệt (`1K` / `2K` cho ảnh tạo trên Flow, `Gốc` cho ảnh tải lên) và loại bỏ metadata C2PA.
- 🎬 **Xử lý watermark video** bằng WebCodecs (`720p`) và giữ lại âm thanh gốc khi pipeline/codec hỗ trợ.
- 🧊 **Giao diện Liquid Glass & Edge Handle**: thanh nắm mép trái/phải có hiệu ứng mở/đóng liền khối, hai kích thước cố định (`400×640` gọn mặc định và phóng to `82vw × 84vh` căn giữa Flow) cùng nút quay lại đồng bộ giữa các trang.
- 📐 **Lưới Bento Masonry tỷ lệ gốc**: hiển thị ảnh đúng tỷ lệ gốc, lọc mượt theo `Tất cả / Trong Flow / Tải lên` và hỗ trợ chọn hàng loạt ngay trên Flow.
- 📦 **Tải hàng loạt vào thư mục máy**: tự thu gọn menu khi bắt đầu tải, tự động bỏ qua file lỗi để chạy tiếp không ngắt quãng và thông báo tóm tắt gọn khi hoàn tất.
- 💡 **Mẹo sử dụng & Đề xuất tính năng**: CoachMark hướng dẫn nhanh, mục **Góp ý & Liên hệ** điền sẵn thông tin phiên bản/trình duyệt và nút tham gia **Discord Benb Labs**.
- 🌐 **Hỗ trợ song ngữ Tiếng Việt & English**: Hỗ trợ `_locales/en` & `_locales/vi`, mặc định theo ngôn ngữ trình duyệt (`Auto`) và cho phép chuyển nóng `VI / EN` ngay trong Cài đặt hoặc Popup.
- 🛡️ Download interception được giới hạn vào luồng xuất phát từ **Google Flow**, tránh ảnh hưởng tới download trên website khác.
- ⚡ Ưu tiên direct transport cho video HTTP để tránh Base64 round-trip và các memory copy không cần thiết, hỗ trợ `blob:` và Data URL fallback khi cần.
- 🪟 Xử lý media nặng trong **Manifest V3 Offscreen Document**, route kết quả về đúng tab khởi tạo và không tự intercept file do FlowZero tạo ra.
- 🔌 Khi tắt extension, FlowZero chuyển sang trạng thái **passive** và giữ nguyên hành vi native của Google Flow.

## 📥 Cài đặt

### Cách 1 — Chrome Web Store

Cách khuyến nghị cho người dùng thông thường:

👉 [**Cài đặt FlowZero trên Chrome Web Store**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)

Sau khi cài đặt, mở hoặc reload Google Flow để FlowZero được inject vào giao diện.

### Cách 2 — Chạy trực tiếp từ source

Dành cho development hoặc kiểm thử:

```bash
git clone https://github.com/Benb251/flow-zero-extension.git
cd flow-zero-extension
```

Sau đó mở `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn thư mục repository.

## 🧭 Cách sử dụng

1. Mở **Google Flow**.
2. Tạo hoặc mở ảnh/video cần tải.
3. Di chuột vào media để hiện action **FlowZero**.
4. Chọn chất lượng phù hợp:
   - Ảnh: `1K`, `2K` (ảnh tạo trên Flow) hoặc `Gốc` (ảnh tải lên).
   - Video: `720p`.
5. FlowZero lấy media từ luồng download của Google Flow và xử lý watermark cục bộ.
6. File hoàn tất được lưu về máy thông qua Chrome Downloads.

## Tải nhanh trên thẻ

Nút icon tải xuống vuông 36px nền Liquid Glass đồng bộ với các nút Flow, tách lựa chọn theo loại media: ảnh tạo hoặc chưa rõ nguồn có menu **1K / 2K**, ảnh tải lên chỉ có **Gốc**, video có dropdown chỉ gồm **720p** khi rê chuột vào nút tải. Không gộp video vào menu ảnh. Khi Flow tái sử dụng thẻ hoặc dựng video sau hover, nút được cập nhật theo loại hiện tại. Mọi lựa chọn đi qua menu tải gốc của Flow; không dùng thumbnail làm file thay thế khi menu thất bại.

## FlowZero Bot

Thanh nắm **Edge Handle** Liquid Glass bám mép trái/phải của trang Flow (có thể kéo lên/xuống hoặc chuyển mép). Rê chuột hoặc bấm vào thanh nắm để mở trang chủ công cụ dạng lưới; chọn **Tải hàng loạt** để mở danh sách media. Các thẻ **Sắp có** mở form đề xuất tính năng điền sẵn. Khi bắt đầu tải xuống (một file hoặc hàng loạt), menu tự động thu gọn và hiển thị pill tiến trình gọn gắn liền cạnh thanh nắm; file gặp lỗi được tự động bỏ qua để hàng đợi chạy tiếp trơn tru và tự đóng kèm thông báo tóm tắt khi hoàn tất. Trang Tải hàng loạt giữ bộ lọc nguồn (`Tất cả / Trong Flow / Tải lên`), lưới bento masonry đúng tỷ lệ gốc, chất lượng `1K / 2K` (hoặc `Gốc` với ảnh tải lên) và nút **Lưu**. Nút **Chọn** ngay cạnh tên project bật/tắt dấu chọn trên thẻ media của Flow (mặc định ẩn, bỏ toàn bộ lựa chọn khi tắt). Nút **⚙ Cài đặt** chứa thư mục lưu và mục **Góp ý & Liên hệ**. Badge chỉ hiển thị số file đã chọn trước khi bắt đầu; trong lúc chạy, tiến độ hiển thị ngay trên pill tiến trình.

Khi bật **Chọn**, bấm vào vùng nội dung của thẻ ảnh hoặc video để chọn hoặc bỏ chọn; thẻ đã chọn có viền sáng và dấu tích tròn. Các nút thao tác riêng trên thẻ vẫn sử dụng bình thường. Có thể dùng Tab và Space hoặc Enter tại dấu chọn để thao tác bằng bàn phím. Tắt **Chọn** sẽ bỏ toàn bộ lựa chọn trên Flow và trong bot, đồng thời trả lại thao tác mở thẻ như bình thường.

Khi chọn từ hai media, icon **Tải xuống** xuất hiện bên phải nút Chọn với cổ nối Liquid Glass liền khối. Rê chuột để mở menu và bấm chất lượng để bắt đầu lưu ngay; chất lượng đồng bộ với bot. Ảnh tải lên luôn dùng bản gốc, video dùng 720p; nếu chỉ chọn một trong hai loại này, menu hiện Gốc hoặc 720p tương ứng. Có thể mở menu bằng bàn phím hoặc chạm. Nếu chưa chọn thư mục, chọn chất lượng sẽ mở Cài đặt để chọn trước; sau đó chọn chất lượng lại để tải. Nút tạm khóa khi lượt lưu đang chạy.

Khung menu dùng **2 kích thước cố định**: mặc định gọn `400×640`px và chế độ phóng to (`82vw × 84vh`) căn giữa màn hình Flow qua nút mở rộng/thu gọn trên thanh tiêu đề (trạng thái được ghi nhớ giữa các phiên). Trong mục media, lưới masonry tự chia số cột theo kích thước menu và giữ **đúng tỷ lệ gốc của từng ảnh** mà không kéo giãn hay cắt xén; chỉ lưới media cuộn, phần chọn chất lượng và nút Lưu được ghim ở đáy.

Edge Handle và menu tương tác mượt bằng hover, chạm hoặc bàn phím (`Escape` để thu gọn), tuân theo `prefers-reduced-motion` và dừng animation khi tab ẩn. Popup extension có công tắc bật/tắt, nút **Mở bot trên Flow** và liên kết **Góp ý · Liên hệ ↗**.

## Lưu hàng loạt vào thư mục

1. Reload extension trong `chrome://extensions`, rồi tải lại trang Google Flow.
2. Mở **bot FlowZero** và chọn **Tải hàng loạt**. Danh sách ảnh và thao tác lưu nằm trong trang công cụ này.
3. Trong **⚙ Cài đặt bot**, bấm **Chọn thư mục…**, rồi **Quay lại**. Lọc và chọn ảnh/video trong danh sách thumbnail (tối đa 20 file), chọn chất lượng ảnh.
4. Bấm **Lưu N file**. Quyền ghi được cấp khi chọn thư mục; FlowZero không mở Save As cho từng file dù Chrome bật hỏi vị trí tải xuống.

Thư mục được ghi nhớ bằng directory handle trong IndexedDB của trang Flow, dùng lại khi reload, mở project khác hoặc khởi động lại trình duyệt/máy trong cùng hồ sơ trình duyệt. Không lưu đường dẫn dạng text để giả lập quyền truy cập. Nếu quyền ghi hết hạn, tên thư mục vẫn được giữ: bấm **Cấp quyền lưu** trong Cài đặt hoặc **Cấp quyền và lưu** để cấp lại quyền cho chính thư mục đó, không chọn lại đường dẫn. Có thể đổi thư mục bất cứ lúc nào khi không đang ghi. Xóa dữ liệu trang Flow hoặc đổi hồ sơ trình duyệt sẽ cần chọn lại thư mục.

Giữ tab Flow đang mở; có thể thu gọn bot trong khi lưu. Không mở thêm tab tiện ích. File được xử lý và ghi lần lượt; tên trùng được thêm `(1)`, `(2)`… để giữ file đã có. Ảnh đã xử lý được lưu dưới dạng PNG, video ở 720p theo menu Flow. Chỉ file đã xác minh xử lý watermark mới được ghi.

Đóng/mở menu bot khi hàng đợi đang chạy không chuyển focus khỏi menu tải của Flow và không dừng ghi file. Nếu lỗi trước bước ghi, bấm **Khôi phục file đã xử lý** để lưu tiếp kết quả có sẵn. Tiện ích giữ xác nhận ghi thành công để khôi phục trạng thái sau reload mà không ghi trùng; lượt ghi bị gián đoạn chưa có xác nhận vẫn cần kiểm tra thư mục.

Nếu Flow tải trực tiếp khi bấm Download (thường gặp với ảnh đã tải lên), FlowZero xác nhận bằng sự kiện nhận file và hiển thị **Gốc (menu Flow)**; không chờ submenu không tồn tại và không gắn nhãn 2K cho file chưa chọn độ phân giải.

Với hàng đợi cũ bị lỗi **Native menu outcome uncertain** trước bước ghi file, mở bot, chọn lại thư mục rồi bấm **Khôi phục file đã xử lý**. FlowZero chỉ ghi kết quả đã xử lý khớp đúng batch/attempt còn lưu nội bộ; giữ nguyên các file hoàn tất và không bấm lại Download. Nếu không có kết quả khớp, kiểm tra thư mục và Chrome Downloads trước khi chọn lại riêng ảnh còn thiếu.

Bộ lọc gồm ba nút **Tất cả / Trong Flow / Tải lên**, sử dụng thanh segmented Liquid Glass trượt mượt bằng `transform` trên GPU. Danh sách media hiển thị theo lưới masonry giữ nguyên tỷ lệ gốc của từng ảnh. Mục **Tải lên** ẩn chọn độ phân giải và luôn yêu cầu bản gốc; trong mục **Tất cả**, từng ảnh upload cũng giữ bản gốc còn ảnh tạo dùng chất lượng đã chọn (`1K / 2K`). Phân nhóm dựa trên cấu trúc hotbar gốc của Flow đã quan sát: nút **Sử dụng lại câu lệnh** cho ảnh tạo, hotbar ảnh đầy đủ có Yêu thích/Tuỳ chọn khác nhưng không có nút này cho ảnh tải lên. Đây là nhận diện theo giao diện, không phải xác thực nguồn gốc bằng API. Thẻ chưa đủ thông tin chỉ xuất hiện trong **Tất cả**, với nhãn **Chưa rõ**. Không dùng tên file, alt ảnh hoặc cách tải trực tiếp làm bằng chứng. **Chọn tất cả** chỉ chọn nhóm hiện tại; đổi nhóm sẽ bỏ những lựa chọn ngoài nhóm để tránh tải nhầm.

Video được nhận diện ngay cả khi Flow chỉ dựng thumbnail trong `flow-video-tile`, chưa có thẻ `<video>` hoặc URL phát. Bot dùng hotbar video để phân nhóm, hiển thị nhãn **▶ 720p**, và tải qua menu Flow thay vì dùng thumbnail làm file video.

Danh sách ghi nhớ media đã xuất hiện trên trang, dùng ID/nguồn ổn định khi Flow dựng lại thẻ. Cuộn Flow rồi bấm **Cập nhật** để bổ sung. Đây chưa phải công cụ liệt kê toàn bộ project qua API. Chất lượng ảnh vẫn lấy từ menu native của Flow để tránh tải nhầm thumbnail.

Khi xử lý xong danh sách, các file lỗi sẽ được tự động bỏ qua để không gián đoạn hàng đợi, hàng đợi tự đóng và hiển thị thông báo tóm tắt kết quả; thư mục đã chọn vẫn được ghi nhớ. Nếu Flow hoặc tiện ích bị reload giữa chừng, thư mục đã nhớ sẽ được khôi phục; nếu trình duyệt yêu cầu, cấp lại quyền ghi trong **⚙ Cài đặt** rồi chạy lại lượt còn thiếu.

Kiểm thử tích hợp: `node scripts/qa-batch-folder.mjs` khi có Playwright, hoặc đặt `FLOWZERO_PLAYWRIGHT_MODULE` tới `playwright/index.mjs` đã cài. Bài kiểm thử chạy extension MV3 trên trang Flow giả lập, dùng bộ xử lý watermark thật và thư mục OPFS thật; hộp thoại chọn thư mục được thay thế chỉ trong isolated world của trình duyệt kiểm thử. Bài kiểm thử xác nhận không mở tab lưu riêng và kiểm tra ghi file qua nhiều chunk.

## 🔮 Roadmap

Các hạng mục dưới đây đang ở trạng thái **research / benchmark / planned**. Chúng chưa được xem là capability production cho tới khi vượt qua validation và release gate.

- 🧠 **Watermark Detector thế hệ mới** — tăng độ bền khi logo thay đổi vị trí, kích thước hoặc độ tương phản.
- 🪄 **Nâng cấp chất lượng phục hồi ảnh** — tập trung bảo toàn texture, tóc, foliage, chữ và line-art tốt hơn sau khi xử lý.
- 🎯 **Hybrid Watermark Removal** — kết hợp detection confidence, reverse-alpha reconstruction và fallback có kiểm soát thay vì dùng một repair strategy cho mọi ảnh.
- 🛟 **Failure-safe Download** — giữ/resume file gốc khi không phát hiện watermark hoặc processing không đạt quality gate, chỉ thay thế download khi kết quả cleaned được xác nhận.
- 🎬 **Video watermark detection** — nghiên cứu pre-detection để tránh chỉnh sửa ROI không cần thiết trên video không có watermark.
- 🧪 **Fixture-based regression benchmark** — mở rộng test từ helper/unit sang bộ ảnh Flow thật và hard-negative cases để giảm false-positive.

## 🧠 Kiến trúc xử lý

```mermaid
flowchart LR
    A[Google Flow UI] --> B[MAIN Interceptor]
    B --> C[Content Script]
    C --> D[MV3 Service Worker]
    D --> E[Offscreen Document]
    E --> F{Media type}
    F -->|Image| G[Local Image Processor]
    F -->|Video| H[WebCodecs + Mediabunny]
    G --> I[Chrome Downloads]
    H --> I
```

### Các thành phần chính

| Thành phần | Vai trò |
|---|---|
| `scripts/content.js` | Flow UI integration, quality menu, automation và user feedback |
| `scripts/interceptor.js` | MAIN-world interception và quan sát native Flow download/tier signals |
| `scripts/background.js` | Validation, orchestration, Offscreen lifecycle và Chrome Downloads boundary |
| `scripts/offscreen.js` | DOM/media execution context cho image/video processing |
| `lib/LocalGeminiWatermarkRemover.js` | Pipeline xử lý watermark ảnh |
| `lib/VideoWatermarkRemover.js` | Decode → process → encode → mux video |
| `lib/flowzero-utils.js` | URL/media/filename validation và helper dùng chung |

## 🔒 Privacy & Security

FlowZero được thiết kế theo hướng **local-first**:

- Media không được upload lên máy chủ xử lý riêng của FlowZero.
- Quá trình xử lý watermark diễn ra trong browser/offscreen context trên máy người dùng.
- Remote media phải vượt qua trusted-source validation trước khi đi vào processing pipeline.
- Host permissions được giới hạn cho Google Flow và các domain media Google cần thiết.
- Extension không yêu cầu tài khoản FlowZero riêng.
- Khi extension OFF, FlowZero không được can thiệp vào native download behavior.

> FlowZero vẫn cần tải media từ các endpoint Google mà Google Flow sử dụng để phục vụ chính file người dùng yêu cầu tải.

## 💻 Yêu cầu & tương thích

| Yêu cầu | Giá trị |
|---|---|
| Browser | Google Chrome **116+** |
| Extension platform | Manifest V3 |
| Website | Google Flow / `flow.google.com` |
| Video pipeline | WebCodecs |
| Recommended | Hardware acceleration bật |

Hiệu năng video có thể khác nhau tùy **codec, GPU, driver, hardware acceleration và RAM** của từng máy.

## 🐞 Feedback & báo lỗi

Nếu gặp lỗi, vui lòng cung cấp càng nhiều thông tin càng tốt:

```text
Chrome version:
OS:
CPU:
GPU:
RAM:
Hardware acceleration: ON/OFF
Media type: Image/Video
Resolution: 1K/2K/Original/720p
FlowZero version:
Console error:
Steps to reproduce:
```

Bạn có thể tạo issue tại [**GitHub Issues**](https://github.com/Benb251/flow-zero-extension/issues).

Nếu FlowZero hữu ích với bạn, một lượt đánh giá trên Chrome Web Store sẽ giúp dự án có thêm feedback để ưu tiên các bản cập nhật tiếp theo:

👉 [**⭐ Đánh giá FlowZero trên Chrome Web Store**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)

## 🛠️ Development

### Chạy test

Repository sử dụng Node.js built-in test runner:

```bash
npm test
```

### Build Chrome Web Store package

```bash
npm run package
```

### Cấu trúc repository

```text
flow-zero-extension/
├── assets/                 # Icons / extension assets
├── lib/                    # Media processing & shared utilities
├── popup/                  # Extension popup UI
├── scripts/                # Content, interceptor, background, offscreen
├── tests/                  # Regression tests
├── manifest.json           # Chrome MV3 manifest
├── package.json
└── README.md
```

## 📦 Release hiện tại

**Stable:** [`v1.5.1`](https://github.com/Benb251/flow-zero-extension/releases/tag/v1.5.1)

Release asset:

```text
FlowZero-ChromeWebStore-v1.5.1.zip
SHA256: 1BD37D86EAA3CA21E12BD1AB8B6D3E3F1268C5D3CB4ABA0D7D44B0640734405E
```

Xem toàn bộ lịch sử phát hành tại [**GitHub Releases**](https://github.com/Benb251/flow-zero-extension/releases).

## ⚠️ Disclaimer

FlowZero là dự án độc lập và **không liên kết, tài trợ hoặc được chứng thực bởi Google**.

Google, Google Chrome và Google Flow là nhãn hiệu/sản phẩm của chủ sở hữu tương ứng.

Hãy chỉ sử dụng FlowZero với nội dung mà bạn có quyền tải xuống, chỉnh sửa và sử dụng. Người dùng chịu trách nhiệm tuân thủ điều khoản dịch vụ và các quyền sở hữu trí tuệ áp dụng cho nội dung của mình.

---

<div align="center">

**FlowZero** — local-first media processing for Google Flow.

[**🌐 Chrome Web Store**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)
&nbsp;•&nbsp;
[**⭐ Đánh giá tiện ích**](https://chromewebstore.google.com/detail/flowzero-flow-watermark-r/odmhgbfkeficojickcohppoiiemgaiog?authuser=2&hl=vi)
&nbsp;•&nbsp;
[**🐞 Báo lỗi**](https://github.com/Benb251/flow-zero-extension/issues)

</div>
