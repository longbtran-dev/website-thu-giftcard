# Website Báo Giá & Mô Phỏng Hướng Dẫn Thu Giftcard / Voucher (`thuvoucher.vn`)

Website chính thức hiển thị **Bảng Giá Thu**, **So Sánh Tỷ Giá Điểm Microsoft Rewards (VNĐ/điểm)**, **Pop-up Nội Quy Bắt Buộc Đọc Đầu Trang**, **Trạng Thái Đang Thu / Tạm Ngưng**, **Trình Phát Mô Phỏng Thao Tác Bằng Code**, kèm **Trang Quản Trị `/admin`** cập nhật bảng giá trực tiếp theo thời gian thực.

- **Website chính thức:** [https://thuvoucher.vn](https://thuvoucher.vn)
- **Trang quản trị (`/admin`):** [https://thuvoucher.vn/admin](https://thuvoucher.vn/admin)
- **GitHub Repository:** [https://github.com/longbtran-dev/website-thu-giftcard](https://github.com/longbtran-dev/website-thu-giftcard)
- **Triển khai (Production):** Máy chủ VPS riêng chạy HTTPS tự động qua tên miền `thuvoucher.vn` (cùng hệ sinh thái với Hệ thống Tổng Kho [`kho.thuvoucher.vn`](https://kho.thuvoucher.vn)).

---

## 1. Cách Chỉnh Giá & Thông Báo Ngay Trên Web (`/admin`)

Truy cập trực tiếp **`https://thuvoucher.vn/admin`** trên điện thoại hoặc máy tính để đăng nhập bằng mật khẩu quản trị (`ADMIN_PASSWORD`) và bấm **Lưu**:

- Cập nhật tức thì **giá thu**, **mốc điểm Microsoft Rewards**, **trạng thái Đang thu / Tạm ngưng** và **nội dung Pop-up đầu trang** mà không cần sửa code tay.
- Dữ liệu cấu hình được lưu trực tiếp trên máy chủ (`data.json`) hoặc đồng bộ về nhánh `main` qua `GITHUB_TOKEN` (tuỳ môi trường cấu hình).
- Ngoài giao diện `/admin`, vẫn có thể chỉnh trực tiếp file [`data.json`](data.json) / [`config.js`](config.js) trong kho mã nguồn.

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

- [`AGENTS.md`](AGENTS.md) — Quy tắc bắt buộc cho AI Agent khi làm việc tiếp trên dự án (*"vừa làm vừa sửa docs"*).
- [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) — Ngữ cảnh nghiệp vụ, nội dung Pop-up đầu trang, chi tiết các loại thẻ và quy chuẩn gửi tin nhắn.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Cấu trúc mã nguồn, API cấu hình, trang `/admin`, và cơ chế trình phát mô phỏng.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Nhật ký thay đổi chi tiết của dự án.