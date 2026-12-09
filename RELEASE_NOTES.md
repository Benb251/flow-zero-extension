# FlowZero v1.5.1

Bản cập nhật sửa lỗi cho `v1.5.0` — xử lý triệt để xóa watermark **2K & tỷ lệ mới** trên Google Flow, khử sạch viền chữ V ở độ phân giải cao, hỗ trợ UI/batch cho các khung hình hẹp/dẹt cực đoan và cập nhật bộ icon Liquid Glass mới.

## What's Fixed in v1.5.1

* **Hỗ trợ toàn bộ tỷ lệ mới & cực đoan của Google Flow (`2:3`, `3:2`, `21:9`, `1:4`, `4:1`, `1:8`, `8:1`)**:
  * Ưu tiên `locateProportionalAnchor()` trước trên mọi kích thước ngoài bảng cố định để các chi tiết nền nhỏ không chặn nhầm trước khi bắt đúng logo tỷ lệ theo cạnh ngắn.
  * Nới phạm vi tinh chỉnh cuối (`±2px` kích thước, `±3px` tọa độ, trần `360px` phủ tới 4K) và hạ ngưỡng hỗ trợ kích thước nhỏ từ `24px` xuống `14px`.
* **Khử viền chữ V tối & vệt mảnh 1px trên ảnh 2K (`1:1`, `2:3`, `3:2`)**:
  * Nâng cấp `applyScaledRimRepair()` cho toàn bộ mask đã scale (`mw > 26 && mw !== 48`), tăng bán kính khử viền ở mức 2K (`mw >= 80`) và lọc nhiễu cạnh tương phản mạnh (`sHfMax < 16`).
  * Mở rộng khớp hạt ảnh nội vùng `applyScaledInteriorGrainMatch()` từ `85px` trở lên.
* **UI card, Batch Selection & Masonry trên thẻ hẹp/dẹt (`1:4`, `1:8`, `4:1`, `8:1`)**:
  * Nới điều kiện nhận thẻ media sang `Math.max(w, h) >= 80 && Math.min(w, h) >= 24`, chống tràn nút tải khỏi mép trái ở thẻ dọc hẹp và mở rộng clamp tỷ lệ lưới masonry `[0.20, 4.5]`.
* **Liquid Glass Icons**: Cập nhật bộ icon squircle Liquid Glass mới (`16/48/128px`).

## Highlights Carried from v1.5.0

* **Liquid Glass UI & Edge Handle**: Thanh nắm mép đơn gọn (trái/phải, kéo thả vị trí) với hiệu ứng morph metaball liền mạch khi mở/thu gọn menu và pill tiến trình thu gọn liền cạnh mép.
* **Hai kích thước cố định**: Mặc định gọn (`400×640`) và phóng to căn giữa màn hình Flow (`82vw × 84vh`).
* **Lưới Bento Masonry tỷ lệ gốc** & thanh lọc nguồn (`Tất cả` / `Trong Flow` / `Tải lên`).
* **Song ngữ Tiếng Việt & English (`Auto / VI / EN`)** chuyển tức thì + card **Góp ý & Liên hệ** (GitHub Issues & Discord **Benb Labs**).

## Installation (Chrome Web Store / Unpacked)

1. Tải về từ Chrome Web Store hoặc giải nén `FlowZero-ChromeWebStore-v1.5.1.zip`.
2. Mở `chrome://extensions` trên Chrome và bật **Developer mode** (nếu cài bản unpacked).
3. Chọn **Load unpacked** và trỏ tới thư mục chứa `manifest.json`.
4. Mở hoặc reload Google Flow (`https://flow.google.com` hoặc `https://labs.google`).

## Privacy

Toàn bộ quá trình xóa watermark ảnh, video và ghi file vào thư mục máy được xử lý cục bộ trên trình duyệt của người dùng. FlowZero không tải media lên máy chủ bên thứ ba.

## Checksum

```text
FlowZero-ChromeWebStore-v1.5.1.zip
SHA256: 1BD37D86EAA3CA21E12BD1AB8B6D3E3F1268C5D3CB4ABA0D7D44B0640734405E
```
