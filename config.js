// ============================================================================
// FILE CẤU HÌNH BẢNG GIÁ & TRẠNG THÁI THU (CHỈ CẦN SỬA SỐ LIỆU Ở ĐÂY)
// ============================================================================
// Hướng dẫn sửa nhanh:
// 1. Đổi trạng thái toàn shop: sửa shopStatus.isBuying thành true (Đang thu) hoặc false (Tạm ngưng)
// 2. Đổi trạng thái từng loại thẻ: sửa status thành "buying" (Đang thu) hoặc "paused" (Tạm ngưng)
// 3. Đổi giá thu: sửa trực tiếp giá trong mảng tiers của từng thẻ bên dưới.
// ============================================================================

window.SITE_CONFIG = {
  shopName: "THU VOUCHER & GIFTCARD MS REWARDS",
  lastUpdated: "Cập nhật hàng ngày",
  shopStatus: {
    isBuying: true,
    onlineText: "ĐANG THU BÌNH THƯỜNG — GỬI ĐỦ THÔNG TIN LÀ CHUYỂN KHOẢN NGAY",
    pausedText: "TẠM NGƯNG THU — VUI LÒNG QUAY LẠI SAU"
  },
  contact: {
    zaloPhone: "0985194873",
    zaloDisplay: "0985.194.873",
    zaloUrl: "https://zalo.me/0985194873",
    facebookName: "fb.com/trnblng",
    facebookUrl: "https://www.facebook.com/trnblng"
  },
  cards: [
    {
      id: "jollibee",
      name: "Voucher Jollibee",
      shortName: "Jollibee",
      icon: "🍗",
      accentColor: "#ef4444",
      badgeText: "Microsoft Rewards",
      status: "buying", // "buying" = Đang thu | "paused" = Tạm ngưng
      requirementSummary: "Gửi Link UrBox (hoặc mã UB100...) + QR + SĐT",
      tiers: [
        { label: "Voucher 100.000đ", buyPrice: "72.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Link UrBox (https://urbox.vn/nhan-qua/....html) HOẶC copy mã UB100xxxxx gửi trực tiếp đều được",
        "Ảnh mã QR Ngân hàng nhận tiền của bạn",
        "Số điện thoại chính chủ để kiểm tra nguồn gốc & xác minh danh tính"
      ],
      doNotSend: [
        "KHÔNG gửi link trung gian MERIT chưa mở khóa (gift.shopmygiftcards.com/...)",
        "KHÔNG gửi link trang lịch sử Microsoft Rewards (rewards.bing.com/redeem/orderhistory)",
        "KHÔNG nhắn 'Shop ơi còn thu không?' rồi chờ shop rep mới gửi"
      ],
      chatTemplate: "Mình bán Voucher Jollibee 100k (Giá thu 72k):\n- Link UrBox / Mã UB100...: [Dán link urbox.vn hoặc mã UB100xxxxx vào đây]\n- SĐT xác minh: [Điền SĐT của bạn]\n(Kèm ảnh QR Ngân hàng bên dưới)"
    },
    {
      id: "grabmart",
      name: "Voucher GrabMart",
      shortName: "GrabMart",
      icon: "🛒",
      accentColor: "#22c55e",
      badgeText: "Microsoft Rewards",
      status: "buying",
      requirementSummary: "Gửi Link Active + QR Bank + SĐT",
      tiers: [
        { label: "Voucher 100.000đ", buyPrice: "70.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Link Active voucher GrabMart chuẩn",
        "Ảnh mã QR Ngân hàng nhận tiền của bạn",
        "Số điện thoại chính chủ để kiểm tra nguồn gốc & xác minh danh tính"
      ],
      doNotSend: [
        "KHÔNG gửi link trang Microsoft Rewards hoặc link lỗi chưa phải link Active",
        "KHÔNG gửi mỗi ảnh chụp mà không gửi đường link Active",
        "KHÔNG nhắn hỏi chờ shop online mới gửi link"
      ],
      chatTemplate: "Mình bán Voucher GrabMart 100k (Giá thu 70k):\n- Link Active: [Dán link active vào đây]\n- SĐT xác minh: [Điền SĐT của bạn]\n(Kèm ảnh QR Ngân hàng bên dưới)"
    },
    {
      id: "overwatch",
      name: "Overwatch Coins",
      shortName: "Overwatch",
      icon: "🎮",
      accentColor: "#f97316",
      badgeText: "Microsoft Rewards",
      status: "buying",
      requirementSummary: "Chỉ cần gửi Mã Code + QR Bank + SĐT",
      tiers: [
        { label: "1000 Overwatch Coins", buyPrice: "140.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Mã Code 1000 Overwatch Coins (Copy dạng chữ/số rõ ràng)",
        "Ảnh mã QR Ngân hàng nhận tiền của bạn",
        "Số điện thoại chính chủ để kiểm tra nguồn gốc & xác minh danh tính"
      ],
      doNotSend: [
        "KHÔNG gửi ảnh chụp mờ mất chữ mà không copy mã code ra tin nhắn",
        "KHÔNG gửi đường link web Microsoft Rewards thay cho mã code",
        "KHÔNG quên gửi kèm QR Bank và SĐT"
      ],
      chatTemplate: "Mình bán Giftcard Overwatch 1000 Coins (Giá thu 140k):\n- Mã Code: [Dán mã code vào đây]\n- SĐT xác minh: [Điền SĐT của bạn]\n(Kèm ảnh QR Ngân hàng bên dưới)"
    },
    {
      id: "roblox",
      name: "Giftcard Roblox",
      shortName: "Roblox",
      icon: "🧱",
      accentColor: "#3b82f6",
      badgeText: "Microsoft Rewards",
      status: "buying",
      requirementSummary: "Mã Code + Ảnh lịch sử Web + Ảnh Mail MS + QR + SĐT",
      tiers: [
        { label: "840 Robux", buyPrice: "185.000đ", note: "Đang thu mạnh" },
        { label: "1050 Robux", buyPrice: "230.000đ", note: "Đang thu mạnh" }
      ],
      mustSend: [
        "Mã Code Giftcard Roblox (840 hoặc 1050 Robux)",
        "Ảnh chụp bằng chứng đã đổi thưởng trong website Microsoft Rewards (Order History)",
        "Ảnh chụp Email từ Microsoft gửi mã code về hộp thư",
        "Ảnh mã QR Ngân hàng nhận tiền + Số điện thoại chính chủ để xác minh"
      ],
      doNotSend: [
        "KHÔNG gửi mỗi mã code không có 2 ảnh bằng chứng (Web MS Rewards + Email MS)",
        "KHÔNG gửi ảnh bị che/cắt mất thông tin đơn đổi thưởng",
        "KHÔNG gửi thiếu QR Ngân hàng và SĐT xác minh"
      ],
      chatTemplate: "Mình bán Giftcard Roblox (840R$ = 185k / 1050R$ = 230k):\n- Mã Code: [Dán mã code Roblox vào đây]\n- SĐT xác minh: [Điền SĐT của bạn]\n(Đính kèm 3 ảnh: 1. Ảnh lịch sử đổi trên Web MS + 2. Ảnh Mail từ Microsoft gửi về + 3. Ảnh QR Ngân hàng)"
    }
  ]
};
