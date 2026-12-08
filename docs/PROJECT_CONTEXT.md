# Ngữ Cảnh Dự Án & Quy Tắc Nghiệp Vụ (`PROJECT_CONTEXT.md`)

## 1. Bài toán thực tế cần giải quyết
Chủ shop thu mua các loại Voucher & Giftcard đổi từ **Microsoft Rewards**. Trước khi có website này, quá trình giao dịch qua tin nhắn gặp 3 vấn đề gây mất rất nhiều thời gian cho cả 2 bên:
1. Khách nhắn *"Bạn còn thu voucher XXX không?"* rồi thoát ra, đợi chủ shop online trả lời, sau đó chủ shop lại phải đợi khách online lại mới gửi mã.
2. Khách thường xuyên hỏi giá lẻ tẻ.
3. Khách gửi **sai định dạng link** (ví dụ gửi link lịch sử `rewards.bing.com/redeem/orderhistory` hoặc link trung gian `gift.shopmygiftcards.com/...` chưa giải Captcha/chưa mở khóa), gửi thiếu ảnh bằng chứng nguồn gốc (đối với Roblox), hoặc quên gửi kèm QR Ngân hàng + SĐT xác minh ngay từ đầu.

**Giải pháp của Website:**
- Không nhận/xử lý giao dịch gửi thẻ trên web (khách xem xong gửi qua Zalo/Facebook).
- **Pop-up Thông báo Bắt buộc mỗi lần vào web:** Hiện ngay khi mở trang, không cho tắt ngang; khách phải đọc hết nội dung (không hỏi *"Có/còn online không?"*, *"Còn thu hay không?"*, *"Giá bao nhiêu?"*, vì mọi thứ đều công khai và nếu có đổi giá shop sẽ chủ động báo trước khi thanh toán) rồi **tích xác nhận đã đọc & hiểu rõ** mới vào được web. Mỗi lần mở/tải lại trang đều yêu cầu tích lại để khách ghi nhớ.
- **Trang Quản trị `/admin` dành riêng cho chủ shop:** Đăng nhập bằng mật khẩu (`ADMIN_PASSWORD` trên Vercel, tự lưu phiên tạm thời trong `sessionStorage` để không phải nhập lại mật khẩu khi F5 tab) để chỉnh giá thu, trạng thái và nội dung pop-up; hỗ trợ tự định dạng nhanh tiền VNĐ (`72000` hoặc `72k` → `72.000đ`) và các nút tăng/giảm nhanh `−5k / −1k / +1k / +5k` ngay dưới mỗi dòng mệnh giá. Mỗi lần lưu thành công cập nhật cả `data.json` và `config.js` trong một commit GitHub. Nếu nhánh chặn token hoặc phiên chỉnh sửa đã cũ, trang giữ bản nháp để chủ shop sao chép và xử lý.
- Sử dụng **Trình Phát Video Bằng Code (Interactive Animated Browser Player)** mô phỏng trực tiếp giao diện Microsoft Rewards → Order history → cách lấy đúng Link/Mã → cách gửi tin nhắn qua Zalo/Facebook (hỗ trợ phím tắt `←` / `→` / `Space` trên PC, vuốt ngang cảm ứng trên điện thoại). Bước cuối minh họa giao dịch lần đầu và có đường dẫn tới mục **Cần gửi gì?**.
- **Link chia sẻ riêng cho từng hướng dẫn (`/jollibee`, `/grabmart`, `/overwatch`, `/roblox` và `?card=<id>`):** Chủ shop có thể bấm nút **Sao chép link** ngay trên thanh đầu trình phát (hoặc trong từng thẻ tại `/admin`) để gửi cho khách. Khi khách mở link (ví dụ `/roblox`), trang chọn sẵn **Giftcard Roblox**, vẫn hiện Pop-up nội quy bắt buộc đọc & tích xác nhận đầu tiên, và ngay khi bấm xác nhận đóng Pop-up sẽ tự động cuộn mượt thẳng xuống khung mô phỏng hướng dẫn của thẻ đó (bắt đầu từ Bước 1).
- **Bảng giá, Bộ tính nhanh tổng tiền gộp 4 ô, Bố cục tối ưu cho PC (`1320px`), Tự cuộn thông minh & Spotlight Tutorial cho người mới:**
  - Nới rộng khung hiển thị trên PC lên `1320px` kết hợp thang cỡ chữ lớn dễ đọc cho font `Quicksand` (`14px–15.5px` cho nội dung chính, `18px` cho con số tỷ giá thu mua), thu gọn chiều cao khối Hero đầu trang (tích hợp nút `Sao chép SĐT` ngay trên tiêu đề hộp liên hệ), đồng thời tự động ghim cụm nút nhanh `Zalo` / `Facebook` lên thanh trạng thái đỉnh trang khi khách cuộn qua khỏi phần đầu trang.
  - Hiển thị giờ Việt Nam của lần gần nhất thay đổi giá hoặc mệnh giá. Ngay dưới lưới bảng giá có thanh **Tính nhanh tổng tiền nhận được** nổi bật, xếp đúng **4 ô tương ứng 4 thương hiệu** (thẻ có nhiều mệnh giá như Jollibee 100k/200k hoặc Roblox 840/1050 hiển thị thành nhiều hàng cộng trừ ngay bên trong cùng 1 ô đó) kèm cặp nút **Mở Zalo gửi mã / Mở Facebook** ngay tại chân bảng tính.
  - Thanh chọn các bước mô phỏng (`B1..B8`) nằm gọn thẳng tắp trên 1 hàng ngang duy nhất trên PC; mục **Cần gửi gì?** đóng khung trực quan theo từng thẻ bước đánh số `1 – 2 – 3` (nhấn mạnh rõ hộp lưu ý 2 ảnh xác thực cho Roblox).
  - Khi bấm vào bất kỳ thẻ nào trên Bảng giá (kể cả trên máy tính) hoặc bấm chuyển các bước `B1..B8` khi màn hình mô phỏng đang khuất, trang tự động lướt mượt xuống đúng khu vực Hướng dẫn lấy mã.
  - Có tính năng **Hướng dẫn dùng web (`#onboarding-tour` — Spotlight Tutorial 5 bước, bao gồm bước tự bung mở mẫu Bảng tính tổng tiền)** tự mở 1 lần cho khách lần đầu ghé trang sau khi đóng Pop-up nội quy (và có nút `Hướng dẫn dùng web` trên thanh đầu trang để xem lại bất cứ lúc nào; riêng Pop-up nội quy vẫn hiện bắt buộc mỗi lần tải trang).
  - Thẻ tạm ngưng hiển thị huy hiệu trạng thái tối giản kiểu Linear kèm thanh thông báo ngữ cảnh (`#stage-paused-card-banner`); trang `/admin` hỗ trợ các nút chọn nhanh mẫu trạng thái 1 chạm.
