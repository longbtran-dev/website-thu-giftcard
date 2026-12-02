# Kiến Trúc Kỹ Thuật & Hướng Dẫn Mở Rộng (`ARCHITECTURE.md`)

## 1. Cấu trúc Thư mục
```text
e:\Website thu Giftcard\
├── index.html              # Giao diện trang chủ + Pop-up thông báo bắt buộc đọc & tích xác nhận
├── admin.html              # Giao diện trang Quản trị (/admin) đồng bộ theme sáng neo-brutalist
├── admin.js                # Logic đăng nhập & chỉnh sửa dữ liệu của trang Quản trị (/admin)
├── styles.css              # Design system editorial neo-brutalist (agent47shop), animations, Pop-up & layout
├── sim-browser.css         # Toàn bộ CSS riêng cho Trình duyệt giả lập (Edge/Chrome, MS Rewards, MERIT, UrBox, wogi.gifts, Gmail, Zalo)
├── data.json               # Nguồn dữ liệu JSON động chính thức (được đọc/ghi bởi /api/config)
├── config.js               # Bản fallback đồng bộ tức thì cho trình duyệt khi mới tải trang
├── app.js                  # Engine trình phát mô phỏng bằng code + Pop-up đầu trang + đồng bộ live /api/config
├── api/
│   └── config.js           # Vercel Serverless Function: GET dữ liệu mới nhất & POST xác thực ADMIN_PASSWORD lưu vào GitHub
├── vercel.json             # Cấu hình rewrite đường dẫn sạch /admin -> /admin.html trên Vercel
├── server.js               # Server Node.js chạy thử local (hỗ trợ đầy đủ /api/config và /admin tại localhost:3000)
├── assets/                 # Ảnh thẻ, logo & bộ font Quicksand (.woff2) tự host trực tiếp
├── AGENTS.md               # Hướng dẫn bắt buộc cho mọi AI Agent làm việc trên repo
├── README.md               # Tổng quan dự án & hướng dẫn cài biến môi trường Vercel
└── docs/
    ├── PROJECT_CONTEXT.md  # Ngữ cảnh nghiệp vụ & yêu cầu của chủ shop
    ├── ARCHITECTURE.md     # Tài liệu kiến trúc kỹ thuật này
    └── CHANGELOG.md        # Lịch sử cập nhật qua từng phiên
```

---

## 2. Cơ chế Hoạt động của Trình Phát Mô Phỏng Bằng Code (`app.js`)

Thay vì nhúng file video `.mp4` nặng và khó sửa khi quy trình đổi quà thay đổi, dự án dựng một **Simulated Browser & Cursor Choreography Engine** bằng HTML/CSS/JS thuần:

1. **Khung trình duyệt giả lập (`renderBrowserShell`)**:
   - Tạo thanh Tabs trình duyệt, thanh công cụ Back/Forward/Reload, thanh địa chỉ URL (`#sim-address-bar` hoặc `#sim-target-el` khi bước đó cần click vào thanh URL), vùng hiển thị trang web (`#sim-viewport`), thanh preview URL góc dưới bên trái (`#sim-url-preview` giống Edge/Chrome thật), khung ngắm & đèn flash chụp màn hình (`#sim-screenshot-frame`, `#sim-shutter-flash`), và lớp con trỏ chuột SVG (`#sim-cursor-layer`).
2. **Định vị con trỏ chuột tự động co giãn theo màn hình (`moveCursorToTarget`)**:
   - Mỗi cảnh (scene) đánh dấu phần tử cần tương tác bằng `id="sim-target-el"`.
   - Khi cảnh chạy, JS đo trực tiếp `getBoundingClientRect()` của `#sim-target-el` so với `#sim-browser-shell` để di chuyển con trỏ chuột SVG đến đúng tâm phần tử bất kể màn hình Desktop hay Mobile.
   - Nếu vị trí click nằm gần mép phải (`> 56%` chiều ngang) hoặc gần mép dưới (`> 78%` chiều dọc), class `.tag-left` và `.tag-up` tự động lật nhãn chú thích của con trỏ sang trái / lên trên để không bao giờ bị tràn khung.
3. **Quản lý vòng đời bất đồng bộ an toàn (`sceneRunId` & `scheduleStepAction`)**:
   - Mỗi lần chuyển thẻ hoặc chuyển bước, `sceneRunId` tăng lên 1 và toàn bộ `setTimeout` của cảnh cũ bị hủy sạch qua `clearSceneTimeouts()`, đảm bảo không bao giờ xảy ra xung đột hiệu ứng khi người dùng bấm chuyển tab liên tục.
4. **Danh sách `Order history` dùng chung (`renderOrderHistoryList`)**:
   - Hiển thị thống nhất thứ tự 4 đơn đổi thưởng có ảnh thật:
     1. `Jollibee Vietnam 100,000₫ eGift` (`5,460 pts`)
     2. `Overwatch Digital Code—1000 Coins` (`9,800 pts`)
     3. `Roblox Digital Card` (`13,400 pts` — đã lược bỏ hậu tố `400 Robux`)
     4. `₫100000 Grabmart eGift Card` (`5,850 pts`)
