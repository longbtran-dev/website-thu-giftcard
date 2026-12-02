# AI Agent Instructions (`AGENTS.md`)

Tài liệu này dành cho mọi AI Coding Agent (Antigravity, Claude Code, Cursor, Codex, Windsurf, Copilot...) khi tiếp nhận và làm việc tiếp trên repository này.

## Quy tắc bắt buộc ("Vừa làm vừa sửa Docs")
1. **Đọc tài liệu trước khi sửa code:** Trước khi thực hiện bất kỳ thay đổi nào, hãy đọc lần lượt:
   - [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) — Mục tiêu kinh doanh, bảng giá, quy tắc thu từng loại thẻ và các yêu cầu UX cụ thể của chủ shop.
   - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Kiến trúc file, cơ chế hoạt động của trình phát mô phỏng bằng code (`app.js`), hệ thống SVG Icon Components và cách thêm/sửa thẻ.
   - [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Lịch sử các quyết định thiết kế và thay đổi qua từng phiên làm việc.
2. **Luôn cập nhật Docs song song với Code:** Bất kỳ khi nào bạn thay đổi giá, thêm/bớt loại voucher, đổi font, đổi giao diện hay sửa các bước mô phỏng trong code, bạn **BẮT BUỘC** phải cập nhật lại `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md` và ghi thêm mục mới vào `docs/CHANGELOG.md` ngay trong cùng lần làm việc để AI tiếp theo không bao giờ bị mất ngữ cảnh.

## Ràng buộc thiết kế & nghiệp vụ quan trọng
- **Không có tính năng gửi/nhận mã trực tiếp trên web:** Website chỉ là trang **hiển thị bảng giá, trạng thái thu, Pop-up nội quy bắt buộc đầu trang và trình phát mô phỏng hướng dẫn bằng code** (triển khai trên Vercel kèm trang quản trị `/admin` riêng cho chủ shop). Khách xem xong sẽ tự nhắn qua Zalo (`0985194873`) hoặc Facebook (`https://www.facebook.com/trnblng`).
- **Pop-up thông báo bắt buộc mỗi lần mở web:**
  - Hiện ngay khi khách vào trang, **mỗi lần mở/tải lại web đều bắt buộc đọc hết và tích xác nhận lại** (không lưu localStorage bỏ qua).
  - Nhấn mạnh không hỏi *"Có/còn online hay không?"*, *"Còn thu hay không?"*, *"Giá bao nhiêu?"*, và cam kết nếu có thay đổi giá thì chủ shop sẽ chủ động thông báo trước khi thanh toán.
- **Cơ chế chỉnh giá qua `/admin`:** Dữ liệu động nằm ở `data.json` (đồng bộ fallback trong `config.js`), được đọc/ghi qua Serverless API `api/config.js` (trên Vercel xác thực bằng `ADMIN_PASSWORD` và lưu thẳng vào GitHub qua `GITHUB_TOKEN`; trên localhost chạy qua `node server.js`).
- **Font chữ & Giao diện chủ đạo:** Phong cách editorial neo-brutalist sáng theo tông **Bing / Microsoft Rewards** (nền `#FFFFFF` / `#F4F7FB` / `#EFF6FF`, mực `#0F172A`, nhấn **Bing Blue `#0067B8`** & **Rewards Gold `#FEF3C7`/`#92400E`**, thẻ `brutal-card` viền navy bóng cứng). Sử dụng bộ font **`Be Vietnam Pro`** (chính), **`Fraunces`** (serif nghiêng editorial) và **`IBM Plex Mono`** (nhãn kỹ thuật/tỷ giá) qua Google Fonts.
- **Hệ thống Icon:** Sử dụng **SVG UI Icon Components** sắc nét (Lucide-style SVGs + Zalo/Facebook brand SVGs + ảnh thẻ thật trong `assets/`), tránh dùng emoji thô trên giao diện chính. Trình duyệt giả lập Microsoft Rewards giữ nguyên giao diện mặc định quen thuộc của Microsoft Rewards để khách dễ nhận diện.
- **Quy chuẩn hướng dẫn gửi tin nhắn cho Shop (Cực kỳ quan trọng):**
  - Khách **không cần** gõ câu chào hay *"Mình bán voucher..."*, và **không hiển thị tin nhắn Shop reply lại** trong khung mô phỏng.
  - Thứ tự gửi thẳng trong 1 lần nhắn (với **khách giao dịch lần đầu**):
    1. **Gửi thẳng Link hoặc Mã** (riêng Roblox gửi kèm thêm 2 ảnh bằng chứng: Ảnh bảng `Order detail` trên web MS Rewards + Ảnh màn hình Gmail thư từ Microsoft gửi về).
    2. **Gửi số điện thoại:** hiển thị mẫu `09xxxxxxxx` *(chỉ cần gửi ở lần đầu tiên, từ lần thứ 2 trở đi không cần gửi lại SĐT)*.
    3. **Gửi ảnh mã QR ngân hàng:** hiển thị **hình mẫu QR Bank** có ghi rõ chữ **`QR BANK CỦA BẠN`** ngay trên ảnh *(từ lần sau nếu khách đổi sang tài khoản ngân hàng khác thì gửi lại QR Bank mới)*.