- **Bộ kiểm tra định dạng Link / Mã offline (`#format-checker-box`):** Đặt ngay trong mục **Cần gửi gì?**, chạy 100% trên trình duyệt người dùng (không gửi dữ liệu đi đâu) để phát hiện tức thì lỗi dán nhầm link `rewards.bing.com`, link trung gian `shopmygiftcards.com` chưa mở khóa, hoặc xác nhận đúng chuẩn mã `UB...` / link `urbox.vn` / link `wogi.gifts/.../activate` / mã Code Overwatch / PIN Roblox trước khi khách nhắn qua Zalo/Facebook.
- **Kho Ảnh Bằng Chứng Thanh Toán Thực Tế Phân Theo Từng Khu Loại Thẻ (`#proofs-section`, `/proofs` / `/bill` & Smart Auto-Blur trong `/admin`):**
  - Tại `/admin`, chủ shop chọn khu vực loại thẻ (`Voucher Jollibee`, `Voucher GrabMart`, `Overwatch Coins`, `Giftcard Roblox` hoặc `Chung`) rồi kéo thả hàng loạt (10 – 1.000+ ảnh đoạn chat/bill cùng lúc) hoặc bấm `Ctrl + V` dán ảnh (hỗ trợ đổi khu từng ảnh, đổi khu cả hàng đợi hoặc chuyển khu hàng loạt cho ảnh đã đăng). Hệ thống **Smart Auto-Blur** ngay trên trình duyệt tự động nhận diện và làm mờ 100% thông tin nhạy cảm của khách (Tên + Avatar đầu đoạn chat, thanh ghim ảnh/QR, cột Avatar tròn bên trái, tin nhắn SĐT gạch chân, toàn bộ thẻ ảnh VietQR + STK bên trái, vùng Họ tên/STK người nhận bên dưới số tiền trên Bill chuyển khoản và thanh nhắc sinh nhật cuối chat) để bảo vệ nguồn cung khách hàng trước đối thủ cạnh tranh, đồng thời giữ sắc nét 100% dấu tích thành công và con số tiền chuyển khoản, kèm công cụ **Bút quẹt che bổ sung 1 chạm** và tự động nén chuẩn `WebP` (`~35KB/ảnh`).
  - Ngoài trang chủ, khu vực **Lịch sử chuyển khoản thành công (`#proofs-section`)** chia thành thanh Tab khu vực riêng cho từng loại thẻ (`Tất cả`, `Jollibee`, `GrabMart`, `Overwatch`, `Roblox` kèm bộ đếm số lượng từng khu và nhãn logo trên từng ảnh), hỗ trợ trượt ngang hoặc mở dạng lưới, tự động phân trang `12 ảnh / lượt` (chịu tải hàng ngàn ảnh không gây lag) và khung xem ảnh phóng to Lightbox.
