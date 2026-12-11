# Nhật Ký Thay Đổi Dự Án (`CHANGELOG.md`)

## [2026-12-11] — Đăng Nhập `/admin` 1 Lần Cố Định, Xem Lịch Sử Truy Cập (IP & Thông Số Máy) & Đăng Xuất Khỏi Các Thiết Bị Khác
- **Đăng nhập 1 lần cố định trên thiết bị (`api/admin-auth.js`, `api/config.js`, `api/proofs.js`, `server.js`, `admin.js`):**
  - Cấp khóa phiên ngẫu nhiên 256-bit (`adm_...`) lưu cố định trong `localStorage` kèm `HttpOnly` cookie để các lần mở `/admin` sau tự động vào thẳng bảng quản trị (kể cả khi tắt trình duyệt hay khởi động lại máy), không lưu mật khẩu gốc trên trình duyệt, chỉ lưu bản băm `SHA-256` trong volume bền vững `proofs-data/admin-auth.json` và tự động hủy mọi phiên cũ nếu chủ shop đổi `ADMIN_PASSWORD`.
- **Quản lý các thiết bị đang giữ phiên & Đăng xuất mọi thiết bị khác trừ máy đang dùng (`admin.html`, `admin.js`, `api/admin-auth.js`, `tests/admin-auth.test.js`):**
  - Bổ sung mục **5. Bảo Mật Phiên Đăng Nhập & Lịch Sử Truy Cập** (kèm nút nhảy nhanh + huy hiệu cảnh báo trên thanh đỉnh trang): liệt kê toàn bộ thiết bị đang giữ phiên đăng nhập (đánh dấu rõ `● Thiết bị đang sử dụng`), hỗ trợ nút **`Đá đăng xuất`** từng máy lẻ và nút 1 chạm **`Đăng xuất khỏi các thiết bị khác (trừ máy này)`** (`action: "revoke_others"`).
- **Nhật ký lịch sử đăng nhập chi tiết IP & Thông số phần cứng (cả Thành công lẫn Sai mật khẩu):**
  - Ghi lại thời gian chuẩn giờ Việt Nam, địa chỉ IP thực chống giả mạo qua Reverse Proxy Caddy, cùng thông số máy đăng nhập (Hệ điều hành `Windows 11` / `iOS` / `Android` model, trình duyệt, loại thiết bị, độ phân giải màn hình, kiến trúc & số luồng CPU, RAM, múi giờ) cho cả lượt vào thành công lẫn các lượt dò sai mật khẩu (kèm dải cảnh báo bảo mật đỏ, bộ lọc `Tất cả / Thành công / Sai mật khẩu` và nút xóa nhật ký cũ).

## [2026-12-10] — Bổ Sung Chỉnh Sửa Trực Tiếp Ảnh Bill Đã Đăng Trong `/admin` (Đổi Khu 1 Chạm, Phóng To Kiểm Tra, Quẹt Che Thêm & Đổi Ảnh Khác)
- **Đổi khu vực 1 chạm ngay dưới từng ảnh bill đã đăng & thanh chuyển khu hàng loạt (`admin.html`, `admin.js`):**
  - Gắn trực tiếp menu chọn **`Khu: Jollibee / GrabMart / Overwatch / Roblox / Chung`** (`[data-pub-cat-sel]`) ngay dưới chân mỗi tấm bill trong danh sách *Ảnh đã đăng trên Website*, giúp chủ shop chuyển ngay bill bị thả nhầm khu (ví dụ nhầm bill Overwatch sang khu Roblox) chỉ bằng 1 cú click mà không phải xóa ảnh đăng lại.
  - Bổ sung thanh thao tác nổi bật **`#proofs-bulk-action-bar`** hiện ngay phía trên lưới ảnh khi tích chọn 1 hoặc nhiều bill, cho phép chuyển hàng loạt sang khu đích (`→ Jollibee`, `→ GrabMart`, `→ Overwatch`, `→ Roblox`, `→ Chung`) trong 1 chạm.
- **Cửa sổ Phóng to Kiểm tra, Đổi khu, Quẹt che mờ bổ sung & Thay tệp ảnh cho bill đã đăng (`admin.html`, `admin.js`, `api/proofs.js`, `tests/proofs.test.js`, `tests/admin-and-faq.test.js`):**
  - Bấm trực tiếp vào ảnh thu nhỏ của bill đã đăng hoặc nút **`Sửa / Che thêm`** sẽ mở cửa sổ phóng to sắc nét để đọc rõ nội dung đơn trên bill, chọn lại đúng **Khu thẻ**, dùng bút quẹt làm mờ thêm vùng chữ còn sót, hoặc bấm **`Đổi ảnh khác...`** (tự động chạy lại Smart Auto-Blur trên tệp mới).
  - Bổ sung `POST /api/proofs` `action: "update_item"`: bảo toàn nguyên vẹn `id` và vị trí của bill trong kho ảnh, tự động xoay tên tệp `.webp` mới và dọn tệp cũ trên ổ đĩa khi có sửa điểm ảnh để trình duyệt cập nhật ảnh mới tức thì không bị kẹt bộ đệm `immutable`.

## [2026-12-08] — Chuyển Trình Phát Hướng Dẫn Mô Phỏng & Kiểm Tra Mã Vào Cửa Sổ Pop-up Theo Từng Thẻ (`#guide-modal`) & Tinh Gọn Trang Chủ
- **Cửa sổ Pop-up Hướng dẫn tập trung theo từng loại thẻ (`index.html`, `styles.css`, `app.js`):**
  - Chuyển toàn bộ khối Trình phát mô phỏng thao tác (`#player-section`), mục *Cần gửi gì?* (`#send-checklist`), *Ô dán thử kiểm tra định dạng mã* (`#format-checker-box`) và *Lưu ý cần tránh* vào cửa sổ Pop-up chuyên biệt **`#guide-modal`** (2 cột rộng thoáng trên PC, full-screen mượt như App trên điện thoại, hỗ trợ phím `Esc`, giữ tiêu điểm `Tab` và chỉ chạy hiệu ứng khi đang mở).
  - Nâng cấp nút bấm nổi bật **`Xem hướng dẫn & Kiểm tra mã`** (`.watch-guide-btn`) ở chân mỗi thẻ bảng giá; khi khách vào qua link chia sẻ riêng (`/jollibee`, `/grabmart`, `/overwatch`, `/roblox`), vừa xác nhận xong Pop-up nội quy là cửa sổ hướng dẫn của đúng thẻ đó tự bung mở ngay.
- **Tối giản ~50% độ dài trang chủ để khách không bị ngợp thông tin:**
  - Thay khối *3 nguyên tắc* dài dòng trùng lặp bằng dải cam kết ngang 1 dòng gọn gàng (`.compact-trust-strip`) ngay dưới bảng giá, đưa khu vực **Lịch sử chuyển khoản thành công (`#proofs-section`)** và **Câu hỏi thường gặp (`#faq-section`)** lên ngay tầm mắt đầu tiên.
  - Bổ sung chế độ thu gọn tự động (`.is-compact-locked`) cho khu vực **Tool cày điểm `Bing Auto Search`**: khi đang tạm khóa từ `/admin`, toàn bộ 6 ô tính năng và 3 bước cài đặt tự thu gọn thành 1 dải thông báo mỏng gọn (và tự bung đầy đủ trở lại ngay khi chủ shop bật *Mở công khai* trong `/admin`).

