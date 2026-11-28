(function () {
  const config = window.SITE_CONFIG;
  if (!config) return;

  // Trạng thái trình phát mô phỏng
  let activeCardIndex = 0;
  let activeSceneIndex = 0; // 0: Cảnh 1 (Lấy đúng), 1: Cảnh 2 (Tránh gửi sai), 2: Cảnh 3 (Gửi kèm QR + SĐT)
  let isPlaying = true;
  let progressPercent = 0;
  const SCENE_DURATION_MS = 6500;
  const TICK_MS = 65;
  let timerId = null;

  // DOM Elements
  const topStatusBar = document.getElementById("top-status-bar");
  const globalStatusText = document.getElementById("global-status-text");
  const shopTitleEl = document.getElementById("shop-title");
  const footerShopName = document.getElementById("footer-shop-name");

  const headerZaloBtn = document.getElementById("header-zalo-btn");
  const headerZaloPhone = document.getElementById("header-zalo-phone");
  const headerFbBtn = document.getElementById("header-fb-btn");
  const headerFbName = document.getElementById("header-fb-name");
  const copyPhoneLabel = document.getElementById("copy-phone-label");
  const copyZaloBtn = document.getElementById("copy-zalo-btn");
  const footerZaloBtn = document.getElementById("footer-zalo-btn");
  const footerFbBtn = document.getElementById("footer-fb-btn");

  const pricingGrid = document.getElementById("pricing-cards-grid");
  const playerQuickTabs = document.getElementById("player-quick-tabs");
  const playerCurrentCardTitle = document.getElementById("player-current-card-title");
  const sceneTabButtons = Array.from(document.querySelectorAll(".scene-tab"));
  const togglePlayBtn = document.getElementById("toggle-play-btn");
  const nextSceneBtn = document.getElementById("next-scene-btn");
  const progressBar = document.getElementById("player-progress-bar");

  const stageWindowTitle = document.getElementById("stage-window-title");
  const stageSceneIndicator = document.getElementById("stage-scene-indicator");
  const animatedStageContent = document.getElementById("animated-stage-content");

  const mustSendList = document.getElementById("must-send-list");
  const dontSendList = document.getElementById("dont-send-list");
  const chatTemplatePreview = document.getElementById("chat-template-preview");
  const copyTemplateBtn = document.getElementById("copy-template-btn");
  const toastEl = document.getElementById("toast-notification");

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2400);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg);
    }
  }

  // Khởi tạo thông tin chung của Shop & Liên hệ
  function initGlobalInfo() {
    shopTitleEl.textContent = config.shopName;
    footerShopName.textContent = config.shopName;

    if (config.shopStatus.isBuying) {
      topStatusBar.classList.remove("is-paused");
      globalStatusText.textContent = config.shopStatus.onlineText;
    } else {
      topStatusBar.classList.add("is-paused");
      globalStatusText.textContent = config.shopStatus.pausedText;
    }

    headerZaloBtn.href = config.contact.zaloUrl;
    headerZaloPhone.textContent = config.contact.zaloDisplay;
    headerFbBtn.href = config.contact.facebookUrl;
    headerFbName.textContent = config.contact.facebookName;
    copyPhoneLabel.textContent = config.contact.zaloPhone;

    footerZaloBtn.href = config.contact.zaloUrl;
    footerZaloBtn.textContent = `💬 Gửi qua Zalo (${config.contact.zaloDisplay})`;
    footerFbBtn.href = config.contact.facebookUrl;

    copyZaloBtn.addEventListener("click", () => {
      copyText(config.contact.zaloPhone, `Đã copy số Zalo: ${config.contact.zaloPhone}`);
    });

    copyTemplateBtn.addEventListener("click", () => {
      const card = config.cards[activeCardIndex];
      copyText(card.chatTemplate, `Đã copy mẫu tin nhắn ${card.name}!`);
    });
  }

  // Render Bảng Giá 4 Thẻ
  function renderPricingCards() {
    pricingGrid.innerHTML = "";
    playerQuickTabs.innerHTML = "";

    config.cards.forEach((card, index) => {
      const isBuying = card.status === "buying";
      const isActive = index === activeCardIndex;

      // Card trong bảng giá
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `price-card ${isActive ? "active" : ""}`;
      btn.style.setProperty("--card-accent", card.accentColor);
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", isActive ? "true" : "false");

      const tiersHtml = card.tiers
        .map(
          (t) => `
          <div class="tier-row">
            <span class="tier-label">${t.label}</span>
            <span class="tier-price">Thu ${t.buyPrice}</span>
          </div>
        `
        )
        .join("");

      btn.innerHTML = `
        <div>
          <div class="price-card-top">
            <div class="card-title-group">
              <span class="card-emoji">${card.icon}</span>
              <div>
                <div class="card-name">${card.name}</div>
                <div class="card-source-tag">${card.badgeText}</div>
              </div>
            </div>
            <span class="status-badge ${isBuying ? "buying" : "paused"}">
              ${isBuying ? "● ĐANG THU" : "⏸ TẠM NGƯNG"}
            </span>
          </div>
          <div class="tiers-list">
            ${tiersHtml}
          </div>
        </div>
        <div class="card-req-footer">
          <span>📌 ${card.requirementSummary}</span>
          <span class="watch-guide-pill">${isActive ? "▶ Đang chiếu" : "Xem cách gửi →"}</span>
        </div>
      `;

      btn.addEventListener("click", () => {
        selectCard(index, true);
      });

      pricingGrid.appendChild(btn);

      // Quick tab trên đầu Player
      const qTab = document.createElement("button");
      qTab.type = "button";
      qTab.className = `quick-tab-btn ${isActive ? "active" : ""}`;
      qTab.textContent = `${card.icon} ${card.shortName}`;
      qTab.addEventListener("click", () => {
        selectCard(index, false);
      });
      playerQuickTabs.appendChild(qTab);
    });
  }

  // Tạo nội dung sân khấu hoạt họa bằng code theo từng loại thẻ và từng cảnh
  function buildStageSceneHTML(card, sceneIdx) {
    // CẢNH 1: LẤY ĐÚNG LINK / MÃ CODE / BẰNG CHỨNG
    if (sceneIdx === 0) {
      if (card.id === "jollibee") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🎬 Cảnh 1/3: Lấy đúng LINK URBOX cho Voucher Jollibee</span>
            </div>
            <p class="scene-subtext">
              Sau khi đổi quà Microsoft Rewards thành công, bạn mở quà ra cho tới khi trình duyệt hiện trang <strong>Urbox.vn</strong> rồi copy đường link đó:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#94a3b8; margin-bottom:8px;">
                🌐 Thanh địa chỉ trình duyệt khi mở Voucher Jollibee (100k → Thu 72k):
              </div>
              <div class="mock-url-bar good-url">
                <span>https://urbox.vn/e-voucher/jollibee-100k-xxxxxxx</span>
                <span class="copy-action-tag">COPY LINK URBOX NÀY <span class="animated-pointer">👆</span></span>
              </div>
            </div>
            <div class="stage-footer-note">
              💡 <strong>Lưu ý:</strong> Chỉ khi đường link có chữ <code>urbox.vn/...</code> thì gửi cho shop mới kiểm tra và thu ngay được!
            </div>
          </div>
        `;
      }

      if (card.id === "grabmart") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🎬 Cảnh 1/3: Lấy đúng LINK ACTIVE cho Voucher GrabMart</span>
            </div>
            <p class="scene-subtext">
              Với Voucher GrabMart 100k (Giá thu 70k), bạn cần mở lấy đúng đường <strong>Link Active</strong> kích hoạt voucher để gửi cho shop:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#94a3b8; margin-bottom:8px;">
                🌐 Đường dẫn Link Active Voucher GrabMart chuẩn:
              </div>
              <div class="mock-url-bar good-url">
                <span>https://.../grabmart-active-voucher/100k-xxxxxx</span>
                <span class="copy-action-tag">COPY LINK ACTIVE NÀY <span class="animated-pointer">👆</span></span>
              </div>
            </div>
            <div class="stage-footer-note">
              💡 <strong>Lưu ý:</strong> Hãy copy nguyên đường <strong>Link Active</strong> dạng văn bản gửi vào khung chat, không chỉ chụp mỗi màn hình.
            </div>
          </div>
        `;
      }

      if (card.id === "overwatch") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🎬 Cảnh 1/3: Copy trực tiếp MÃ CODE Overwatch Coins</span>
            </div>
            <p class="scene-subtext">
              Overwatch 1000 Coins (Giá thu 140k) cực kỳ đơn giản — bạn chỉ cần copy đúng <strong>Mã Code</strong> nhận được từ Microsoft Rewards:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#94a3b8; margin-bottom:8px;">
                🔑 Mã PIN / Code 1000 Overwatch Coins trong đơn đổi thưởng:
              </div>
              <div class="mock-url-bar good-url">
                <span>OWC-9482-XXXX-XXXX-2026</span>
                <span class="copy-action-tag">COPY MÃ CODE NÀY <span class="animated-pointer">👆</span></span>
              </div>
            </div>
            <div class="stage-footer-note">
              💡 <strong>Lưu ý:</strong> Copy mã ra dạng chữ để shop nạp/check nhanh trong 10 giây, tránh gửi ảnh mờ khó đọc ký tự.
            </div>
          </div>
        `;
      }

      if (card.id === "roblox") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🎬 Cảnh 1/3: Chuẩn bị ĐỦ 3 THỨ cho Giftcard Roblox (840 / 1050)</span>
            </div>
            <p class="scene-subtext">
              Riêng với Roblox (840R$ thu 185k • 1050R$ thu 230k), bạn bắt buộc phải gửi đủ <strong>Mã Code + 2 Ảnh bằng chứng nguồn gốc Microsoft Rewards</strong>:
            </p>
            <div class="evidence-grid">
              <div class="evidence-item">
                <strong>1️⃣ Mã Code Roblox</strong>
                Copy chính xác dãy mã PIN code Roblox dạng chữ để gửi vào tin nhắn.
              </div>
              <div class="evidence-item">
                <strong>2️⃣ Ảnh Lịch Sử Web MS</strong>
                Ảnh chụp màn hình trang lịch sử đã đổi thưởng trong website Microsoft Rewards.
              </div>
              <div class="evidence-item">
                <strong>3️⃣ Ảnh Mail Microsoft</strong>
                Ảnh chụp Email chứa code Roblox do chính Microsoft gửi về hộp thư của bạn.
              </div>
            </div>
            <div class="stage-footer-note">
              💡 <strong>Lưu ý:</strong> Thiếu 1 trong 2 ảnh bằng chứng (Web MS Rewards hoặc Email Microsoft) thì shop chưa thể xác minh thu được.
            </div>
          </div>
        `;
      }
    }

    // CẢNH 2: PHÂN BIỆT LINK SAI / CÁCH GỬI SAI HAY GẶP
    if (sceneIdx === 1) {
      if (card.id === "jollibee" || card.id === "grabmart") {
        const rightLinkName = card.id === "jollibee" ? "Link Urbox (urbox.vn/...)" : "Link Active GrabMart";
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🚫 Cảnh 2/3: CẢNH BÁO LINK SAI KHÁCH HAY GỬI NHẦM</span>
            </div>
            <p class="scene-subtext">
              Rất nhiều bạn copy nhầm đường link trang lịch sử Microsoft Rewards hoặc link không đúng định dạng làm mất thời gian hỏi lại:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#fca5a5; margin-bottom:6px; font-weight:700;">
                ❌ KHÔNG GỬI LINK NÀY (Shop không mở được voucher từ link này):
              </div>
              <div class="mock-url-bar bad-url" style="margin-bottom:12px;">
                <span>https://rewards.bing.com/redeem/orderhistory...</span>
                <span class="bad-action-tag">LINK SAI ✕</span>
              </div>
              <div style="font-size:12px; color:#86efac; margin-bottom:6px; font-weight:700;">
                ✅ CHỈ GỬI ĐÚNG ${rightLinkName.toUpperCase()}:
              </div>
              <div class="mock-url-bar good-url">
                <span>${card.id === "jollibee" ? "https://urbox.vn/e-voucher/..." : "Link Active kích hoạt Voucher GrabMart"}</span>
                <span class="copy-action-tag">ĐÚNG CHUẨN ✓</span>
              </div>
            </div>
            <div class="stage-footer-note">
              ⚡ Cũng đừng nhắn mỗi câu <em>"Shop ơi còn thu không?"</em> rồi tắt máy — xem trên web thấy <strong>ĐANG THU</strong> là gửi thẳng luôn!
            </div>
          </div>
        `;
      }

      if (card.id === "overwatch") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🚫 Cảnh 2/3: NHỮNG LỖI GỬI SAI VỚI OVERWATCH COINS</span>
            </div>
            <p class="scene-subtext">
              Để giao dịch 1000 Overwatch Coins (140k) diễn ra trong 1 nốt nhạc, tuyệt đối tránh 2 kiểu gửi sau:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#fca5a5; margin-bottom:6px; font-weight:700;">
                ❌ SAI LẦM 1: Gửi link trang Microsoft Rewards thay vì Mã Code
              </div>
              <div class="mock-url-bar bad-url" style="margin-bottom:10px;">
                <span>https://rewards.bing.com/redeem/orderhistory</span>
                <span class="bad-action-tag">KHÔNG PHẢI MÃ CODE ✕</span>
              </div>
              <div style="font-size:12px; color:#fca5a5; margin-bottom:4px; font-weight:700;">
                ❌ SAI LẦM 2: Nhắn "Còn thu Overwatch ko bạn?" rồi đợi 2 tiếng mới gửi mã
              </div>
              <div style="font-size:12px; color:#86efac; margin-top:8px;">
                ✅ <strong>Cách làm đúng:</strong> Copy thẳng mã code + gửi kèm QR Bank và SĐT của bạn ngay trong lần nhắn đầu tiên.
              </div>
            </div>
          </div>
        `;
      }

      if (card.id === "roblox") {
        return `
          <div class="scene-box">
            <div class="scene-headline">
              <span>🚫 Cảnh 2/3: LỖI GỬI THIẾU BẰNG CHỨNG KHI BÁN ROBLOX</span>
            </div>
            <p class="scene-subtext">
              Với Giftcard Roblox, nếu bạn chỉ quăng mỗi cái mã code lên khung chat mà thiếu ảnh bằng chứng thì shop buộc phải nhắn hỏi lại:
            </p>
            <div class="mock-browser-card">
              <div style="font-size:12px; color:#fca5a5; margin-bottom:8px; font-weight:700;">
                ❌ CÁCH GỬI SAI (Làm chậm giao dịch):
              </div>
              <div class="mock-url-bar bad-url" style="margin-bottom:10px;">
                <span>Chỉ gửi mỗi mã code RBX-XXXX-XXXX mà không có ảnh Web + ảnh Mail</span>
                <span class="bad-action-tag">THIẾU BẰNG CHỨNG ✕</span>
              </div>
              <div style="font-size:12px; color:#86efac; font-weight:700;">
                ✅ CÁCH GỬI ĐÚNG 1 LẦN DUY NHẤT:
              </div>
              <div style="font-size:12.5px; color:#cbd5e1; margin-top:4px;">
                Gửi Mã Code + Đính kèm <strong>Ảnh lịch sử đổi trên website Microsoft Rewards</strong> + <strong>Ảnh Email từ Microsoft gửi về</strong> + <strong>QR Bank & SĐT</strong>.
              </div>
            </div>
          </div>
        `;
      }
    }

    // CẢNH 3: MÔ PHỎNG KHUNG CHAT GỬI KÈM QR BANK + SĐT TRONG 1 LẦN NHẮN
    let firstMessageSample = "";
    if (card.id === "jollibee") {
      firstMessageSample = "1️⃣ <strong>Voucher Jollibee 100k (Giá thu 72k):</strong><br>https://urbox.vn/e-voucher/jb-100k-xxxx";
    } else if (card.id === "grabmart") {
      firstMessageSample = "1️⃣ <strong>Voucher GrabMart 100k (Giá thu 70k):</strong><br>Link Active: https://.../grabmart-active-xxxx";
    } else if (card.id === "overwatch") {
      firstMessageSample = "1️⃣ <strong>Overwatch 1000 Coins (Giá thu 140k):</strong><br>Mã Code: OWC-XXXX-XXXX-XXXX";
    } else {
      firstMessageSample = "1️⃣ <strong>Roblox 840R$ (185k) / 1050R$ (230k):</strong><br>Mã Code: RBX-XXXX-XXXX-XXXX<br>📸 <em>[Đính kèm Ảnh lịch sử đổi trên Web MS + Ảnh Mail từ Microsoft]</em>";
    }

    return `
      <div class="scene-box">
        <div class="scene-headline">
          <span>💬 Cảnh 3/3: Gửi kèm QR NGÂN HÀNG + SĐT ngay trong 1 lần nhắn</span>
        </div>
        <p class="scene-subtext">
          Đừng đợi shop trả lời rồi mới gửi số tài khoản! Hãy gửi nối tiếp luôn <strong>Ảnh QR Ngân hàng + SĐT chính chủ</strong> như mô phỏng khung chat dưới đây:
        </p>
        <div class="chat-sim-window">
          <div class="chat-bubble">
            ${firstMessageSample}
          </div>
          <div class="chat-bubble bubble-verify">
            2️⃣ <strong>Thông tin nhận tiền & xác minh nguồn gốc:</strong><br>
            🏦 <em>[Đính kèm Ảnh Mã QR Ngân Hàng của bạn]</em><br>
            📱 SĐT chính chủ: <strong>09xx.xxx.xxx</strong>
          </div>
          <div class="chat-shop-reply">
            ⚡ <strong>Shop (Zalo 0985.194.873 / FB trnblng):</strong> Đã nhận đủ thông tin chuẩn & xác minh xong! Chuyển khoản ngay cho bạn qua QR nhé! ✅
          </div>
        </div>
      </div>
    `;
  }

  // Cập nhật toàn bộ khu vực Trình phát khi đổi thẻ hoặc đổi cảnh
  function renderPlayerState() {
    const card = config.cards[activeCardIndex];

    // Tiêu đề trên thanh Player
    playerCurrentCardTitle.textContent = `Đang mô phỏng: ${card.icon} ${card.name}`;
    stageWindowTitle.textContent = `Mô phỏng gửi ${card.name} chuẩn 1 lần`;
    stageSceneIndicator.textContent = `Cảnh ${activeSceneIndex + 1} / 3`;

    // Active tab cảnh
    sceneTabButtons.forEach((btn, idx) => {
      btn.classList.toggle("active", idx === activeSceneIndex);
    });

    // Nội dung sân khấu hoạt họa
    animatedStageContent.innerHTML = buildStageSceneHTML(card, activeSceneIndex);

    // Danh sách Phải Gửi & Không Được Gửi ở cột phải
    mustSendList.innerHTML = card.mustSend.map((item) => `<li>${item}</li>`).join("");
    dontSendList.innerHTML = card.doNotSend.map((item) => `<li>${item}</li>`).join("");
    chatTemplatePreview.textContent = card.chatTemplate;
  }

  function selectCard(cardIdx, scrollToPlayer) {
    activeCardIndex = cardIdx;
    activeSceneIndex = 0;
    progressPercent = 0;
    renderPricingCards();
    renderPlayerState();
    updateProgressBar();

    if (scrollToPlayer && window.innerWidth < 900) {
      const playerSec = document.getElementById("player-section");
      if (playerSec) {
        playerSec.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  function setScene(sceneIdx) {
    activeSceneIndex = sceneIdx % 3;
    progressPercent = 0;
    renderPlayerState();
    updateProgressBar();
  }

  function updateProgressBar() {
    progressBar.style.width = `${Math.min(100, progressPercent)}%`;
  }

  function startAutoLoop() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (!isPlaying) return;
      progressPercent += (TICK_MS / SCENE_DURATION_MS) * 100;
      if (progressPercent >= 100) {
        setScene((activeSceneIndex + 1) % 3);
      } else {
        updateProgressBar();
      }
    }, TICK_MS);
  }

  function initPlayerControls() {
    sceneTabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetScene = parseInt(btn.getAttribute("data-scene"), 10) || 0;
        setScene(targetScene);
      });
    });

    togglePlayBtn.addEventListener("click", () => {
      isPlaying = !isPlaying;
      togglePlayBtn.textContent = isPlaying ? "⏸ Tạm dừng" : "▶ Tự động chạy";
    });

    nextSceneBtn.addEventListener("click", () => {
      setScene((activeSceneIndex + 1) % 3);
    });
  }

  // Khởi chạy
  initGlobalInfo();
  renderPricingCards();
  renderPlayerState();
  initPlayerControls();
  startAutoLoop();
})();