- **Khu vực Chia sẻ Mã nguồn & Tiện ích cày điểm miễn phí (`#reward-tool-section`, link nhanh `/tool` & Công tắc Mở/Khóa trong `/admin`):** Giới thiệu tiện ích **`Bing Auto Search`** (`https://github.com/longbtran-dev/bing-auto-search` — Extension Manifest V3 trên Edge & Chrome do chính chủ shop phát triển hỗ trợ khách hàng tự động làm nhiệm vụ Microsoft Rewards hằng ngày), kèm nút `Tool cày điểm` trên thanh đỉnh trang và 3 bước hướng dẫn cài đặt nhanh trên PC. Hỗ trợ **chế độ Khóa / Mở các nút mã nguồn (`rewardTool.isLocked`, hiện mặc định đang Khóa)** điều khiển trực tiếp từ `/admin`: khi khóa sẽ gỡ thuộc tính `href` của toàn bộ nút *Xem Mã Nguồn*, *Tải Bản `.zip`*, nhãn repo và khóa nút *Sao chép link GitHub* kèm dải thông báo tùy chỉnh.
- **Mục Hỏi – Đáp nhanh thu gọn (`#faq-section` — 4 câu cuối trang):** Giải đáp sẵn dưới dạng thanh accordion thu gọn cho 4 thắc mắc phổ biến (gửi mã ban đêm/lúc shop chưa online vẫn nhận và thanh toán khi online; thời gian chuyển khoản trung bình `2 – 8 tiếng` tùy lượng đơn; lý do riêng Roblox cần đủ 2 ảnh xác thực vì mã PIN không kiểm tra trước được mà chỉ biết khi nạp trực tiếp; lý do giao dịch lần đầu cần SĐT để xác minh chống gian lận/scam và liên hệ kịp thời khi mã phát sinh sự cố).
- **Logo Tab Trình Duyệt (Favicon) & Open Graph Preview (`assets/favicon.svg`, `assets/favicon.png`, `assets/og-banner.png`):** Biểu tượng nhận diện riêng của `thuvoucher.vn` thiết kế dạng Vector sắc nét (khung vuông bo góc Obsidian viền phản quang Sky–Emerald, thẻ phụ xếp nghiêng phía sau tượng trưng giao dịch đa thẻ và tấm thẻ Voucher khuyết bán nguyệt hai cạnh chứa dấu tích chữ `V` xác thực chính giữa — nổi bật rõ trên cả thanh Tab chế độ Tối lẫn Sáng từ kích thước `16×16` đến `128×128` RGBA, kèm `?v=20261208`). Đồng bộ biểu tượng này lên ảnh bìa xem trước `1200×630` kết xuất độ phân giải `2x Retina` theo ngôn ngữ **Double-Bezel Obsidian & Editorial Split** (`https://thuvoucher.vn/assets/og-banner.png?v=20261208v5`) khi chia sẻ qua Zalo hoặc Facebook Messenger.
- **Chặn thao tác mở F12 / Inspect / View-Source thông thường:** Trang khách chặn phím `F12`, các tổ hợp mở DevTools (`Ctrl+Shift+I/J/C/K`, `Cmd+Option+I/J/C/K/U`), xem mã nguồn (`Ctrl+U`), lưu trang (`Ctrl+S`) và menu chuột phải trên giao diện (riêng ô nhập văn bản vẫn cho phép chuột phải để khách **Dán** mã kiểm tra). Mã giao diện vẫn được trình duyệt tải về để hiển thị.

---

## 2. Thông tin Liên hệ Chính thức của Shop
- **Zalo:** `0985194873` (`https://zalo.me/0985194873`)
- **Facebook:** `https://www.facebook.com/trnblng` (`fb.com/trnblng`)