## [2026-12-08] — Hiển Thị Số Điểm Đổi Microsoft Rewards & Tự Động Tính Tỷ Giá `Rate đ/điểm` Cho Toàn Bộ Mệnh Giá
- **Bổ sung số điểm đổi chuẩn & tự động tính `VNĐ / điểm` trên Bảng giá và Bảng tính nhanh (`data.json`, `config.js`, `index.html`, `styles.css`, `app.js`):**
  - Cập nhật số điểm Microsoft Rewards cho cả 6 mệnh giá: **Jollibee 100k** (`5.460 điểm` → `13,19đ/điểm`), **Jollibee 200k** (`10.920 điểm` → `13,19đ/điểm`), **GrabMart 100k** (`5.460 điểm` → `12,82đ/điểm`), **Overwatch 1000 Coins** (`10.000 điểm` → `13,70đ/điểm`), **Roblox 840 Robux** (`13.400 điểm` → `13,81đ/điểm`), **Roblox 1050 Robux** (`16.750 điểm` → `13,97đ/điểm`), đồng thời cập nhật đồng bộ số điểm hiển thị trong khung giả lập `Order history` / `Order detail` (`Overwatch: 10,000 pts`, `GrabMart: 5,460 pts`).
  - Tự động tô nổi bật màu xanh ngọc cho mệnh giá đang mở thu có `rate đ/điểm` cao nhất kèm nút gợi ý nhanh **`#best-rate-callout`** ngay đầu mục Bảng giá; nâng cấp **Bảng tính nhanh tổng tiền** cộng dồn cả **tổng số điểm cần đổi** và **rate trung bình `đ/điểm`**.
- **Ô chỉnh số điểm đổi & xem trước `Rate đ/điểm` tức thì trong `/admin` (`admin.html`, `admin.js`, `api/config.js`):** Bổ sung ô nhập số điểm bên cạnh ô giá thu trên từng dòng mệnh giá (hỗ trợ nhập nhanh `10000`, `10.000` hoặc `16.75k`) kèm huy hiệu xem trước `Rate: XX,XXđ/điểm` tự nhảy số ngay khi chỉnh giá hoặc bấm `−5k / −1k / +1k / +5k`.

## [2026-12-08] — Thiết Kế Lại Logo Hiển Thị Trên Thanh Tab Trình Duyệt (`assets/favicon.svg`, `assets/favicon.png`) & Đồng Bộ Nhận Diện `THUVOUCHER.VN`
- **Tái thiết kế biểu tượng thương hiệu riêng cho thanh Tab Web (`assets/favicon.svg`, `assets/favicon.png`):** Thay thế biểu tượng 4 ô vuông chung chung trước đây bằng logo độc quyền của `thuvoucher.vn` — khung vuông bo góc Obsidian có viền sáng phản quang Sky–Emerald (tách nền rõ rệt trên cả thanh Tab Chrome/Edge chế độ Tối lẫn Sáng), lớp thẻ xanh xếp nghiêng phía sau và tấm thẻ **Voucher khuyết bán nguyệt hai cạnh** chuyển sắc Ice-Sky → Emerald chứa **dấu tích chữ `V` xác thực** sắc nét từ kích thước `16×16` đến `128×128` (`32-bit RGBA` trong suốt).
- **Đồng bộ lên Banner Open Graph & làm mới bộ đệm Favicon (`assets/og-banner.png`, `index.html`, `admin.html`):** Đưa logo mới vào huy hiệu `THUVOUCHER.VN` góc trái trên của `assets/og-banner.png` (`?v=20261208v5`) và gắn `?v=20261208` cho toàn bộ thẻ `<link rel="icon">` / `<link rel="apple-touch-icon">` để trình duyệt cập nhật biểu tượng tab ngay lập tức.

## [2026-12-08] — Thiết Kế Lại Ảnh Bìa Chia Sẻ Open Graph `1200×630` (`assets/og-banner.png`) & Tối Ưu Copywriting Chuyển Đổi Người Bán
- **Tái thiết kế toàn diện `assets/og-banner.png` (kết xuất siêu nét `2x Retina` `2400×1260` → `1200×630`):** Bố cục **Editorial Split + Double-Bezel Machined Console** trên nền lưới kiến trúc Obsidian, dải sáng specular đỉnh khung, font `Quicksand` chuyển sắc kim loại và thông điệp thúc đẩy chuyển đổi người bán (*"Thu Mua Giá Cao Voucher & Giftcard Microsoft Rewards"*, *"Tỷ giá tốt niêm yết rõ ràng — cam kết không ép giá. Nhận thu từ 1 thẻ lẻ đến số lượng lớn"*, bộ 3 huy hiệu `1000+ giao dịch thành công` • `Thanh toán nhanh` • `Bill thực tế minh bạch`, khay liên hệ Zalo `0985.194.873` & Facebook `fb.com/trnblng`).
- **Đồng bộ tiêu đề/mô tả Open Graph & làm mới bộ đệm (`index.html`):** Nâng cấp `og:title`, `og:description` và chuyển URL ảnh bìa sang `https://thuvoucher.vn/assets/og-banner.png?v=20261208v4` để Zalo và Facebook Messenger hiển thị trọn bộ thẻ xem trước thu hút người bán ngay lập tức.

## [2026-12-08] — Khóa Các Nút Mã Nguồn Tool `Bing Auto Search` & Bổ Sung Công Tắc Mở/Khóa Trong `/admin`
- **Khóa mặc định các nút truy cập mã nguồn Tool trên trang chủ (`data.json`, `config.js`, `index.html`, `styles.css`, `app.js`):** Thiết lập `rewardTool.isLocked = true` làm mặc định theo yêu cầu chủ shop; khi ở trạng thái khóa, hệ thống tự động gỡ toàn bộ thuộc tính `href` của nhãn repo, nút **Xem Mã Nguồn**, nút **Tải Bản Mới Nhất `.zip`**, khóa nút **Sao chép link GitHub** và hiển thị dải thông báo tạm khóa.
- **Công tắc Mở / Khóa 1 chạm trong trang quản trị `/admin` (`admin.html`, `admin.js`, `tests/admin-and-faq.test.js`):** Bổ sung mục **Mở / Khóa Các Nút Mã Nguồn Tool Cày Điểm** ngay dưới mục Trạng thái toàn shop, cho phép chủ shop chuyển đổi tức thì giữa 2 chế độ (**Khóa các nút Mã nguồn Tool** / **Mở công khai các nút Mã nguồn**) và tùy chỉnh dòng thông báo hiển thị khi khóa.

