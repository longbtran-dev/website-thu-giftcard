# Kiến Trúc Kỹ Thuật & Hướng Dẫn Mở Rộng (`ARCHITECTURE.md`)

## 1. Cấu trúc Thư mục
```text
e:\Website thu Giftcard\
├── index.html              # Giao diện trang chủ + Pop-up thông báo bắt buộc đọc & tích xác nhận
├── admin.html              # Giao diện trang Quản trị (/admin) chỉnh giá, trạng thái thu & nội dung Pop-up
├── admin.js                # Logic đăng nhập & chỉnh sửa dữ liệu của trang Quản trị (/admin)
├── styles.css              # Toàn bộ CSS: Dark Mode, font Quicksand, Pop-up bắt buộc, SVG icons, và trình duyệt giả lập
├── data.json               # Nguồn dữ liệu JSON động chính thức (được đọc/ghi bởi /api/config)
├── config.js               # Bản fallback đồng bộ tức thì cho trình duyệt khi mới tải trang
├── app.js                  # Engine trình phát mô phỏng bằng code + Pop-up đầu trang + đồng bộ live /api/config
├── api/
│   ├── config.js           # API: GET dữ liệu mới nhất & POST xác thực ADMIN_PASSWORD lưu bảng giá
│   └── proofs.js           # API: GET phân trang ảnh giao dịch & POST tải lên hàng loạt (.webp) / xóa / cài bộ đếm
├── vercel.json             # Cấu hình rewrite /admin -> /admin.html và đường dẫn chia sẻ /:slug -> /index.html
├── server.js               # Production & Local HTTP Server (phục vụ allowlist tĩnh, /proofs/*, /healthz sau Caddy)
├── assets/                 # Bộ logo thương hiệu (logo-*.png), ảnh thẻ mô phỏng gốc & bộ font Quicksand (.woff2)
├── tests/                  # Kiểm thử luồng đọc và lưu cấu hình bằng node --test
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
     2. `Overwatch Digital Code—1000 Coins` (`10,000 pts`)
     3. `Roblox Digital Card` (`13,400 pts` — đã lược bỏ hậu tố `400 Robux`)
     4. `₫100000 Grabmart eGift Card` (`5,460 pts`)
5. **Component QR Bank Mẫu & Ảnh Bằng Chứng Demo trong Chat (`renderSampleQrCard`, `renderRobloxDemoProofImages`)**:
   - `renderSampleQrCard()` vẽ trực tiếp bằng SVG sắc nét một thẻ ảnh QR ngân hàng mẫu kèm nhãn nổi bật **`QR BANK CỦA BẠN`** ngay trên ảnh.
   - `renderRobloxDemoProofImages()` hiển thị trực tiếp **2 thẻ ảnh chụp màn hình thu nhỏ (Demo Screenshots)** cạnh nhau ngay trong khung chat của Roblox (`Ảnh 1: Order detail (Web MS)` và `Ảnh 2: Email Microsoft`) để khách hình dung trực quan tấm ảnh cần gửi trông như thế nào.
6. **Cơ chế Pop-up Đầu Trang Mượt Tuyệt Đối (`#entry-notice-modal` & `isModalBlocking`)**:
   - CSS loại bỏ hoàn toàn `backdrop-filter: blur()` trên lớp phủ toàn màn hình (thay bằng nền đặc `rgba(5, 9, 18, 0.93)` kết hợp `contain: layout style paint` và `will-change: transform, opacity`), đồng thời tạm dừng các keyframe nền khi `body.modal-locked` đang bật.
   - Khi mới mở trang, `isModalBlocking` được gán `true` ngay trước `renderPlayerState()` để ngăn các `setTimeout` cuộn trang / di chuyển chuột của Bước 1 chạy ngầm phía sau Pop-up. Chỉ khi khách tích ô xác nhận và bấm nút đóng Pop-up, `setScene(0)` mới kích hoạt ở `requestAnimationFrame` kế tiếp.
   - Tích hợp **WCAG Focus Trap** khóa phím `Tab` bên trong Pop-up khi đang mở, kèm viền `:focus-visible` rõ nét và tự động preload bộ ảnh mô phỏng sau khi đóng Pop-up.
