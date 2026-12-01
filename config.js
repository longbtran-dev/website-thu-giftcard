// ============================================================================
// FILE CẤU HÌNH BẢNG GIÁ & TRẠNG THÁI THU (CHỈ CẦN SỬA SỐ LIỆU Ở ĐÂY)
// ============================================================================
// Hướng dẫn sửa nhanh:
// 1. Đổi trạng thái toàn shop: sửa shopStatus.isBuying thành true (Đang thu) hoặc false (Tạm ngưng)
// 2. Đổi trạng thái từng loại thẻ: sửa status thành "buying" (Đang thu) hoặc "paused" (Tạm ngưng)
// 3. Đổi giá thu: sửa trực tiếp giá trong mảng tiers của từng thẻ bên dưới.
// Lưu ý: Sau khi thay đổi nghiệp vụ/giá mới, nhớ cập nhật docs/PROJECT_CONTEXT.md & docs/CHANGELOG.md.
// ============================================================================

window.SITE_CONFIG = {
  shopName: "THU VOUCHER & GIFTCARD MS REWARDS",
  lastUpdated: "Cập nhật hàng ngày",
  shopStatus: {
    isBuying: true,
    onlineText: "ĐANG THU BÌNH THƯỜNG — GỬI ĐỦ THÔNG TIN LÀ CHUYỂN KHOẢN NGAY",
    pausedText: "TẠM NGƯNG THU — VUI LÒNG QUAY LẠI SAU"
  },
  popupNotice: {
    enabled: true,
    badge: "THÔNG BÁO QUAN TRỌNG TRƯỚC KHI GIAO DỊCH",
    title: "Vui lòng đọc kỹ để tránh làm mất thời gian của cả 2 bên!",
    forbiddenQuestions: [
      "Có / còn online hay không?",
      "Còn thu hay không?",
      "Giá bao nhiêu?"
    ],
    items: [
      "Vui lòng ĐỪNG nhắn hỏi các câu trên rồi chờ đợi! Tất cả trạng thái thu, bảng giá và mô phỏng cách lấy Link/Mã tôi đều đã để PUBLIC (công khai) rõ ràng ngay trên website này.",
      "Nếu có bất kỳ thay đổi nào về giá tại thời điểm bạn gửi, tôi sẽ CHỦ ĐỘNG THÔNG BÁO TRƯỚC KHI THANH TOÁN cho người bán — nên bạn cứ yên tâm gửi thẳng không cần hỏi trước.",
      "Khi thấy trạng thái ĐANG THU trên web, hãy làm đúng theo hướng dẫn mô phỏng và gửi thẳng: Link/Mã → SĐT 09xxxxxxxx (chỉ cần gửi ở lần đầu) → Ảnh QR Bank của bạn."
    ],
    checkboxLabel: "Tôi đã đọc hết và hiểu rõ toàn bộ nội dung trên (Không nhắn hỏi lại những thông tin đã công khai trên web để tránh mất thời gian)",
    confirmButtonText: "Đã đọc & Hiểu rõ — Vào xem Bảng giá"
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
      image: "assets/jollibee.png",
      accentColor: "#ef4444",
      badgeText: "Microsoft Rewards • 5,460 pts",
      status: "buying", // "buying" = Đang thu | "paused" = Tạm ngưng
      requirementSummary: "Gửi thẳng Link UrBox (hoặc mã UB100...) → SĐT → QR Bank",
      tiers: [
        { label: "Voucher 100.000đ", buyPrice: "72.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Gửi thẳng Link UrBox (https://urbox.vn/nhan-qua/....html) HOẶC mã UB100xxxxx",
        "Số điện thoại 09xxxxxxxx (Chỉ cần gửi ở lần đầu, các lần sau không cần gửi lại)",
        "Ảnh mã QR Bank của bạn (Lần sau nếu đổi tài khoản ngân hàng khác thì gửi QR Bank mới)"
      ],
      doNotSend: [
        "KHÔNG gửi link trung gian MERIT chưa mở khóa (gift.shopmygiftcards.com/...)",
        "KHÔNG gửi link trang lịch sử Microsoft Rewards (rewards.bing.com/redeem/orderhistory)",
        "KHÔNG cần nhắn 'Còn thu không?' hay 'Mình bán voucher...' rồi chờ rep"
      ],
      sendOrderPreview: "• Lần đầu tiên:\n  1. https://urbox.vn/nhan-qua/....html (hoặc mã UB100xxxxx)\n  2. 09xxxxxxxx\n  3. [Ảnh QR Bank của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Link/Mã (Đổi ngân hàng khác thì gửi QR Bank mới)"
    },
    {
      id: "grabmart",
      name: "Voucher GrabMart",
      shortName: "GrabMart",
      image: "assets/grabmart.jpg",
      accentColor: "#22c55e",
      badgeText: "Microsoft Rewards • 5,850 pts",
      status: "buying",
      requirementSummary: "Gửi thẳng Link Active → SĐT → QR Bank",
      tiers: [
        { label: "Voucher 100.000đ", buyPrice: "70.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Gửi thẳng đường Link Active GrabMart (https://wogi.gifts/redeem/.../activate)",
        "Số điện thoại 09xxxxxxxx (Chỉ cần gửi ở lần đầu, các lần sau không cần gửi lại)",
        "Ảnh mã QR Bank của bạn (Lần sau nếu đổi tài khoản ngân hàng khác thì gửi QR Bank mới)"
      ],
      doNotSend: [
        "KHÔNG gửi link trung gian MERIT chưa mở khóa (gift.shopmygiftcards.com/...)",
        "KHÔNG gửi link trang lịch sử Microsoft Rewards (rewards.bing.com/redeem/orderhistory)",
        "KHÔNG bấm vào nút 'Đánh dấu đã sử dụng' trên trang voucher"
      ],
      sendOrderPreview: "• Lần đầu tiên:\n  1. https://wogi.gifts/redeem/.../activate\n  2. 09xxxxxxxx\n  3. [Ảnh QR Bank của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Link Active (Đổi ngân hàng khác thì gửi QR Bank mới)"
    },
    {
      id: "overwatch",
      name: "Overwatch Coins",
      shortName: "Overwatch",
      image: "assets/overwatch.png",
      accentColor: "#f97316",
      badgeText: "Microsoft Rewards • 9,800 pts",
      status: "buying",
      requirementSummary: "Gửi thẳng Mã Code → SĐT → QR Bank",
      tiers: [
        { label: "1000 Overwatch Coins", buyPrice: "140.000đ", note: "Thu nhanh" }
      ],
      mustSend: [
        "Gửi thẳng Mã Code 1000 Overwatch Coins (Copy dạng chữ rõ ràng)",
        "Số điện thoại 09xxxxxxxx (Chỉ cần gửi ở lần đầu, các lần sau không cần gửi lại)",
        "Ảnh mã QR Bank của bạn (Lần sau nếu đổi tài khoản ngân hàng khác thì gửi QR Bank mới)"
      ],
      doNotSend: [
        "KHÔNG gửi ảnh chụp mờ mất chữ mà không copy mã code ra tin nhắn",
        "KHÔNG gửi đường link web Microsoft Rewards thay cho mã code",
        "KHÔNG quên báo QR Bank mới nếu bạn đổi tài khoản nhận tiền"
      ],
      sendOrderPreview: "• Lần đầu tiên:\n  1. NDWW-8LLF-P8P9G-L8QW-85XR\n  2. 09xxxxxxxx\n  3. [Ảnh QR Bank của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Mã Code (Đổi ngân hàng khác thì gửi QR Bank mới)"
    },
    {
      id: "roblox",
      name: "Giftcard Roblox",
      shortName: "Roblox",
      image: "assets/roblox.png",
      accentColor: "#3b82f6",
      badgeText: "Microsoft Rewards • 13,400 pts",
      status: "buying",
      requirementSummary: "Mã PIN + Ảnh Web MS + Ảnh Mail MS → SĐT → QR Bank",
      tiers: [
        { label: "840 Robux", buyPrice: "185.000đ", note: "Đang thu mạnh" },
        { label: "1050 Robux", buyPrice: "230.000đ", note: "Đang thu mạnh" }
      ],
      mustSend: [
        "Gửi thẳng Mã PIN Giftcard Roblox (840 hoặc 1050 Robux)",
        "Đính kèm 2 ảnh bằng chứng: Ảnh Order detail trên web MS Rewards + Ảnh Mail từ Microsoft gửi về",
        "Lần đầu gửi kèm SĐT (09xxxxxxxx) + Ảnh QR Bank (Từ lần sau không cần gửi lại SĐT; đổi ngân hàng khác thì gửi QR mới)"
      ],
      doNotSend: [
        "KHÔNG gửi mỗi mã PIN thiếu 2 ảnh bằng chứng (Web MS Rewards + Email MS)",
        "KHÔNG gửi ảnh bị che/cắt mất thông tin đơn đổi thưởng",
        "KHÔNG quên gửi QR Bank mới nếu đổi tài khoản ngân hàng nhận tiền"
      ],
      sendOrderPreview: "• Lần đầu tiên:\n  1. NKLH2-BPRER-88W8N (+ Ảnh Order detail Web MS + Ảnh Mail MS)\n  2. 09xxxxxxxx\n  3. [Ảnh QR Bank của bạn]\n• Từ lần thứ 2 trở đi:\n  Gửi thẳng Mã PIN + 2 Ảnh bằng chứng (Đổi ngân hàng khác thì gửi QR Bank mới)"
    }
  ]
};