## [2026-12-07] — Tách Khu Vực Riêng Theo Từng Loại Thẻ Cho Kho Ảnh Bằng Chứng Giao Dịch
- **Phân khu theo từng thương hiệu trên trang chủ (`index.html`, `styles.css`, `app.js`):** Bổ sung thanh Tab khu vực riêng (`Tất cả`, `Jollibee`, `GrabMart`, `Overwatch`, `Roblox` kèm bộ đếm số lượng từng khu và huy hiệu logo trên mỗi tấm bill) ngay trong mục **Lịch sử chuyển khoản thành công**, cho phép khách lọc xem riêng bill thanh toán của từng loại thẻ.
- **Chọn khu trước khi thả ảnh & chuyển khu hàng loạt trong `/admin` (`admin.html`, `admin.js`, `api/proofs.js`):** Bổ sung dải nút chọn khu vực thẻ ngay trên vùng kéo thả, menu đổi khu từng ảnh / cả hàng đợi chờ đăng, bộ lọc theo khu và chức năng chuyển khu hàng loạt (`update_category`) cho các ảnh đã đăng.

## [2026-12-07] — Bổ Sung Kho Ảnh Bằng Chứng Giao Dịch Chịu Tải 1.000+ Ảnh & Tự Động Làm Mờ Thông Tin Khách (`Smart Auto-Blur`)
- **Công cụ `Smart Auto-Blur` + Nén `WebP` hàng loạt & Bút quẹt bổ sung trong `/admin` (`admin.html`, `admin.js`):**
  - Cho phép kéo thả hàng trăm / hàng ngàn ảnh đoạn chat cùng lúc hoặc nhấn `Ctrl + V` dán ảnh trực tiếp.
  - Thuật toán xử lý điểm ảnh `detectSmartAutoBlurRects()` tự động nhận diện và che mờ không thể khôi phục toàn bộ thông tin nhạy cảm của người bán (Tên + Avatar đầu đoạn chat, dải ghim QR, cột Avatar tròn bên trái, tin nhắn SĐT có gạch chân, toàn bộ thẻ ảnh VietQR + STK bên trái, vùng Họ tên/STK người nhận bên dưới con số tiền trên Bill ZaloPay/ngân hàng và thanh nhắc sinh nhật cuối chat), giữ nguyên sắc nét 100% dấu tích thành công và số tiền thanh toán.
  - Tích hợp cửa sổ **Kiểm tra & Quẹt làm mờ bổ sung** (hỗ trợ chuột/cảm ứng, chọn cỡ cọ, hoàn tác nét quẹt), tự nén sang `WebP` (`~35KB/ảnh`) và đẩy theo từng lô 8 ảnh lên máy chủ kèm thanh tiến trình trực quan + quản lý xóa chọn nhiều ảnh & cài đặt bộ đếm đơn tích lũy.
- **API `/api/proofs` & Lưu trữ Volume bền vững (`api/proofs.js`, `server.js`, `tests/proofs.test.js`):**
  - Bổ sung endpoint phân trang `GET /api/proofs?page=&limit=12` (lưu đệm chỉ mục trong RAM), xác thực mật khẩu timing-safe, kiểm tra magic-bytes thực của ảnh `WebP/JPEG/PNG`, chặn path traversal và gắn volume riêng `/opt/thuvoucher-data/proofs` trên VPS `thuvoucher.vn` để bảo toàn ảnh vĩnh viễn khi cập nhật mã nguồn.
- **Khu vực *Lịch sử chuyển khoản thành công* & Lightbox phóng to trên trang chủ (`index.html`, `styles.css`, `app.js`):**
  - Bổ sung mục `#proofs-section` (hỗ trợ đường dẫn nhanh `/proofs`, `/bill` và huy hiệu đếm tổng giao dịch ngay trên Hero), cho phép trượt ngang mượt mà hoặc chuyển sang chế độ lưới, tự động tải thêm trang mới khi cuộn và phóng to sắc nét trong `#proof-lightbox-modal` (hỗ trợ phím `←` / `→` / `Esc` và vuốt ngang trên điện thoại).

## [2026-12-06] — Triển Khai Chính Thức Lên Tên Miền `https://thuvoucher.vn` & Gia Cố Bảo Mật `server.js`
- **Gia cố `server.js` chuẩn Production:** Chỉ phục vụ danh sách trắng các tệp công khai (`index.html`, `admin.html`, `styles.css`, `app.js`, `admin.js`, `config.js`, `data.json`, `assets/*`), chặn truy cập tệp mã nguồn máy chủ/tệp ẩn (`404`), giới hạn kích thước gói tin `POST /api/config` (`256KB`), tối ưu `Cache-Control` cho font/ảnh tĩnh và bổ sung endpoint kiểm tra sức khỏe `/healthz`.
- **Triển khai lên tên miền chính thức `https://thuvoucher.vn`:** Gỡ bỏ hoàn toàn ứng dụng `voucher-platform` cũ trên VPS và triển khai cụm Docker `/opt/thuvoucher-web` (`node:22-alpine` + `caddy:2-alpine` tự động SSL/HTTP3, lưu giá `/admin` tức thì trực tiếp trên ổ đĩa máy chủ, đồng thời bảo toàn kết nối webhook của các dịch vụ nội bộ khác).