---

## 3. Danh mục 4 Sản phẩm, Bảng Giá & Yêu cầu Gửi riêng biệt

| Sản phẩm | Mệnh giá & Phụ đề thẻ | Giá thu hiện tại | Thứ khách cần gửi từ Microsoft Rewards | Lỗi sai cần cảnh báo tránh |
|---|---|---|---|---|
| **Voucher Jollibee** (`jollibee`) | Voucher `100.000đ` & `200.000đ` (`Microsoft Rewards`) | `100k` → **`72.000đ`**<br>`200k` → **`144.000đ`** | Đường link UrBox cuối cùng (`https://urbox.vn/nhan-qua/....html`) **HOẶC** copy mã `UB100xxxxx` gửi trực tiếp đều được | Không gửi link `rewards.bing.com/...` hoặc link trung gian `gift.shopmygiftcards.com/...` chưa mở khóa |
| **Voucher GrabMart** (`grabmart`) | Voucher `100.000đ` (`Microsoft Rewards`) | **`70.000đ`** | Giải Captcha & ấn `Reveal Gift Card Code` trên MERIT để qua trang `wogi.gifts`, sau đó copy đường **Link Active** (`https://wogi.gifts/redeem/.../activate`) | Không gửi link `rewards.bing.com/...`, không gửi link trung gian `gift.shopmygiftcards.com/...`, không bấm *"Đánh dấu đã sử dụng"* |
| **Overwatch Coins** (`overwatch`) | `1000 Coins` (`Microsoft Rewards`) | **`137.000đ`** | Ấn nút Copy lấy trực tiếp **Mã Code** (ví dụ `NDWW-8LLF-P8P9G-L8QW-85XR`) trong bảng `Order detail` | Không gửi link web thay cho mã code, không gửi ảnh mờ không copy mã chữ |
| **Giftcard Roblox** (`roblox`) | `840 Robux` / `1050 Robux` (`Microsoft Rewards`; trong mô phỏng MS Rewards hiển thị `Roblox Digital Card`, **không** để chữ `400 Robux`) | `840 R$` → **`185.000đ`**<br>`1050 R$` → **`234.000đ`** | Bộ 3: **Mã PIN** (`NKLH2-BPRER-88W8N`) + **Ảnh chụp màn hình bảng `Order detail` trên web MS Rewards** + **Ảnh chụp màn hình Email từ Microsoft gửi về trên Gmail** | Không gửi mỗi mã PIN thiếu 2 ảnh bằng chứng (Web MS + Mail Microsoft) |

---

## 4. Quy chuẩn Khung Chat Gửi Tin Nhắn cho Shop (Áp dụng cho mọi loại thẻ)
Chủ shop yêu cầu hướng dẫn khách gửi cực kỳ ngắn gọn, đi thẳng vào dữ liệu cần check:
- **Mục Cần gửi gì?** hiển thị yêu cầu của thẻ đang chọn theo hai chế độ **Lần đầu** và **Đã từng giao dịch**. Nút mở Zalo/Facebook chỉ xuất hiện khi thẻ đang thu.
- **Với khách giao dịch lần đầu tiên:**
  1. **Tin nhắn 1:** Gửi **thẳng Link hoặc Mã** (không cần viết câu mở đầu như *"Mình bán voucher..."*). Với Roblox thì gửi kèm luôn 2 ảnh bằng chứng (Ảnh `Order detail` Web MS + Ảnh Gmail thư Microsoft).
  2. **Tin nhắn 2:** Gửi số điện thoại xác minh chính chủ theo mẫu **`09xxxxxxxx`**.
  3. **Tin nhắn 3:** Gửi **Ảnh mã QR Ngân hàng** nhận tiền (trên giao diện mô phỏng hiển thị một thẻ hình QR mẫu bằng SVG có ghi rõ chữ **`QR BANK CỦA BẠN`** ngay trên ảnh).
- **Với khách quen (giao dịch từ lần thứ 2 trở đi):**
  - **Không cần** gửi lại Số điện thoại nữa.
  - Chỉ cần gửi thẳng Link/Mã (+ 2 ảnh bằng chứng nếu là Roblox).
  - Nếu khách **đổi sang tài khoản ngân hàng khác** thì gửi kèm **QR Bank mới**.
- **Lưu ý giao diện mô phỏng Chat:** **Không** hiển thị bong bóng tin nhắn Shop reply lại ở dưới cùng.

---

