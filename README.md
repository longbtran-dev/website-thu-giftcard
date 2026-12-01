# Website Báo Giá & Mô Phỏng Hướng Dẫn Thu Giftcard / Voucher Microsoft Rewards

Website tĩnh (Static Web App) chuyên hiển thị **Bảng Giá Thu**, **Trạng Thái Đang Thu / Tạm Ngưng**, và **Trình Phát Mô Phỏng Thao Tác Bằng Code (Interactive Code Animation Player)** hướng dẫn khách cách lấy đúng Link/Mã từ Microsoft Rewards và gửi cho shop nhanh gọn trong 1 lần nhắn.

- **GitHub Repository:** `https://github.com/longbtran-dev/website-thu-giftcard`
- **Triển khai (Hosting):** Vercel (Static Deployment từ nhánh `main`).

## Cách sửa nhanh Bảng Giá & Trạng Thái Thu
Mở file [`config.js`](config.js) và chỉnh trực tiếp các trường được chú thích tiếng Việt rõ ràng:
- `shopStatus.isBuying`: `true` (Đang thu bình thường) hoặc `false` (Tạm ngưng thu).
- `cards[i].status`: `"buying"` hoặc `"paused"`.
- `cards[i].tiers`: chỉnh mệnh giá (`label`) và giá thu (`buyPrice`).

Sau khi lưu `config.js`, chỉ cần commit & push lên nhánh `main` (hoặc sửa trực tiếp file `config.js` trên giao diện web GitHub), Vercel sẽ tự động cập nhật trong vài giây.

## Chạy thử trên máy cá nhân (Local Preview)
Dự án thuần HTML/CSS/JS không cần bước build phức tạp. Để chạy server tĩnh tại `http://localhost:3000`:

```powershell
node -e "const http=require('http'),fs=require('fs'),path=require('path');const mime={'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'application/javascript;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};http.createServer((req,res)=>{let p=decodeURIComponent(req.url==='/'?'/index.html':req.url.split('?')[0]);let fp=path.join(process.cwd(),p);fs.readFile(fp,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':mime[path.extname(fp).toLowerCase()]||'application/octet-stream'});res.end(data);});}).listen(3000,'127.0.0.1',()=>console.log('http://localhost:3000'));"
```

## Tài liệu dự án (Dành cho Developer & AI Agents)
- [`AGENTS.md`](AGENTS.md) — Quy tắc bắt buộc cho AI Agent khi làm việc tiếp trên dự án ("vừa làm vừa sửa docs").
- [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) — Ngữ cảnh nghiệp vụ, chi tiết 4 loại thẻ, lỗi khách hay mắc và quy chuẩn gửi tin nhắn.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Cấu trúc mã nguồn, cơ chế hoạt họa con trỏ chuột & trình duyệt giả lập, bộ UI Icon Components.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Nhật ký thay đổi chi tiết của dự án.
