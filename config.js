// Cấu hình đồng bộ tự động với data.json (chỉnh sửa trực tiếp tại trang /admin)
window.SITE_CONFIG = {
  "shopName": "Thu Mua Voucher & Giftcard Microsoft Rewards",
  "lastUpdatedAt": "2026-12-08T04:10:00.000Z",
  "shopStatus": {
    "isBuying": true,
    "onlineText": "HỆ THỐNG ĐANG MỞ THU — TIẾP NHẬN MÃ & THANH TOÁN NHANH QUA ZALO / FACEBOOK",
    "pausedText": "TẠM NGƯNG TIẾP NHẬN GIAO DỊCH — VUI LÒNG QUAY LẠI SAU"
  },
  "rewardTool": {
    "isLocked": true,
    "lockedMessage": "Mã nguồn & liên kết tải tiện ích hiện đang tạm khóa. Vui lòng quay lại sau khi shop mở lại."
  },
  "popupNotice": {
    "enabled": true,
    "badge": "LƯU Ý QUAN TRỌNG TRƯỚC KHI GIAO DỊCH",
    "title": "Vui lòng đọc kỹ quy định để giao dịch diễn ra nhanh chóng",
    "forbiddenQuestions": [
      "Có / còn online không?",
      "Còn thu hay không?",
      "Giá bao nhiêu?"
    ],
    "items": [
      "Mọi thông tin về trạng thái thu, bảng giá và hướng dẫn lấy mã đều được cập nhật công khai trực tiếp trên website. Khi thấy trạng thái Đang thu, bạn vui lòng gửi thẳng thông tin mà không cần nhắn hỏi trước.",
      "Cam kết minh bạch tỷ giá: Trường hợp mức giá có điều chỉnh tại thời điểm bạn gửi mã, mình sẽ chủ động thông báo và xác nhận lại với bạn trước khi tiến hành thanh toán.",
      "Thực hiện đúng theo hướng dẫn mô phỏng trên web và gửi thẳng qua Zalo hoặc Facebook theo thứ tự: Link/Mã thẻ → Số điện thoại 09xxxxxxxx (chỉ cần gửi ở lần đầu) → Ảnh mã QR ngân hàng nhận tiền."
    ],
    "checkboxLabel": "Tôi đã đọc kỹ, hiểu rõ và đồng ý thực hiện đúng theo quy trình giao dịch trên",
    "confirmButtonText": "Xác nhận & Xem bảng giá thu mua"
  },
  "contact": {
    "zaloPhone": "0985194873",
    "zaloDisplay": "0985.194.873",
    "zaloUrl": "https://zalo.me/0985194873",
    "facebookName": "fb.com/trnblng",
    "facebookUrl": "https://www.facebook.com/trnblng"
  },
  "cards": [
    {
      "id": "jollibee",
      "name": "Voucher Jollibee",
      "shortName": "Jollibee",
      "image": "assets/logo-jollibee.png",
      "accentColor": "#ef4444",
      "badgeText": "",
      "status": "buying",
      "requirementSummary": "Link UrBox hoặc mã UB100…",
      "tiers": [
        {
          "label": "Voucher 100.000đ",
          "points": 5460,
          "buyPrice": "72.000đ",
          "note": "Thu nhanh"
        },
        {
          "label": "Voucher 200.000đ",
          "points": 10920,
          "buyPrice": "144.000đ",
          "note": "Thu nhanh"
        }
      ],
      "mustSend": [
        "Mã thẻ UB100xxxxx / UB200xxxxx (gửi thẳng mã chữ cực nhanh) hoặc đường dẫn nhận quà UrBox (https://urbox.vn/nhan-qua/....html)",
        "Số điện thoại chính chủ 09xxxxxxxx (chỉ cần cung cấp ở giao dịch đầu tiên)",
        "Ảnh mã QR ngân hàng nhận tiền (chỉ gửi lại khi bạn thay đổi tài khoản nhận tiền)"
      ],
      "doNotSend": [
        "Không gửi đường dẫn trang lịch sử Microsoft Rewards (rewards.bing.com/...)",
        "Không gửi đường dẫn trung gian MERIT khi chưa mở khóa (gift.shopmygiftcards.com/...)",
        "Không cần nhắn hỏi trạng thái hoạt động hoặc chờ phản hồi trước khi gửi mã"
      ],
      "sendOrderPreview": "• Giao dịch lần đầu (gửi thẳng 3 tin nhắn):\n  1. https://urbox.vn/nhan-qua/....html (hoặc mã UB100xxxxx)\n  2. 09xxxxxxxx\n  3. [Ảnh QR ngân hàng của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Link/Mã (nếu đổi ngân hàng nhận tiền thì gửi kèm QR mới)"
    },
    {
      "id": "grabmart",
      "name": "Voucher GrabMart",
      "shortName": "GrabMart",
      "image": "assets/logo-grabmart.png",
      "accentColor": "#22c55e",
      "badgeText": "",
      "status": "buying",
      "requirementSummary": "Link kích hoạt wogi.gifts",
      "tiers": [
        {
          "label": "Voucher 100.000đ",
          "points": 5460,
          "buyPrice": "70.000đ",
          "note": "Thu nhanh"
        }
      ],
      "mustSend": [
        "Đường dẫn kích hoạt voucher GrabMart (https://wogi.gifts/redeem/.../activate)",
        "Số điện thoại chính chủ 09xxxxxxxx (chỉ cần cung cấp ở giao dịch đầu tiên)",
        "Ảnh mã QR ngân hàng nhận tiền (chỉ gửi lại khi bạn thay đổi tài khoản nhận tiền)"
      ],
      "doNotSend": [
        "Không gửi đường dẫn trung gian MERIT khi chưa mở khóa (gift.shopmygiftcards.com/...)",
        "Không gửi đường dẫn lịch sử Microsoft Rewards (rewards.bing.com/...)",
        "Tuyệt đối không nhấn nút 'Đánh dấu đã sử dụng' trên trang voucher"
      ],
      "sendOrderPreview": "• Giao dịch lần đầu (gửi thẳng 3 tin nhắn):\n  1. https://wogi.gifts/redeem/.../activate\n  2. 09xxxxxxxx\n  3. [Ảnh QR ngân hàng của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Link Active (nếu đổi ngân hàng nhận tiền thì gửi kèm QR mới)"
    },
    {
      "id": "overwatch",
      "name": "Overwatch Coins",
      "shortName": "Overwatch",
      "image": "assets/logo-overwatch.png",
      "accentColor": "#f97316",
      "badgeText": "",
      "status": "buying",
      "requirementSummary": "Mã Code dạng chữ",
      "tiers": [
        {
          "label": "1000 Overwatch Coins",
          "points": 10000,
          "buyPrice": "137.000đ",
          "note": "Thu nhanh"
        }
      ],
      "mustSend": [
        "Mã Code 1000 Overwatch Coins (sao chép trực tiếp dạng ký tự chữ)",
        "Số điện thoại chính chủ 09xxxxxxxx (chỉ cần cung cấp ở giao dịch đầu tiên)",
        "Ảnh mã QR ngân hàng nhận tiền (chỉ gửi lại khi bạn thay đổi tài khoản nhận tiền)"
      ],
      "doNotSend": [
        "Không chỉ gửi ảnh chụp màn hình mờ mà thiếu mã ký tự chữ",
        "Không gửi đường dẫn trang web Microsoft Rewards thay cho mã code",
        "Không quên gửi lại mã QR mới nếu bạn thay đổi tài khoản nhận tiền"
      ],
      "sendOrderPreview": "• Giao dịch lần đầu (gửi thẳng 3 tin nhắn):\n  1. NDWW-8LLF-P8P9G-L8QW-85XR\n  2. 09xxxxxxxx\n  3. [Ảnh QR ngân hàng của bạn]\n• Từ lần thứ 2 trở đi:\n  Chỉ cần gửi thẳng Mã Code (nếu đổi ngân hàng nhận tiền thì gửi kèm QR mới)"
    },
    {
      "id": "roblox",
      "name": "Giftcard Roblox",
      "shortName": "Roblox",
      "image": "assets/logo-roblox.png",
      "accentColor": "#3b82f6",
      "badgeText": "",
      "status": "buying",
      "requirementSummary": "Mã PIN + 2 ảnh xác thực Microsoft",
      "tiers": [
        {
          "label": "840 Robux",
          "points": 13400,
          "buyPrice": "185.000đ",
          "note": "Đang thu mạnh"
        },
        {
          "label": "1050 Robux",
          "points": 16750,
          "buyPrice": "234.000đ",
          "note": "Đang thu mạnh"
        }
      ],
      "mustSend": [
        "Mã PIN Giftcard Roblox (loại 840 hoặc 1050 Robux)",
        "Đính kèm 2 ảnh xác thực nguồn gốc: Ảnh cửa sổ Order detail trên web MS Rewards + Ảnh email xác nhận từ Microsoft",
        "Số điện thoại 09xxxxxxxx (chỉ cần ở lần đầu) + Ảnh mã QR ngân hàng nhận tiền"
      ],
      "doNotSend": [
        "Không gửi riêng mã PIN mà thiếu 1 trong 2 ảnh xác thực nguồn gốc (Web MS & Email MS)",
        "Không cắt xén hoặc che khuất thông tin mã đơn hàng trên ảnh chụp",
        "Không quên gửi lại mã QR mới nếu bạn thay đổi tài khoản nhận tiền"
      ],
      "sendOrderPreview": "• Giao dịch lần đầu:\n  1. NKLH2-BPRER-88W8N (+ Ảnh Order detail Web MS & Ảnh Email Microsoft)\n  2. 09xxxxxxxx\n  3. [Ảnh QR ngân hàng của bạn]\n• Từ lần thứ 2 trở đi:\n  Gửi thẳng Mã PIN + 2 Ảnh xác thực (nếu đổi ngân hàng nhận tiền thì gửi kèm QR mới)"
    }
  ]
};