7. **Đồng bộ bảng giá, trạng thái và hướng dẫn gửi**
   - `syncLiveConfig()` dùng `AbortController` với thời hạn 4 giây khi mở trang và khi quay lại tab. Nếu API trả `local-fallback`, giao diện giữ dữ liệu hiện có để bảng giá và trạng thái đã tải từ GitHub không bị lùi về bản triển khai cũ.
   - `isCardBuying()` kết hợp trạng thái toàn shop và trạng thái từng thẻ. Thẻ tạm ngưng hiển thị nhãn `.status-badge.paused` tinh gọn kiểu Linear, đồng thời bật thanh thông báo ngữ cảnh `#stage-paused-card-banner` (có nút nhảy sang thẻ đang mở thu) hoặc `#shop-empty-state` khi toàn bộ hạng mục tạm ngưng. Khu vực `#send-checklist` hiển thị cùng trạng thái và chỉ mở lối sang Zalo hoặc Facebook cho thẻ đang thu.
   - Hệ thống chuyển động kiểu Linear / Magic UI / Motion tối ưu **Zero-lag 120fps** trong `styles.css` & `app.js`:
     - **Cập nhật DOM tại chỗ (In-place State Updates):** `renderPricingCards()` chỉ khởi tạo DOM 1 lần khi tải trang hoặc khi cấu hình `/api/config` thay đổi; thao tác đổi thẻ (`selectCard` / `updateActiveCardSelectionUI`) và đổi bước (`setScene` / `renderSceneTabs`) chỉ cập nhật class `.active` / `.done` / `aria-selected` trên các nút sẵn có mà không xóa trắng `innerHTML`, tránh giải mã lại ảnh thumbnail và giữ nguyên phần tử thanh trượt để lướt liên tục từ vị trí cũ sang vị trí mới.
     - **Đọc Layout trước khi ghi DOM & GPU Compositor Animations:** Đọc kích thước `offsetWidth`/`offsetLeft` của tab đích trước khi sửa `innerHTML` sân khấu để triệt tiêu hoàn toàn hiện tượng Forced Synchronous Reflow; dùng `Element.animate()` (Web Animations API) thuần `opacity` + `translate3d` (tự hủy animation cũ khi bấm liên tiếp, không dùng `document.startViewTransition()` hay `filter: blur()` gây nghẽn khung hình); tiết lưu `bindSpotlight()` qua `requestAnimationFrame`; thu hẹp biến `--active-brand` vào `#player-section`; và xoay viền `.card-border-beam::before` bằng GPU `transform: rotate(360deg)` (tạm dừng trên các thẻ không chọn). Trước khi JS hydrate (và khi tải cấu hình trên `/admin`), lưới thẻ hiển thị khung `Skeleton Shimmer` mượt mà.
   - `renderSendChecklist()` dùng dòng đầu của `mustSend` cho link hoặc mã thẻ và dòng thứ hai cho bằng chứng Roblox (hiển thị dạng hộp nhấn `.send-card-proof`), dựng thành các thẻ bước đánh số `.send-step-row` (`1`, `2`, `3`) theo chế độ khách đang chọn. Trên giao diện Mobile/Tablet (`<= 1024px`), thứ tự dọc bên dưới thanh các bước `#scene-tabs` được xếp theo đúng mạch xem: `stage` (`#stage-container-box`) → `checklist` (`#send-checklist`) → `cautions` (`.rule-card-dont`). Bước mô phỏng cuối minh họa giao dịch lần đầu và có đường dẫn đến danh sách cần gửi.
   - `IntersectionObserver` trong `initGlobalInfo()` theo dõi `.hero-header` để tự động bật/tắt trạng thái `.is-scrolled` trên `#top-status-bar` (hiển thị cụm nút liên hệ nhanh `#top-sticky-contacts` mà không cần lắng nghe sự kiện `scroll`). Thanh các bước `#scene-tabs` giữ cố định 1 hàng ngang (`flex-wrap: nowrap`) và tự căn giữa bước đang xem khi màn hình hẹp.
   - `buildDirectChatSendScene()` và `.chat-bubble` dùng `word-break: normal; overflow-wrap: anywhere` kết hợp `.chat-ub-link` (in đậm đường dẫn UrBox) và `.chat-nowrap` để đường dẫn dài không tràn khung trên điện thoại nhưng các cụm từ tiếng Việt (*đều được*, *Chỉ cung cấp ở lần đầu*) không bao giờ bị ngắt gãy nửa chữ.
   - Văn bản cấu hình đưa vào HTML động đi qua `escapeHtml()`. Trình phát tiếp tục hỗ trợ phím `←` / `→` / `Space` và vuốt ngang.
   - **Định tuyến Link Hướng Dẫn Riêng & Cửa Sổ Pop-up Hướng Dẫn Theo Thẻ (`vercel.json`, `server.js`, `app.js`, `admin.js`, `#guide-modal`):**
     - Toàn bộ khung trình phát `#player-section` (`#code-player-box`, `#stage-container-box`, `#send-checklist`, `#format-checker-box`, `.rule-card-dont`) được đặt gọn bên trong cửa sổ Modal chuyên biệt `#guide-modal` (rộng `1320px` 2 cột trên PC, full-screen sheet mượt như App trên Mobile). Khi `#guide-modal` đóng (`isGuideModalOpen === false`), `startAutoLoop()` và `scene.play()` nghỉ ngơi hoàn toàn (`0%` tải nền), giúp trang chủ tinh gọn theo mạch `01 Bảng giá & Rate/điểm` → `02 Lịch sử chuyển khoản` → `03 Giải đáp nhanh` → `04 Tiện ích cày điểm`.
     - Bấm nút `.watch-guide-btn` (*Xem hướng dẫn & Kiểm tra mã*) trên bất kỳ thẻ `.price-card` nào (hoặc bấm `#best-rate-callout`) sẽ gọi `openGuideModal(index)`, mở `#guide-modal` rồi mới đo kích thước `syncQuickTabPill()` / `syncCustomerModePill()` / `renderPlayerState(true)` trong `requestAnimationFrame` kế tiếp để tọa độ con trỏ chuột `getBoundingClientRect()` chính xác tuyệt đối; hỗ trợ đóng bằng nút `Đóng ✕`, phím `Esc`, click vùng tối ngoài hộp và giữ tiêu điểm bàn phím (WCAG Focus Trap).
     - `vercel.json` và `server.js` chuyển hướng dấu gạch chéo cuối (`/:slug/` → `/:slug`) và rewrite các đường dẫn đơn cấp không có phần mở rộng (`/:slug([^/.]+)`, trừ `/admin`) về `/index.html`. Khi khách vào từ link hướng dẫn riêng (`/jollibee`, `/grabmart`, `/overwatch`, `/roblox` hoặc `?card=`), ngay sau khi tích xác nhận đóng `#entry-notice-modal`, trang tự động gọi `openGuideModal(activeCardIndex)` mở thẳng cửa sổ hướng dẫn của thẻ đó (và tự trả URL sạch về `/` khi đóng cửa sổ).
     - Nút `#copy-guide-link-btn` trên thanh đầu trình phát và nút `[data-copy-guide]` trong `/admin` tạo link sạch `${origin}/${card.id}` để chủ shop sao chép 1 chạm; kèm bộ Logo Tab Trình Duyệt riêng (`assets/favicon.svg` vector & `assets/favicon.png` `128×128` RGBA nền trong suốt với hình thẻ Voucher khuyết cạnh + dấu tích `V` xác thực, gắn `?v=20261208` và rewrite `/favicon.ico` → `/assets/favicon.png`) đồng bộ trực tiếp vào huy hiệu `THUVOUCHER.VN` trên ảnh bìa Open Graph `1200×630` (`assets/og-banner.png` — kết xuất `2x Retina`, khai báo qua `https://thuvoucher.vn/assets/og-banner.png?v=20261208v5`).
   - **Số Điểm Đổi (`tier.points`), Tự Động Tính `Rate đ/điểm`, Bộ Tính Nhanh Tổng Tiền Gộp 4 Ô, Tự Cuộn Thông Minh & Spotlight Tutorial (`app.js`, `index.html`, `styles.css`):**
     - `computeTierRate()` và `formatRatePerPoint()` tự động chia `buyPrice / points` theo thời gian thực cho từng mệnh giá trên thẻ bảng giá, tự tìm mệnh giá đang mở thu có tỷ giá `VNĐ / điểm` cao nhất để gắn nhãn xanh ngọc `.tier-rate-badge.is-best` và hiển thị nút gợi ý `#best-rate-callout` trên đầu mục Bảng giá.
     - `renderPayoutCalculator()` dựng 4 khung `.calc-brand-card` tương ứng 4 thương hiệu; trong mỗi khung hiển thị danh sách hàng `.calc-tier-line` theo các mệnh giá kèm điểm đổi & `rate đ/điểm`, tự động khóa các thẻ đang tạm ngưng và cộng dồn đồng thời tổng tiền VNĐ, tổng điểm Microsoft Rewards cần đổi cùng tỷ giá trung bình theo thời gian thực (`calcQuantities`).
     - `startOnboardingTour()` điều khiển lớp phủ khoanh sáng 4 bước (`#onboarding-tour`: 1. Bảng giá & Nút mở hướng dẫn → 2. Mở bảng tính nhanh tổng tiền & tổng điểm [`autoExpandCalc: true`] → 3. Cửa sổ Pop-up Mô phỏng & Ô kiểm tra mã [`autoOpenGuidePreview: true` — tự mở mẫu `#guide-modal` rồi tự đóng lại khi sang bước sau] → 4. Nút Zalo/Facebook), bám theo phần tử đích qua `requestAnimationFrame` khi cuộn/đổi cỡ màn hình, lưu khóa `giftcard_ui_tour_seen_v2` để chỉ tự bật cho khách mới lần đầu (không ảnh hưởng tới Pop-up nội quy luôn bắt buộc mở mỗi lần tải trang) và cho phép bật lại qua nút `#start-tour-btn`.
     - `evaluateVoucherFormat()` kiểm tra cục bộ ngay trên trình duyệt theo đúng cấu trúc thực tế của cả 4 loại thẻ: đường dẫn UrBox chuẩn `https://urbox.vn/nhan-qua/<32 ký tự hex 0-9a-f>.html`, mã Jollibee chuẩn `UB(50|100|200|300|500)K` + đúng `7` ký tự hệ thập lục phân `0-9/A-F`, đường dẫn GrabMart chuẩn `https://wogi.gifts/redeem/<token Base64URL ~64 ký tự>/activate`, mã **Overwatch Coins** chuẩn đúng `5` cụm theo cấu trúc **`4-4-5-4-4`** (`[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{5}-[A-Z0-9]{4}-[A-Z0-9]{4}`, tổng 25 ký tự cả dấu `-`), và mã **PIN Roblox** chuẩn `3` cụm `5-5-5` (tự cảnh báo nếu dán nhầm mã Roblox sang mục Overwatch hoặc ngược lại, thiếu ký tự ở cụm giữa, mất dấu gạch ngang, hoặc dán nhầm link `rewards.bing.com` / `shopmygiftcards.com`); đồng thời tự lọc ký tự ẩn/dấu gạch ngang Unicode và hỗ trợ dán nhiều dòng từ Excel/Sheet.
   - **Mẫu Trạng Thái 1 Chạm, Nhập Giá Nhanh & Giữ Phiên `sessionStorage` Trên `/admin` (`admin.html`, `admin.js`):**
     - Các nút `[data-preset-buying]` điền nhanh câu thông báo chuẩn lên thanh trạng thái toàn shop và bật cờ `isDirty`.
     - `normalizeAdminVndPrice()` tự động chuẩn hóa số gõ nhanh (`72000`, `72k`, `72.5k`) thành định dạng `72.000đ` khi rời ô nhập hoặc khi nhấn Lưu; `parseAdminPoints()` chuẩn hóa ô số điểm đổi (`5460`, `5.460`, `16.75k` → `16750`) và cập nhật tức thì nhãn `.tier-live-rate` (`Rate: XX,XXđ/điểm`); cụm nút `[data-delta-card]` (`−5k`, `−1k`, `+1k`, `+5k`) tăng/giảm trực tiếp mệnh giá và tính lại rate tại chỗ.
     - Mật khẩu quản trị sau khi xác thực qua `/api/config` được lưu tạm trong `sessionStorage` (`giftcard_admin_session_pwd_v1`) để tự khôi phục phiên khi F5 tab và tự xóa sạch khi nhấn **Đăng xuất** hoặc khi mật khẩu hết hiệu lực (`401`).
   - **Kho Ảnh Bằng Chứng Giao Dịch, Smart Auto-Blur, Sửa Bill Đã Đăng & Phân Trang 1.000+ Ảnh (`api/proofs.js`, `server.js`, `admin.html`, `admin.js`, `index.html`, `app.js`):**
     - **Lưu trữ bền vững tách rời Git (`PROOFS_DIR`):** Mặc định ghi vào `proofs-data/` (gitignored ở local) và trên VPS `thuvoucher.vn` gắn volume độc lập `/opt/thuvoucher-data/proofs:/app/proofs-data`, đảm bảo cập nhật code `git pull` không bao giờ làm mất kho ảnh đã đăng. `api/proofs.js` kiểm tra magic-bytes thực tế của `webp`/`jpg`/`png`, lưu đệm chỉ mục trong RAM theo `mtimeMs` và phục vụ tệp `/proofs/prf_...` với `Cache-Control: public, max-age=31536000, immutable`.
     - **Chỉnh sửa trực tiếp ảnh đã đăng (`action: "update_item"` & `action: "update_category"` trong `api/proofs.js`, `admin.js`):** Mỗi thẻ bill đã đăng trong `#proofs-published-grid` có sẵn menu `<select data-pub-cat-sel>` để đổi khu 1 chạm tại chỗ (cập nhật DOM tại chỗ khi đang xem tab `Tất cả`, hoặc tải lại danh sách khi đang lọc riêng 1 khu), thanh thao tác nổi `#proofs-bulk-action-bar` khi tích chọn nhiều ảnh, và hỗ trợ bấm trực tiếp vào ảnh (`[data-open-pub]` / `[data-edit-pub]`) mở `#proof-brush-modal` (`openBrushModalForPublishedItem` + `loadReplacementFileIntoBrushModal`). Khi chủ shop quẹt cọ che thêm hoặc chọn tệp thay thế trên ảnh đã đăng, `action: "update_item"` ghi ra tên tệp mới `prf_<timestamp>_<rand>.webp`, giữ nguyên `id` và thứ tự hiển thị trong `proofs.json` đồng thời xóa tệp cũ trên đĩa để vượt qua cache `immutable` của trình duyệt ngay lập tức.
     - **Thuật toán `detectSmartAutoBlurRects()` & `applyRedactionRectsToRgba()` (`admin.js`):** Phân tích cấu trúc điểm ảnh trên `Uint8ClampedArray` (pixelate phá hủy chi tiết chữ/QR kết hợp Box Blur trượt `O(1)` hai chiều), tự động nhận diện 5 nhóm dữ liệu nhạy cảm của khách hàng (tiêu đề đoạn chat + thanh ghim media, cột avatar trái, bong bóng SĐT gạch chân, thẻ VietQR bên trái, vùng họ tên/STK người nhận bên dưới dòng tiền xanh trên Bill chuyển khoản bên phải và thanh nhắc sinh nhật cuối chat), kèm cửa sổ `<canvas>` hỗ trợ quẹt cọ làm mờ bổ sung, nén `WebP` (`~35KB/ảnh`) và đẩy theo lô 8 ảnh/lượt.
     - **Hiển thị phân khu theo loại thẻ & phân trang Zero-Lag trên trang chủ (`#proofs-section`, `#proofs-category-tabs` & `#proof-lightbox-modal`):** Tự động ẩn khi chưa có ảnh; khi có ảnh sẽ đánh số lại thứ tự các mục bên dưới (`03..06`), hiển thị các tab khu vực riêng (`all`, `jollibee`, `grabmart`, `overwatch`, `roblox`) kèm bộ đếm `categoryCounts`, tải `12 ảnh / lượt` qua `/api/proofs?page=&limit=12&category=`, tự tải tiếp khi cuộn gần cuối dải ngang hoặc trong chế độ Lightbox, hỗ trợ chuyển đổi dải ngang / lưới và đường dẫn tắt `/proofs` (`/bill`).
   - **Mục Tiện Ích Mã Nguồn Mở `Bing Auto Search` & Công Tắc Mở/Khóa Nút Từ `/admin` (`#reward-tool-section` trong `index.html`, `styles.css`, `app.js`, `admin.html`, `admin.js`):** Hiển thị thẻ giới thiệu 2 cột (có hiệu ứng `bindSpotlight`), nút `#top-tool-jump-btn` trên thanh đỉnh trang, nút `#copy-tool-github-btn` và định tuyến đường dẫn sạch `/tool` (hoặc `/bing-auto-search`, `?tool=1`, `#tool`). Hàm `syncRewardToolLockUI()` đồng bộ thời gian thực theo `config.rewardTool.isLocked` (chỉnh trực tiếp bằng cụm nút **Khóa các nút Mã nguồn Tool / Mở công khai các nút Mã nguồn** kèm ô `lockedMessage` trong `/admin`): khi khóa sẽ gỡ hoàn toàn `href` trên `#tool-repo-chip`, `#tool-github-repo-btn`, `#tool-download-zip-btn`, vô hiệu hóa `#copy-tool-github-btn`, hiển thị thanh `#tool-locked-banner` và gắn class `.is-compact-locked` thu gọn toàn khối thành 1 dải ngang mỏng gọn trên trang chủ.
   - **Mục Hỏi – Đáp Thu Gọn (`#faq-section` trong `index.html`, `styles.css`, `app.js`):** `initFaqAccordionEvents()` quản lý đóng/mở độc lập 4 thanh `.faq-item` với thuộc tính `aria-expanded` / `aria-controls` và chuyển động mượt `triggerSmoothEnter`.
