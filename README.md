# Website Báo Giá & Mô Phỏng Hướng Dẫn Thu Giftcard / Voucher Microsoft Rewards

Website hiển thị **Bảng Giá Thu**, **Pop-up Thông Báo Bắt Buộc Đọc Đầu Trang**, **Trạng Thái Đang Thu / Tạm Ngưng**, **Trình Phát Mô Phỏng Thao Tác Bằng Code**, kèm **Trang Quản Trị `/admin`** chỉnh giá trực tiếp trên Vercel.

- **GitHub Repository:** `https://github.com/longbtran-dev/website-thu-giftcard`
- **Triển khai (Hosting):** Vercel (`main` branch).

---

## 1. Cách Chỉnh Giá & Thông Báo Ngay Trên Web (`/admin`)

Khi deploy lên Vercel, để đăng nhập vào `https://<ten-mien-cua-ban>.vercel.app/admin` và bấm **Lưu** cập nhật giá ngay lập tức mà không cần sửa code tay:

1. **Tạo GitHub Token miễn phí (1 phút):**
   - Vào GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Đặt tên bất kỳ, mục **Repository access** chọn **Only select repositories** → chọn `website-thu-giftcard`.
   - Mục **Repository permissions** → tìm dòng **Contents** → chọn **Read and write** → bấm **Generate token** và copy mã token đó.
2. **Cài 2 biến môi trường trên Vercel:**
   - Vào dự án trên Vercel → **Settings** → **Environment Variables** → thêm 2 biến:
     - `ADMIN_PASSWORD` = *(Mật khẩu đăng nhập Admin do bạn tự đặt)*
     - `GITHUB_TOKEN` = *(Dán mã GitHub Token vừa copy ở bước 1)*
   - Bấm **Redeploy** 1 lần để Vercel nhận biến môi trường.
3. Từ đó về sau, mở `/admin` trên điện thoại hoặc máy tính → nhập mật khẩu → sửa giá / trạng thái thu / nội dung Pop-up → bấm **Lưu** là toàn bộ khách vào web thấy giá mới ngay lập tức!

Nếu nhánh đích được bảo vệ, tài khoản sở hữu `GITHUB_TOKEN` cần được phép cập nhật trực tiếp nhánh theo ruleset GitHub. Nhánh đích mặc định là `main`, có thể cấu hình bằng `GITHUB_BRANCH`. Khi GitHub từ chối lưu hoặc một phiên khác đã sửa cấu hình, `/admin` hiển thị lỗi và giữ bản nháp đang sửa trên trang.

*(Ngoài ra bạn vẫn có thể sửa trực tiếp file [`data.json`](data.json) / [`config.js`](config.js) trong code nếu muốn).*

---

## 2. Chạy Thử Trên Máy Cá Nhân (Localhost)

Chạy lệnh sau tại thư mục dự án:

```powershell
node server.js
```

- Trang chủ khách xem: `http://localhost:3000`
- Trang quản trị chỉnh giá: `http://localhost:3000/admin` *(mật khẩu mặc định khi chạy local: `admin123`)*

---

## 3. Tài Liệu Dự Án (Dành cho Developer & AI Agents)
- [`AGENTS.md`](AGENTS.md) — Quy tắc bắt buộc cho AI Agent khi làm việc tiếp trên dự án ("vừa làm vừa sửa docs").
- [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) — Ngữ cảnh nghiệp vụ, nội dung Pop-up đầu trang, chi tiết 4 loại thẻ và quy chuẩn gửi tin nhắn.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Cấu trúc mã nguồn, Serverless API `api/config.js`, trang `/admin`, và cơ chế trình phát mô phỏng.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Nhật ký thay đổi chi tiết của dự án.