## [2026-12-04] — Bổ Sung Khu Vực Chia Sẻ Mã Nguồn & Tiện Ích Cày Điểm `Bing Auto Search` (`#reward-tool-section` & `/tool`)
- Thêm nút truy cập nhanh **`Tool cày điểm`** (`#top-tool-jump-btn`) trên thanh trạng thái đỉnh trang và khu vực chuyên biệt **04 / Công cụ miễn phí cho khách hàng (`#reward-tool-section`)** giới thiệu kho mã nguồn mở [`longbtran-dev/bing-auto-search`](https://github.com/longbtran-dev/bing-auto-search) (Extension Manifest V3 trên Edge/Chrome tự động tìm kiếm PC/Mobile, Daily Set, Quest, Check-In, Đọc báo, Explore & Visual Search, Bảo vệ Streak).
- Tích hợp 3 nút hành động trực tiếp (**Xem Mã Nguồn & Hướng Dẫn**, **Tải Bản Mới Nhất `.zip`** qua `/releases/latest` luôn tự cập nhật bản mới, **Sao chép link GitHub**), bảng hướng dẫn cài nhanh 3 bước trên PC, và hỗ trợ đường dẫn chia sẻ riêng **`/tool`** tự cuộn thẳng xuống khu vực tiện ích sau khi đóng Pop-up đầu trang.

## [2026-12-04] — Chuẩn Hóa Riêng Cấu Trúc Mã Overwatch Coins Đúng `5` Cụm `4-4-5-4-4`
- Cập nhật `evaluateVoucherFormat()` và `evaluateSingleVoucherToken()` trong `app.js`: tách riêng quy tắc kiểm tra **Overwatch Coins** bắt buộc khớp đúng 5 cụm **`4-4-5-4-4`** (`^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{5}-[A-Z0-9]{4}-[A-Z0-9]{4}$`, cụm giữa 5 ký tự, 4 cụm còn lại 4 ký tự), phân biệt rõ với mã PIN Roblox (`5-5-5`), tránh xung đột với tiền tố `UB` khi mã có dấu `-`, đồng thời tự làm sạch ký tự khoảng trắng ẩn và dấu gạch ngang Unicode khi copy từ Excel/Sheet.

## [2026-12-04] — In Đậm Đường Dẫn UrBox & Sửa Lỗi Ngắt Nửa Chữ *Đều Được* Trên Giao Diện Điện Thoại
- **In đậm rõ đường dẫn UrBox** trong bong bóng chat Bước 8 của Jollibee (`<strong class="chat-ub-link">https://urbox.vn/nhan-qua/2845...html</strong>`), phụ đề Bước 8 và thẻ nguyên tắc giao dịch.
- **Khắc phục triệt để lỗi ngắt gãy nửa từ tiếng Việt trên điện thoại (`styles.css`, `app.js`):** Đổi `.chat-bubble` từ `word-break: break-all` sang `word-break: normal; overflow-wrap: anywhere` kết hợp `.chat-nowrap` cho cụm chữ `đều được` và `(Chỉ cung cấp ở lần đầu)`, giúp đường dẫn dài vẫn tự xuống dòng gọn trong khung nhưng từ tiếng Việt luôn nguyên vẹn không bị cắt đôi chữ; đồng thời thu gọn kích thước cụm nút trên thanh trạng thái đỉnh trang ở màn `< 640px` để không tràn ngang.

## [2026-12-04] — Sắp Xếp Lại Thứ Tự Trên Điện Thoại: Đưa Mục *Cần Gửi Gì?* Xuống Dưới Màn Hình Mô Phỏng
- Đổi thứ tự DOM và `grid-template-areas` tại `@media (max-width: 1024px)` trong `index.html` & `styles.css`: ngay bên dưới thanh chọn các bước (`B1..B8`) hiển thị trực tiếp **Màn hình mô phỏng hướng dẫn (`stage`)** trước, sau đó mới tới mục **Cần gửi gì? (`checklist`)** và **Lưu ý cần tránh (`cautions`)**, giúp người dùng điện thoại bấm chuyển bước thấy ngay màn hình hướng dẫn không bị khuất.

## [2026-12-04] — Bổ Sung Mục Hỏi – Đáp Nhanh 4 Câu (FAQ Thu Gọn) & Bộ Tiện Ích Nhập Giá Nhanh + Giữ Phiên F5 Trên `/admin`
- **Mục Hỏi – Đáp nhanh thu gọn ở cuối trang (`index.html`, `styles.css`, `app.js`):**
  - Thêm mục **04 / Giải đáp nhanh (`#faq-section`)** dạng 4 thanh bấm mở gọn gàng ngay phía trên banner liên hệ cuối trang: giải đáp rõ việc gửi sẵn mã vào ban đêm/ngoài giờ, thời gian nhận tiền trung bình `2 – 8 tiếng` tùy lượng đơn, lý do riêng thẻ Roblox bắt buộc kèm 2 ảnh xác thực (do mã PIN chỉ biết hiệu lực khi nạp trực tiếp), và lý do cần SĐT ở lần đầu (xác minh thông tin chống scam & liên hệ xử lý khi mã gặp sự cố).
- **Tiện ích nhập giá nhanh & lưu phiên đăng nhập trên `/admin` (`admin.html`, `admin.js`, `tests/admin-and-faq.test.js`):**
  - Tự động chuẩn hóa định dạng tiền VNĐ khi nhập nhanh số nguyên hoặc viết tắt (`72000` / `72k` → `72.000đ`, `72.5k` → `72.500đ`) ngay khi rời ô nhập, nhấn `Enter` hoặc nhấn **Lưu**.
  - Bổ sung cụm 4 nút chỉnh giá nhanh **`−5k` / `−1k` / `+1k` / `+5k`** dưới mỗi dòng mệnh giá để thao tác 1 chạm trên điện thoại và máy tính.
  - Lưu phiên đăng nhập tạm thời trong `sessionStorage` để khi tải lại trang (`F5`) tự động vào thẳng bảng quản trị không phải gõ lại mật khẩu (tự xóa sạch khi bấm **Đăng xuất** hoặc khi đổi mật khẩu mới).

## [2026-12-04] — Nâng Cấp Thang Cỡ Chữ PC (`1320px`) & 5 Cải Tiến Bố Cục / Trải Nghiệm Giao Dịch
- **Nâng cấp cỡ chữ & độ tương phản trên PC (`styles.css`):**
  - Mở rộng `.container` lên `1320px` và tăng đồng bộ thang chữ cho font `Quicksand` trên toàn giao diện ngoài: tên thẻ bảng giá `15.5px`, mệnh giá `14px`, **giá thu mua `18px`**, mô tả bước mô phỏng `14.5px`, danh sách *Cần gửi gì?* & *Lưu ý cần tránh* `13.8px–14px`, ô kiểm tra mã `13.5px` và Pop-up nội quy đầu trang `14.5px` (giữ nguyên tỷ lệ giao diện bên trong khung trình duyệt giả lập).
- **5 nâng cấp bố cục & thao tác (`index.html`, `styles.css`, `app.js`):**
  1. **Thu gọn chiều cao `Hero Header` (~25%):** Đưa cụm số Zalo + nút `Sao chép SĐT` lên cùng hàng tiêu đề hộp liên hệ (`.contact-box-head`), giúp khung nhìn đầu trang trên PC hiển thị gọn gàng cả Bảng giá và Bảng tính.
  2. **Thanh bước mô phỏng `B1 → B8` nằm trọn trên 1 hàng ngang:** Cố định `flex-wrap: nowrap` kết hợp tinh gọn nhãn bước của Jollibee để cả 8 bước hiển thị thẳng hàng không bị rớt lẻ dòng trên PC (tự cuộn ngang mượt trên màn hình nhỏ).
  3. **Làm nổi bật thanh *Tính nhanh tổng tiền* & thêm CTA chân bảng tính:** Nâng độ nổi bật của nút pill `Mở bảng tính` và bổ sung cặp nút **Mở Zalo gửi mã / Mở Facebook** (`#calc-cta-zalo`, `#calc-cta-fb`) ngay tại chân bảng tính cạnh tổng tiền VNĐ.
  4. **Thẻ bước đánh số `1 – 2 – 3` trong *Cần gửi gì?*:** Chuyển danh sách `<ol>` thuần sang các thẻ `.send-step-row` có huy hiệu số thứ tự và hộp nhấn màu xanh cho yêu cầu 2 ảnh xác thực Roblox.
  5. **Ghim nút `Zalo / Facebook` trên thanh Top Bar khi cuộn trang:** Sử dụng `IntersectionObserver` tự động hiện cặp nút `#top-sticky-contacts` trên thanh trạng thái đỉnh trang ngay khi cuộn qua khỏi Hero Header.

## [2026-12-04] — Tăng Cường Chặn F12, Phím Tắt DevTools, Xem Nguồn Trang & Chuột Phải Inspect
- Mở rộng bộ chặn ở pha `capture` trong `app.js` và `admin.js`: chặn `F12`, `Ctrl+Shift+I/J/C/K`, `Cmd+Option+I/J/C/K/U`, `Ctrl+U` (View Source), `Ctrl+S` (Save Page), kéo thả ảnh và menu chuột phải trên toàn giao diện (vẫn giữ nguyên thao tác `Ctrl+C`/`Ctrl+V` và chuột phải **Dán** bên trong ô nhập kiểm tra mã).

## [2026-12-04] — Chuẩn Hóa Quy Tắc Kiểm Tra Toàn Bộ 4 Loại Thẻ (UrBox `32-hex`, `UB` `7-hex`, GrabMart `64-char Base64URL`, Overwatch/Roblox Có Gạch Ngang)
- **Siết chuẩn kiểm tra định dạng theo dữ liệu thực tế cho cả 4 hạng mục (`app.js`, `tests/validator.test.js`):**
  - **Jollibee:** Đường dẫn UrBox bắt buộc khớp `https://urbox.vn/nhan-qua/<32 ký tự hex 0-9a-f>.html`; mã `UB` bắt buộc khớp `UB(50|100|200|300|500)K` + đúng `7` ký tự hệ thập lục phân `0–9/A–F`.
  - **GrabMart:** Đường dẫn bắt buộc khớp `https://wogi.gifts/redeem/<token Base64URL ~64 ký tự>/activate` (cảnh báo ngay nếu thiếu đuôi `/activate`, dán nhầm dấu `...` hoặc copy cụt đoạn token ở giữa).
  - **Overwatch Coins & Giftcard Roblox:** Bắt buộc khớp cấu trúc `3–5` cụm ký tự chữ-số ngăn cách bằng dấu gạch ngang `-` (cảnh báo ngay nếu dán mã mất dấu `-` hoặc copy cụt cụm).
  - Hỗ trợ dán trực tiếp cả dòng `<Link UrBox> [Tab] <Mã UB>` hoặc nhiều dòng liên tiếp từ Excel/Sheet và báo chính xác số thứ tự mục bị lỗi nếu có.

## [2026-12-04] — Gộp Bảng Tính Theo 4 Thương Hiệu, Tự Cuộn Xuống Hướng Dẫn & Spotlight Tutorial Cho Người Mới
- **Gộp Bảng tính nhanh tổng tiền theo đúng 4 ô thương hiệu (`styles.css`, `app.js`):**
  - Chuyển bố cục `#payout-calc-rows` sang lưới 4 cột đồng bộ ngay dưới 4 thẻ bảng giá; các thẻ có nhiều mệnh giá (như Jollibee `100.000đ` & `200.000đ`, Roblox `840` & `1050`) hiển thị thành các hàng cộng trừ riêng ngay bên trong cùng 1 ô thương hiệu thay vì tách sang ô rời.
- **Tự động lướt mượt xuống khu vực Hướng dẫn (`app.js`):**
  - Bấm chọn bất kỳ thẻ nào trên Bảng giá (kể cả trên máy tính) sẽ tự động cuộn mượt thẳng xuống khung **02 / Mô phỏng trực quan**; bấm chuyển các bước `B1..B8` hoặc `Trước` / `Tiếp` / `Xem lại` khi màn hình mô phỏng đang khuất cũng tự căn mượt khung hướng dẫn vào tầm nhìn.
- **Tính năng Hướng dẫn dùng web — Spotlight Tutorial 5 bước (`index.html`, `styles.css`, `app.js`):**
  - Bổ sung hệ thống khoanh sáng trực quan 5 khu vực chính: **1. Bảng giá & Chọn thẻ** → **2. Mở bảng tính nhanh tổng tiền** *(tự động bung mở mẫu bảng tính 4 cột ngay trong bước hướng dẫn rồi xếp gọn lại khi sang bước tiếp)* → **3. Màn hình mô phỏng** → **4. Cần gửi gì? & Ô dán thử mã** → **5. Mở Zalo/FB gửi thẳng**; tự mở 1 lần cho người mới ngay sau khi xác nhận Pop-up nội quy kèm nút **Hướng dẫn dùng web** trên thanh đầu trang.

## [2026-12-04] — Nâng Cấp Hướng Dẫn Gửi Thẳng Mã `UB` Jollibee, Kiểm Tra Định Dạng Offline, Bảng Tính Nhiều Thẻ, Preset `/admin` & Open Graph
- **Làm nổi bật luồng sao chép & gửi thẳng mã `UB...` của Jollibee (`app.js`, `styles.css`, `data.json`, `config.js`):**
  - Ở **Bước 6 (`Sao chép mã UB / Mở tiếp`)**, con trỏ chuột mô phỏng bấm **Copy trực tiếp mã `UB100K6B213CE`** trước kèm thông báo xanh xác nhận có thể qua Zalo/Facebook gửi thẳng mã này ngay, sau đó mới chỉ xuống lựa chọn mở tiếp sang trang UrBox.
  - Ở **Bước 8 (`Gửi Mã UB / Link + SĐT + QR`)**, tin nhắn đầu tiên trong khung chat minh họa gửi trực tiếp mã **`UB100K6B213CE`** kèm dòng chú thích nhận song song cả đường dẫn `urbox.vn/nhan-qua/...`.
- **Ô kiểm tra định dạng Link / Mã offline 100% trên trình duyệt (`index.html`, `styles.css`, `app.js`):**
  - Bổ sung `#format-checker-box` ngay trong khung **Cần gửi gì?**: cảnh báo đỏ/vàng tức thì khi khách dán nhầm link `rewards.bing.com`, link trung gian `shopmygiftcards.com` chưa mở khóa, câu hỏi dạo hoặc thiếu đuôi `/activate` của GrabMart; báo xanh xác nhận khi đúng chuẩn mã `UB...`, link `urbox.vn`, link `wogi.gifts/.../activate`, Code Overwatch hoặc PIN Roblox.
- **Bộ tính nhanh tổng tiền nhận được khi bán nhiều thẻ (`index.html`, `styles.css`, `app.js`):**
  - Bổ sung thanh thu gọn `#payout-calc-wrapper` ngay dưới bảng giá, tự động đồng bộ mệnh giá & trạng thái thu từ cấu hình hiện tại để khách cộng nhẩm nhiều loại thẻ cùng lúc.
- **Mẫu trạng thái 1 chạm trong `/admin` & Bộ Favicon + Open Graph Preview (`admin.html`, `admin.js`, `assets/favicon.*`, `assets/og-banner.png`, `vercel.json`, `server.js`):**
  - Thêm 5 nút chọn nhanh thông báo đầu trang trong `/admin` (*Đang online 3–5 phút*, *Mặc định*, *Ngoài giờ cứ gửi sẵn mã*, *Đang bận đơn 15–30 phút*, *Tạm ngưng*).
  - Bổ sung Favicon (`favicon.svg`, `favicon.png`, rewrite `/favicon.ico`) và ảnh bìa Open Graph `1200×630` (`assets/og-banner.png`) hiển thị thẻ xem trước chuyên nghiệp khi gửi link qua Zalo / Messenger.

## [2026-12-02] — Bổ Sung Link Chia Sẻ Riêng Cho Từng Hướng Dẫn & Bộ Logo Thương Hiệu Mới
- **Link chia sẻ mở thẳng hướng dẫn từng loại thẻ (`vercel.json`, `server.js`, `app.js`, `index.html`, `admin.js`, `admin.html`):**
  - Hỗ trợ đường dẫn riêng cho từng hướng dẫn (`/jollibee`, `/grabmart`, `/overwatch`, `/roblox` cũng như `?card=<id>`); tự động chuẩn hóa dấu `/` cuối và quay về trang chủ an toàn nếu nhập tên thẻ không tồn tại.
  - Khi khách mở link hướng dẫn riêng (ví dụ `/roblox`), trang chọn sẵn đúng thẻ đó ngay từ đầu, vẫn hiển thị Pop-up nội quy bắt buộc, và ngay sau khi khách tích xác nhận đóng Pop-up sẽ tự động cuộn mượt thẳng xuống khung mô phỏng hướng dẫn (`#player-section`) ở Bước 1.
  - Bổ sung nút **Sao chép link** 1 chạm (`#copy-guide-link-btn`) ngay trên thanh đầu trình phát và nút sao chép `/<id>` trên từng thẻ trong trang quản trị `/admin`.
- **Cập nhật bộ Logo thương hiệu mới tách biệt với ảnh mô phỏng (`assets/logo-*.png`, `data.json`, `config.js`, `styles.css`, `app.js`, `admin.html`):**
  - Thêm bộ 4 logo vuông sắc nét `assets/logo-jollibee.png`, `assets/logo-grabmart.png`, `assets/logo-overwatch.png`, `assets/logo-roblox.png` cho tiêu đề thẻ bảng giá, thanh tab chuyển nhanh và trang `/admin`, đồng thời giữ nguyên 100% ảnh thẻ gốc (`jollibee.png`, `grabmart.jpg`, `grabmart-logo.png`, `overwatch.png`, `roblox.png`) bên trong các bước hướng dẫn thao tác.
  - Căn thẳng hàng tuyệt đối trục ngang của cả 4 logo tiêu đề trên lưới bảng giá (`align-self: flex-start` + đồng bộ chiều cao hàng đầu thẻ) và lược bỏ hoàn toàn dòng phụ đề `Microsoft Rewards` bên dưới tên thẻ để đầu thẻ tinh gọn tối đa.
  - Thay thế biểu tượng SVG cũ trên toàn bộ các nút liên hệ bằng logo chính thức `assets/logo-zalo.png` và `assets/logo-facebook.png` (trên Header, mục Cần gửi gì?, thanh CTA bước cuối và Banner cuối trang).

## [2026-12-02] — Tối Ưu Hiệu Năng Chuyển Mục & Bước Mô Phỏng Mượt Tức Thì (Zero-Lag 120fps)
- **Triệt tiêu dựng lại DOM & Forced Reflow khi đổi mục (`app.js`):**
  - Tách riêng `updateActiveCardSelectionUI()` khỏi `renderPricingCards()` và lưu đệm danh sách nút bước `sceneTabEls` theo từng thẻ trong `renderSceneTabs()`, giúp thao tác bấm chuyển qua lại giữa 4 loại thẻ và các bước `B1..B8` chỉ đổi class/ARIA tại chỗ (`< 0.2ms`), không xóa/tạo lại thẻ ảnh hay hủy phần tử `#quick-tab-pill`.
  - Bổ sung thanh trượt `#scene-tab-pill` lướt mượt giữa các bước `B1..B8` và đọc trước thông số kích thước (`offsetWidth`/`offsetLeft`) trước khi ghi `innerHTML` sân khấu để không ép trình duyệt tính lại bố cục đồng bộ (Forced Synchronous Layout).
  - Bổ sung khóa kiểm tra `currentRunId !== sceneRunId` bên trong `requestAnimationFrame` của `renderPlayerState()` và tiết lưu sự kiện chuột `bindSpotlight()` bằng `requestAnimationFrame` + bộ nhớ đệm tọa độ khung thẻ.
- **Chuyển toàn bộ Animation sang GPU Compositor (`styles.css`, `app.js`):**
  - Gỡ bỏ `document.startViewTransition()` (nguyên nhân gây đơ khung hình khi chụp bitmap toàn vùng trình phát) và gỡ bỏ `filter: blur(2px)` + `void el.offsetWidth`, thay bằng **Web Animations API (`Element.animate`)** chỉ biến đổi `opacity` + `translate3d` trong `145ms` và tự động hủy mượt khi người dùng bấm liên tục.
  - Thay thế `@property --beam-angle` (ép vẽ lại `conic-gradient` mỗi khung hình trên luồng chính) bằng lớp `.card-border-beam::before` xoay bằng GPU `transform: translate3d(-50%, -50%, 0) rotate(360deg)` và tự động `paused` trên các thẻ không chọn; cô lập biến `--active-brand` vào `#player-section` và gỡ `transition: background-image` trên `body`.

## [2026-12-02] — Tái Thiết Kế Phong Cách Linear Obsidian + Brand Glow, View Transitions, Skeleton & Empty States
- **Hệ thống giao diện Linear Obsidian + Subtle Brand Glow (`index.html`, `styles.css`, `admin.html`):**
  - Chuyển đổi toàn bộ bề mặt sang tông Obsidian `#08090a` / `#0f1013` / `#131519` với viền mảnh `1px rgba(255,255,255,0.075)`, ánh sáng phản chiếu cạnh trên (`inset 0 1px 0`) và tiêu đề bạc chuyển sắc đặc trưng của Linear, loại bỏ hoàn toàn các nhãn màu sặc sỡ mang cảm giác template AI.
  - Bổ sung hiệu ứng **Mouse Spotlight** bám theo chuột trên các thẻ và **Conic Border Beam** chạy dọc viền thẻ đang chọn kèm sắc sáng nhẹ theo thương hiệu từng thẻ (`Phương án A`).
- **Chuyển cảnh mượt mà & Trạng thái Skeleton / Empty State (`app.js`, `admin.js`, `index.html`, `styles.css`):**
  - Tích hợp **Sliding Pill** trượt lò xo (`cubic-bezier(0.22, 1, 0.36, 1)`) trên thanh chuyển nhanh 4 loại thẻ và bộ chọn chế độ khách (*Lần đầu* / *Đã từng giao dịch*).
  - Áp dụng **View Transitions API (`document.startViewTransition`)** kết hợp hiệu ứng `stageEnterSmooth` (Blur + Slide) khi chuyển loại thẻ hoặc đổi bước mô phỏng.
  - Bổ sung **Skeleton Shimmer** trên lưới bảng giá trước khi hydrate và trên trang `/admin` khi đang tải cấu hình từ API; bổ sung **Empty State** toàn shop (`#shop-empty-state`) và thanh thông báo thẻ tạm ngưng (`#stage-paused-card-banner` có nút chuyển nhanh sang thẻ đang thu).

## [2026-12-02] — Đồng bộ trạng thái thu, giờ cập nhật giá và danh sách gửi mã
- Thêm dải chéo hổ phách **TẠM NGỪNG** trên thẻ, đồng bộ trạng thái ở khu vực liên hệ và tải lại dữ liệu khi khách quay lại tab.
- Hiển thị mốc thay đổi giá hoặc mệnh giá theo giờ Việt Nam. Mốc ban đầu dựa trên commit thêm Jollibee 200.000đ.
- Thêm mục **Cần gửi gì?** với hai chế độ khách cạnh nút Zalo/Facebook. Roblox luôn cần mã PIN và hai ảnh bằng chứng. Các bước mô phỏng cuối ghi rõ ví dụ dành cho giao dịch lần đầu.
- Thêm kiểm tra phiên bản cấu hình khi lưu và báo lỗi quyền ghi khi GitHub chặn nhánh. Giữ bản nháp ở `/admin` và cập nhật hai tệp cấu hình trong cùng một commit.

## [2026-12-02] — Hạn chế phím F12 trên trang chủ
- `app.js` hủy thao tác mặc định của `F12` khi trình duyệt cho phép, kể cả trong lúc pop-up nội quy đang mở.

## [2026-12-02] — Kiểm Toán Toàn Diện (Comprehensive Audit Fixes) & Nâng Cấp Trải Nghiệm Tương Tác Trình Phát
- **Bảo mật, Logic & Đồng bộ Dữ liệu (`app.js`, `admin.js`, `api/config.js`):**
  - Bổ sung `escapeHtml()` cho toàn bộ dữ liệu động render qua `innerHTML` trên trang chủ & Pop-up để triệt tiêu nguy cơ Stored XSS và lỗi vỡ DOM.
  - Bổ sung kiểm tra biên Null/Undefined cho `config.cards`, `card.tiers`, `scenes` trên cả trang chủ lẫn `/admin`.
  - Nâng cấp `api/config.js` lưu đồng thời cả `data.json` và `config.js` trong 1 commit nguyên tử lên GitHub (và trên đĩa local) để triệt tiêu hiện tượng nháy giá cũ; thêm độ trễ `450ms` chống Brute-force mật khẩu.
  - Bổ sung `AbortController` (`4000ms`) cho `syncLiveConfig()`, cập nhật bảng giá êm không reset cảnh đang chạy, quản lý sạch `toastTimerId`, tạm dừng timer khi ẩn tab (`visibilitychange`), và thêm cảnh báo thay đổi chưa lưu (`isDirty` + `beforeunload`) + validate form trên `/admin`.
- **Responsive Mobile `< 390px`, Chuẩn A11y & Tối ưu tài nguyên (`styles.css`, `index.html`, `app.js`):**
  - Sửa tràn ngang trên điện thoại cỡ nhỏ cho `.sim-copy-banner`, `.chat-demo-shot-card`, `.merit-card-box`, `.wogi-card`; dọn sạch các class CSS cũ không còn sử dụng; hỗ trợ `prefers-reduced-motion` và preload ảnh nền bằng `requestIdleCallback`.
  - Bổ sung Focus Trap bàn phím cho Pop-up đầu trang, viền `:focus-visible`, `aria-controls`, `aria-current="step"` và điều hướng mũi tên trên lưới thẻ bảng giá.
- **Nâng cấp UX Trình phát (Contextual CTA & Keyboard/Swipe Navigation):**
  - Tự động hiển thị thanh nút hành động đôi (**Mở Zalo gửi mã ngay** / **Mở Facebook gửi mã ngay**) ngay dưới sân khấu mô phỏng khi người xem đến bước cuối cùng.
  - Hỗ trợ phím tắt `←` / `→` (lùi/tiến bước), `Space` (tạm dừng/tiếp tục) trên máy tính và thao tác vuốt ngang (`touchstart`/`touchend`) trên điện thoại.

## [2026-12-02] — Tự Host Bộ Font `Quicksand` (`.woff2`) & Đồng Bộ 100% Font Trên Thanh Địa Chỉ Giả Lập
- Sửa `.sim-url-tag` trong `styles.css` (trước đây còn sót khai báo `gg sans` rơi về font hệ thống) sang `var(--font-main)` và áp dụng `*, *::before, *::after { font-family: var(--font-main); }` kèm `font-synthesis: none` (chuẩn hóa toàn bộ `font-weight` về ngưỡng gốc `300–700` của Quicksand, không bị in đậm giả làm méo nét chữ).
- Tải và nhúng trực tiếp 3 gói Variable Font chính thức `assets/fonts/quicksand-vietnamese.woff2`, `quicksand-latin-ext.woff2`, `quicksand-latin.woff2` vào `styles.css`, `index.html` và `admin.html` để trang web luôn hiển thị chuẩn font `Quicksand` tức thì ngay cả trong môi trường trình duyệt chặn CDN ngoài.

## [2026-12-01] — Tối ưu Hiệu năng Pop-up (Zero-lag) & Chuẩn hóa Ngôn ngữ Chuyên nghiệp Toàn Trang
- **Xử lý triệt để hiện tượng lag Pop-up đầu trang (`styles.css`, `app.js`):**
  - Gỡ bỏ `backdrop-filter: blur(10px)` toàn màn hình trên `.entry-modal-overlay` và `.top-status-bar` (nguyên nhân chính gây quá tải GPU khi phủ lên các phần tử đang chuyển động phía dưới), chuyển sang lớp phủ tối sắc nét kèm `contain: layout style paint` và animation GPU 160ms.
  - Đặt `isModalBlocking = true` ngay từ đầu luồng khởi chạy và hoãn `scene.play()` cho tới khi khách xác nhận đóng Pop-up, ngăn việc cuộn trang/di chuột ngầm bên dưới làm giật thao tác tích chọn.
  - Tối ưu `syncLiveConfig()` chỉ cập nhật lại DOM khi dữ liệu từ `/api/config` thực sự khác với `window.SITE_CONFIG`, kèm `{ passive: true }` cho sự kiện cuộn Pop-up.
- **Biên tập & nâng cấp toàn bộ ngôn ngữ truyền đạt (`index.html`, `data.json`, `config.js`, `app.js`):**
  - Chỉnh sửa lại văn phong trên Pop-up nội quy, Hero, Bảng giá, Cột lưu ý và toàn bộ phụ đề / nhãn con trỏ của trình phát mô phỏng theo hướng lịch sự, mạch lạc, súc tích và chuyên nghiệp nhưng vẫn giữ nguyên 100% các quy tắc giao dịch cốt lõi.

## [2026-12-01] — Cập nhật Luồng 7 Bước GrabMart (Giải Captcha MERIT → Reveal Gift Card → Trang `wogi.gifts/.../activate`)
- Bổ sung logo chính thức `assets/grabmart-logo.png` và dựng giao diện trang nhận quà GrabMart thực tế trên `wogi.gifts` (`Số tiền 100.000 ₫`, `GrabGifts (Mart) Cash Voucher`, `Trực tuyến / Tiền mặt`, hạn dùng, nút `Đổi quà` / `Sao chép đường dẫn voucher`).
- Nâng cấp phần mô phỏng **GrabMart** thành **7 bước đầy đủ**: `Cuộn xuống Footer` → `Chọn đơn GrabMart` → `Ấn URL quy đổi` → `Xác minh MERIT (Giải Captcha)` → `Ấn Reveal Gift Card` → `Copy Link Active (https://wogi.gifts/redeem/.../activate)` → `Gửi thẳng Link + 09xxxxxxxx + QR Bank`.
- Cập nhật định dạng Link Active chuẩn `wogi.gifts/redeem/.../activate` trong `data.json`, `config.js` và `docs/`.

## [2026-12-01] — Bổ sung Pop-up Thông Báo Bắt Buộc Đầu Trang & Trang Quản Trị Chỉnh Giá (`/admin`)
- **Pop-up Thông báo Bắt buộc (`index.html`, `styles.css`, `app.js`):**
  - Hiển thị ngay mỗi lần khách mở/tải lại trang web (không lưu trạng thái bỏ qua để khách luôn đọc và nhớ).
  - Nêu rõ 3 câu không hỏi (*"Có/còn online hay không?"*, *"Còn thu hay không?"*, *"Giá bao nhiêu?"*), khẳng định mọi thông tin đều để công khai và cam kết chủ động báo trước khi thanh toán nếu có thay đổi giá.
  - Khách bắt buộc đánh dấu tích đã đọc & hiểu rõ thì nút xác nhận vào trang chủ mới mở khóa.
- **Trang Quản trị `/admin` & Vercel Serverless API (`admin.html`, `admin.js`, `api/config.js`, `data.json`, `vercel.json`, `server.js`):**
  - Cho phép chủ shop đăng nhập bằng mật khẩu (`ADMIN_PASSWORD`) để sửa giá thu, thêm/xóa mệnh giá, bật/tắt trạng thái thu và chỉnh nội dung Pop-up ngay trên web.
  - Lưu trực tiếp lên `data.json` trên GitHub repo qua `GITHUB_TOKEN` (hoặc lưu thẳng ra đĩa khi chạy `node server.js` ở local), hiển thị tức thì không bị cache.

## [2026-12-01] — Hiển thị 2 Ảnh Chụp Màn Hình Demo Trực Tiếp Trong Khung Chat Roblox
- Bổ sung `renderRobloxDemoProofImages()` trong `app.js` và `.chat-demo-photos-bubble` trong `styles.css`: ở bước cuối của tab **Roblox**, khung chat hiển thị trực tiếp **2 thẻ ảnh demo thu nhỏ cạnh nhau** (`Ảnh 1: Order detail Web MS` và `Ảnh 2: Mail Microsoft`) ngay dưới mã PIN và phía trên SĐT + ảnh `QR BANK CỦA BẠN`, giúp người xem nhìn vào hiểu ngay cần gửi ảnh gì.

## [2026-12-01] — Bổ sung Quy tắc cho Khách Giao dịch từ Lần 2 trở đi
- Cập nhật hướng dẫn trên toàn trang (`config.js`, `index.html`, `app.js`, `styles.css`) và tài liệu (`AGENTS.md`, `docs/PROJECT_CONTEXT.md`):
  - **Lần đầu tiên:** Gửi thẳng `Link/Mã` → `09xxxxxxxx` → `Ảnh QR Bank của bạn`.
  - **Từ lần thứ 2 trở đi:** Khách **không cần gửi lại số điện thoại**; nếu đổi sang tài khoản ngân hàng khác thì gửi kèm **QR Bank mới**.

## [2026-12-01] — Chuẩn hóa Tin nhắn Gửi thẳng, UI SVG Icons, Font Quicksand & Tài liệu Repo
- **Quy chuẩn khung chat gửi tin nhắn cho Shop:**
  - Bỏ hoàn toàn câu chữ rườm rà kiểu *"Mình bán voucher..."* và bỏ phần mô phỏng tin nhắn Shop reply lại.
  - Chuẩn hóa thành 3 bước gửi thẳng liên tiếp:
    1. Gửi thẳng **Link** hoặc **Mã Code/PIN** (với Roblox đính kèm 2 ảnh bằng chứng Web MS + Gmail).
    2. Gửi số điện thoại mẫu **`09xxxxxxxx`**.
    3. Gửi ảnh **QR Bank mẫu** (component SVG hiển thị rõ dòng chữ **`QR BANK CỦA BẠN`** ngay trên ảnh).
- **Nâng cấp Giao diện & Typography:**
  - Chuyển toàn bộ font chữ của website sang **`Quicksand`** (Google Fonts).
  - Thay thế các emoji văn bản rời rạc trên website bằng hệ thống **SVG UI Icon Components** sắc nét và ảnh thẻ thật (`assets/`), giữ nguyên giao diện mặc định tự nhiên bên trong trang Microsoft Rewards mô phỏng.
- **Tài liệu hóa cho AI Đa Nền Tảng:**
  - Khởi tạo `AGENTS.md`, `README.md`, `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md` và `docs/CHANGELOG.md` để duy trì đầy đủ ngữ cảnh cho mọi AI làm việc tiếp theo.

## [2026-12-01] — Bổ sung Ảnh thật 4 Thẻ, Luồng GrabMart & Giao diện Gmail Microsoft Rewards
- Thêm ảnh thẻ thật vào `assets/`: `jollibee.png`, `overwatch.png`, `roblox.png`, `grabmart.jpg`.
- Cập nhật danh sách `Order history` theo thứ tự: Jollibee (`5,460 pts`) → Overwatch (`9,800 pts`) → `Roblox Digital Card` (`13,400 pts`, bỏ chữ `400 Robux`) → GrabMart (`5,850 pts`).
- Cho phép khách bán Jollibee có thể copy mã `UB100xxxxx` gửi luôn hoặc lấy link `urbox.vn/nhan-qua/...` đều được.
- Mô phỏng chi tiết bảng `Order detail` nút Copy mã cho Overwatch/Roblox, nút `URL quy đổi` cho Jollibee/GrabMart, và giao diện Gmail chụp màn hình thư từ Microsoft gửi về cho Roblox.

## [2026-12-01] — Xây dựng Trình phát Mô phỏng 8 Bước từ Microsoft Rewards sang UrBox
- Xây dựng engine trình duyệt giả lập + con trỏ chuột SVG tự động cuộn trang từ `rewards.bing.com/dashboard` xuống Footer → `Order history` → `Order detail` (`URL quy đổi`) → trang `MERIT` (xác minh bảo mật + 2 lần ấn `Reveal Gift Card Code`) → trang `urbox.vn/nhan-qua/...html` → bôi xanh thanh địa chỉ copy link.

## [2026-11-28] — Khởi tạo Dự án & Đẩy lên GitHub
- Thiết kế giao diện Kiểu C (Bảng giá 4 thẻ + Interactive Animated Player bằng code).
- Thiết lập bảng giá ban đầu trong `config.js`: Jollibee 100k (`72k`), GrabMart 100k (`70k`), Overwatch 1000 Coins (`140k`), Roblox 840 (`185k`) & 1050 (`230k`).
- Gắn liên hệ Zalo `0985194873` và Facebook `https://www.facebook.com/trnblng`, tạo repo GitHub `longbtran-dev/website-thu-giftcard`.