8. **Chặn phím F12, tổ hợp DevTools & chuột phải Inspect (`app.js`, `admin.js`)**
   - `app.js` đăng ký sự kiện ở pha `capture` ngay trên cả `window` và `document` để chặn `F12`, `Ctrl+Shift+I/J/C/K`, `Cmd+Option+I/J/C/K/U`, `Ctrl+U`, `Ctrl+S`, kéo thả ảnh (`dragstart`) và menu chuột phải (`contextmenu` — ngoại trừ trên `INPUT`/`TEXTAREA` để khách vẫn chuột phải **Dán** mã vào ô kiểm tra được). Trang `/admin` cũng chặn `F12`, `Ctrl+Shift+I/J/C/K` và `Ctrl+U`.
9. **Lưu bảng giá và mốc cập nhật (`api/config.js`, `admin.js`)**
   - `GET /api/config` trả về `revision` khi đọc được cấu hình có thể chỉnh sửa. `POST` yêu cầu đúng `revision` để tránh ghi đè bản đã thay đổi kể từ lúc mở trang quản trị.
   - Trên Vercel, Git Data API ghi `data.json` và `config.js` trong cùng một commit rồi cập nhật ref của nhánh. Khi GitHub chặn ghi, API trả thông báo để kiểm tra quyền của `GITHUB_TOKEN` hoặc quy tắc nhánh. Trang quản trị giữ bản nháp khi lỗi lưu.
   - `lastUpdatedAt` dùng ISO UTC và chỉ đổi khi bảng giá hoặc mệnh giá đổi. Trang khách hiển thị theo `Asia/Ho_Chi_Minh`. Mốc ban đầu lấy từ commit `5b11556`, lần thêm mệnh giá Jollibee 200.000đ.