5. **Component QR Bank Mẫu & Ảnh Bằng Chứng Demo trong Chat (`renderSampleQrCard`, `renderRobloxDemoProofImages`)**:
   - `renderSampleQrCard()` vẽ trực tiếp bằng SVG sắc nét một thẻ ảnh QR ngân hàng mẫu kèm nhãn nổi bật **`QR BANK CỦA BẠN`** ngay trên ảnh.
   - `renderRobloxDemoProofImages()` hiển thị trực tiếp **2 thẻ ảnh chụp màn hình thu nhỏ (Demo Screenshots)** cạnh nhau ngay trong khung chat của Roblox (`Ảnh 1: Order detail (Web MS)` và `Ảnh 2: Email Microsoft`) để khách hình dung trực quan tấm ảnh cần gửi trông như thế nào.
6. **Cơ chế Pop-up Đầu Trang Mượt Tuyệt Đối (`#entry-notice-modal` & `isModalBlocking`)**:
   - CSS loại bỏ hoàn toàn `backdrop-filter: blur()` trên lớp phủ toàn màn hình (thay bằng nền đặc `rgba(5, 9, 18, 0.93)` kết hợp `contain: layout style paint` và `will-change: transform, opacity`), đồng thời tạm dừng các keyframe nền khi `body.modal-locked` đang bật.
   - Khi mới mở trang, `isModalBlocking` được gán `true` ngay trước `renderPlayerState()` để ngăn các `setTimeout` cuộn trang / di chuyển chuột của Bước 1 chạy ngầm phía sau Pop-up. Chỉ khi khách tích ô xác nhận và bấm nút đóng Pop-up, `setScene(0)` mới kích hoạt ở `requestAnimationFrame` kế tiếp.
   - Tích hợp **WCAG Focus Trap** khóa phím `Tab` bên trong Pop-up khi đang mở, kèm viền `:focus-visible` rõ nét và tự động preload bộ ảnh mô phỏng sau khi đóng Pop-up.
7. **Bảo mật, Khả năng Tiếp cận & Tương tác Nâng cao (`escapeHtml`, `syncLiveConfig`, Contextual CTA & Swipe/Keyboard)**:
   - Mọi dữ liệu văn bản động từ `config` / `/api/config` đều đi qua `escapeHtml()` để chặn hoàn toàn Stored XSS.
   - `api/config.js` cập nhật đồng thời cả `data.json` và `config.js` trong 1 commit nguyên tử qua GitHub Git Data API (có fallback Contents API) để loại bỏ hoàn toàn hiện tượng nháy giá cũ.
   - `syncLiveConfig()` dùng `AbortController` (`4000ms`), chỉ cập nhật bảng giá & cột lưu ý mà không làm gián đoạn cảnh mô phỏng khách đang xem, kết hợp `document.visibilitychange` tự đóng băng timer khi khách ẩn tab.
   - Trình phát hỗ trợ điều hướng bằng phím `←` / `→` / `Space` trên máy tính, vuốt ngang (`touchstart`/`touchend`) trên điện thoại, và tự động hiển thị thanh nút đôi **Mở Zalo / Mở Facebook gửi mã ngay** (`#stage-contextual-cta`) khi chạy tới bước cuối cùng.
8. **Hạn chế phím F12 trên trang chủ (`app.js`)**
   - `app.js` đăng ký sự kiện `keydown` ở pha capture trên `document` ngay khi tải và chỉ gọi `preventDefault()` với `F12`. Trình duyệt quyết định sự kiện nào có thể hủy. Trang `/admin` dùng `admin.js` riêng.

---

## 3. Hệ thống UI Icon Components (`UI_ICONS`)
- Được định nghĩa tập trung dưới dạng hàm/map SVG sạch sẽ (Lucide-style stroke icons + Zalo/Facebook vector icons) và dùng xuyên suốt trong `index.html` lẫn `app.js`.
- Khi thêm nút bấm, danh mục thẻ mới hoặc bước mới, luôn ưu tiên dùng SVG icon trong `UI_ICONS` hoặc ảnh thẻ trong `assets/` thay vì chèn ký tự emoji thô.

---

## 4. Hướng dẫn Thêm một Loại Voucher / Giftcard Mới (Dành cho AI hoặc Dev)
1. Thêm ảnh thẻ vào `assets/<ten-the>.png`.
2. Mở `config.js`, thêm 1 object mới vào mảng `window.SITE_CONFIG.cards` (gồm `id`, `name`, `shortName`, `image`, `accentColor`, `badgeText`, `status`, `tiers`, `mustSend`, `doNotSend`, `sendOrderPreview`).
3. Mở `app.js`, bổ sung nhánh `if (card.id === "<ten-the>")` trong `getScenesForCard(card)` trả về mảng các bước `{ shortLabel, duration, caption, render, play }`. Bước cuối luôn dùng hàm `buildDirectChatSendScene(...)` để mô phỏng khung chat 3 tin nhắn chuẩn (`Link/Mã` → `09xxxxxxxx` → `QR BANK CỦA BẠN`, không có tin nhắn shop reply).
4. Cập nhật ngay `docs/PROJECT_CONTEXT.md` và `docs/CHANGELOG.md`.
