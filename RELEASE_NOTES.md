# FlowZero v1.5.0

Bản phát hành Chrome Web Store `v1.5.0` — nâng cấp toàn diện giao diện Liquid Glass, lưới media tỷ lệ gốc và trải nghiệm tải hàng loạt tối giản.

## Highlights

* **Liquid Glass UI & Edge Handle**: Thanh nắm mép đơn gọn (trái/phải, kéo thả vị trí) với hiệu ứng morph metaball liền mạch khi mở/thu gọn menu và pill tiến trình thu gọn liền cạnh mép.
* **Hai kích thước cố định**: Mặc định gọn (`400×640`) và phóng to căn giữa màn hình Flow (`82vw × 84vh`) qua nút mở rộng/thu gọn trên thanh tiêu đề, tự ghi nhớ giữa các phiên.
* **Lưới Bento Masonry tỷ lệ gốc**: Hiển thị toàn bộ ảnh/video đúng tỷ lệ gốc thay vì kéo giãn hay cắt khung, tối ưu tái sử dụng DOM cùng thanh lọc nguồn (`Tất cả` / `Trong Flow` / `Tải lên`) mượt với `transform` spring trên GPU.
* **Chất lượng & Xử lý cục bộ**: Xóa watermark ảnh (`1K` / `2K` cho ảnh Flow, `Gốc` cho ảnh tải lên) và video (`720p`) qua WebCodecs giữ nguyên âm thanh gốc, kèm loại bỏ metadata C2PA ngay trên trình duyệt.
* **Tải hàng loạt tự gọn & tự bỏ qua lỗi**: Tự động thu gọn menu khi bắt đầu tải; tự động bỏ qua file lỗi mà không làm gián đoạn hàng đợi và tự đóng hàng đợi kèm thông báo tóm tắt gọn sau khi xử lý xong.
* **Mẹo sử dụng & CoachMark**: Hướng dẫn từng bước theo ngữ cảnh và mẹo sử dụng hằng ngày.
* **Song ngữ Tiếng Việt & English (`_locales/` + chuyển tức thì)**: Tự động nhận diện ngôn ngữ trình duyệt (`Auto`), hoặc chuyển thủ công `Tiếng Việt` / `English` ngay trong **Cài đặt** và **Popup** (áp dụng ngay lập tức trên mọi tab Flow mà không cần tải lại).
* **Đề xuất tính năng & Liên hệ trực tiếp**: Card **Góp ý & Liên hệ** trong Cài đặt và liên kết nhanh ở footer/popup (điền sẵn phiên bản & trình duyệt khi mở GitHub Issue, kèm nút tham gia cộng đồng **Discord Benb Labs** và sao chép thông tin chẩn đoán).

## Requirements

```text
Google Chrome 116 or newer
Google Flow / flow.google.com / labs.google access
```

## Installation (Chrome Web Store / Unpacked)

1. Tải về từ Chrome Web Store hoặc giải nén `FlowZero-ChromeWebStore-v1.5.0.zip`.
2. Mở `chrome://extensions` trên Chrome và bật **Developer mode** (nếu cài bản unpacked).
3. Chọn **Load unpacked** và trỏ tới thư mục chứa `manifest.json`.
4. Mở hoặc reload Google Flow (`https://flow.google.com` hoặc `https://labs.google`).

## Privacy

Toàn bộ quá trình xóa watermark ảnh, video và ghi file vào thư mục máy được xử lý cục bộ trên trình duyệt của người dùng. FlowZero không tải media lên máy chủ bên thứ ba.

## Checksum

```text
FlowZero-ChromeWebStore-v1.5.0.zip
SHA256: 39F6F92D375047E88582F382D2A800381DEF65436B3F8965B0A3B81E1A251C0B
```