---

## 3. Hệ thống UI Icon Components (`UI_ICONS`)
- Được định nghĩa tập trung dưới dạng hàm/map SVG sạch sẽ (Lucide-style stroke icons + Zalo/Facebook vector icons) và dùng xuyên suốt trong `index.html` lẫn `app.js`.
- Khi thêm nút bấm, danh mục thẻ mới hoặc bước mới, luôn ưu tiên dùng SVG icon trong `UI_ICONS` hoặc ảnh thẻ trong `assets/` thay vì chèn ký tự emoji thô.

---

## 4. Hướng dẫn Thêm một Loại Voucher / Giftcard Mới (Dành cho AI hoặc Dev)
1. Thêm logo thương hiệu vuông vào `assets/logo-<ten-the>.png` (cho thẻ bảng giá / tab / `/admin`) và ảnh thẻ thực tế vào `assets/<ten-the>.png` (cho các bước mô phỏng trình duyệt).
2. Thêm thẻ vào `cards` của `data.json` và bản dự phòng `config.js`, gồm `id`, `name`, `shortName`, `image` (`assets/logo-<ten-the>.png`), `accentColor`, `badgeText`, `status`, `tiers` (gồm `label`, `points`, `buyPrice`, `note`), `mustSend` và `doNotSend`. Dòng đầu của `mustSend` mô tả link hoặc mã cần gửi. Đường dẫn chia sẻ `/<id>` sẽ tự động hoạt động cho thẻ mới mà không cần sửa `vercel.json`.
3. Mở `app.js`, bổ sung nhánh `if (card.id === "<ten-the>")` trong `getScenesForCard(card)` trả về mảng các bước `{ shortLabel, duration, caption, render, play }`. Bước cuối luôn dùng hàm `buildDirectChatSendScene(...)` để mô phỏng khung chat 3 tin nhắn chuẩn (`Link/Mã` → `09xxxxxxxx` → `QR BANK CỦA BẠN`, không có tin nhắn shop reply).
4. Cập nhật `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md` và `docs/CHANGELOG.md`.