## 5. Phong cách Giao diện & Ngôn ngữ Truyền đạt (UI / Copywriting Preferences)
- **Thẩm mỹ Linear Obsidian + Subtle Brand Glow (Phương án A):**
  - Sử dụng nền đen xám khói chuẩn Linear (`#08090a` / `#0f1013` / `#131519`), viền kính siêu mảnh `1px rgba(255,255,255,0.075)`, tiêu đề phủ ánh bạc tinh tế và chữ trắng bạc `#f7f8f8` sắc nét (loại bỏ hoàn toàn bảng màu xanh-vàng-đỏ rối mắt kiểu template AI cũ).
  - Điểm xuyết hiệu ứng tương tác tinh tế kiểu Magic UI / Aceternity UI / Motion chạy thuần trên GPU Compositor (`120fps` không giật khựng): ánh sáng **Mouse Spotlight** tiết lưu theo `requestAnimationFrame`, **GPU Border Beam** (`transform: rotate`) kèm quầng sáng nhẹ theo màu thương hiệu của thẻ đang chọn (`--card-accent`), **Sliding Pill** trượt vật lý lò xo liên tục giữa các tab chuyển thẻ / các bước mô phỏng (`B1..B8`) / chế độ khách, hiệu ứng chuyển cảnh **Web Animations API (`Element.animate`)** thuần `opacity` + `translate3d` (không dùng `backdrop-filter` hay `filter: blur` gây tụt FPS), và **Skeleton Shimmer** lúc tải cấu hình.
- **Giọng văn chuyên nghiệp, lịch sự, dứt khoát:** Mọi thông báo (từ Pop-up đầu trang, thanh trạng thái, bảng giá cho đến chú thích từng bước mô phỏng) đều dùng ngôn ngữ rõ ràng, tự nhiên và tôn trọng người bán (*"Hệ thống đang mở thu"*, *"Đường dẫn chuẩn cần sao chép"*, *"Ảnh xác thực nguồn gốc"*, *"Cam kết minh bạch tỷ giá"*), tránh câu chữ cộc lốc hoặc khẩu ngữ lủng củng.
- **Hiệu năng Pop-up mượt tuyệt đối (Zero-lag Modal):** Pop-up đầu trang dùng lớp nền đặc độ tương phản cao (không dùng `backdrop-filter: blur` toàn màn hình gây tụt FPS) và khóa toàn bộ hiệu ứng động phía sau cho tới khi khách bấm xác nhận.
- **Font chữ:** **`Quicksand`** tự host trực tiếp trong `assets/fonts/*.woff2` (Variable Font `300–700`, đầy đủ tiếng Việt & Latin) kết hợp `font-synthesis: none`, đảm bảo 100% chữ trên toàn trang (kể cả nhãn cảnh báo trên thanh địa chỉ trình duyệt giả lập và môi trường trình duyệt nội bộ chặn mạng ngoài) luôn hiển thị chuẩn nét tròn đặc trưng của Quicksand.
- **Icons & Hình ảnh:**
  - Dùng **SVG UI Icon Components** chuyên nghiệp thay cho emoji văn bản rời rạc trên các nút bấm, thẻ bảng giá, cảnh báo và hướng dẫn.
  - Giữ nguyên giao diện mặc định chân thực của **Microsoft Rewards / MERIT / UrBox / wogi.gifts / Gmail** bên trong khung trình duyệt giả lập để khách đối chiếu giống 100% thực tế.
  - Sử dụng tách biệt 2 nhóm tài nguyên hình ảnh trong `assets/`:
    - **Logo thương hiệu & kênh liên hệ (`assets/logo-jollibee.png`, `assets/logo-grabmart.png`, `assets/logo-overwatch.png`, `assets/logo-roblox.png`, `assets/logo-zalo.png`, `assets/logo-facebook.png`):** Hiển thị trên tiêu đề thẻ bảng giá (`.price-card` — tối giản không kèm dòng phụ đề dưới tên thẻ), thanh tab chuyển nhanh (`#player-quick-tabs`), toàn bộ nút liên hệ Zalo / Facebook và trang quản trị (`/admin`).
    - **Ảnh thẻ thực tế (`assets/jollibee.png`, `assets/grabmart.jpg`, `assets/grabmart-logo.png`, `assets/overwatch.png`, `assets/roblox.png`):** Giữ nguyên 100% bên trong các bước hướng dẫn thao tác (Order history, Order detail, MERIT, UrBox, wogi.gifts, ảnh bằng chứng mẫu Roblox).
