(function () {
  const config = window.SITE_CONFIG;
  if (!config) return;

  // Trạng thái trình phát mô phỏng
  let activeCardIndex = 0;
  let activeSceneIndex = 0;
  let isPlaying = true;
  let progressPercent = 0;
  const TICK_MS = 60;
  let timerId = null;
  let sceneRunId = 0;
  let activeTimeouts = [];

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
  const sceneTabsContainer = document.getElementById("scene-tabs");
  const prevSceneBtn = document.getElementById("prev-scene-btn");
  const togglePlayBtn = document.getElementById("toggle-play-btn");
  const nextSceneBtn = document.getElementById("next-scene-btn");
  const restartSceneBtn = document.getElementById("restart-scene-btn");
  const progressBar = document.getElementById("player-progress-bar");

  const stageStepBadge = document.getElementById("stage-step-badge");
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

  function clearSceneTimeouts() {
    activeTimeouts.forEach((id) => clearTimeout(id));
    activeTimeouts = [];
  }

  function scheduleStepAction(runId, delayMs, fn) {
    const id = setTimeout(() => {
      if (runId !== sceneRunId) return;
      fn();
    }, delayMs);
    activeTimeouts.push(id);
  }

  // ============================================================================
  // REUSABLE UI FRAGMENTS (MICROSOFT REWARDS, BROWSER CHROME, CURSOR)
  // ============================================================================
  function renderMsNavbar(activeTab) {
    return `
      <div class="ms-navbar">
        <div class="ms-nav-left">
          <div class="ms-brand">
            <span class="ms-squares"><span></span><span></span><span></span><span></span></span>
            <span>Microsoft | Rewards</span>
          </div>
          <div class="ms-nav-links">
            <span class="${activeTab === "dashboard" ? "active" : ""}">Dashboard</span>
            <span>Earn</span>
            <span class="${activeTab === "redeem" ? "active" : ""}">Redeem</span>
            <span>About</span>
            <span>Refer and Earn</span>
          </div>
        </div>
        <div class="ms-nav-right">
          <span>9,223</span>
          <span class="ms-coin-pill">🏅</span>
          <span class="ms-avatar">MS</span>
        </div>
      </div>
    `;
  }

  function renderBrowserShell({ tabs, url, urlTag, urlIsTarget, bodyHtml, startCursorX = "58%", startCursorY = "62%" }) {
    const tabsHtml = tabs
      .map(
        (t) => `
        <div class="sim-tab ${t.active ? "active" : ""}">
          <span>${t.icon || "🌐"}</span>
          <span>${t.title}</span>
        </div>
      `
      )
      .join("");

    const tagHtml = urlTag
      ? `<span class="sim-url-tag ${urlTag.type}">${urlTag.text}</span>`
      : "";

    return `
      <div class="sim-browser-shell" id="sim-browser-shell">
        <div class="sim-tabs-strip">
          <div class="sim-win-dots">
            <span class="dot-red"></span>
            <span class="dot-yellow"></span>
            <span class="dot-green"></span>
          </div>
          ${tabsHtml}
          <span class="sim-tab-plus">+</span>
        </div>

        <div class="sim-toolbar">
          <div class="sim-nav-icons">
            <span>←</span>
            <span>→</span>
            <span>↻</span>
          </div>
          <div class="sim-address-bar" id="${urlIsTarget ? "sim-target-el" : "sim-address-bar"}">
            <div class="sim-address-left">
              <span class="sim-lock">🔒</span>
              <span class="sim-url-text" id="sim-url-text">${url}</span>
            </div>
            ${tagHtml}
          </div>
        </div>

        <div class="sim-copy-banner" id="sim-copy-banner">
          ✅ ĐÃ COPY LINK URBOX! Đem gửi ngay cho Shop kèm QR Bank + SĐT!
        </div>

        <div class="sim-viewport" id="sim-viewport">
          ${bodyHtml}
          <div class="sim-scroll-indicator" id="sim-scroll-indicator">
            <span class="mouse-wheel-icon"></span>
            <span>Cuộn lăn chuột xuống Footer...</span>
          </div>
          <div class="sim-url-preview" id="sim-url-preview"></div>
        </div>

        <div class="sim-cursor-layer">
          <div class="sim-click-ripple" id="sim-click-ripple"></div>
          <div class="sim-cursor" id="sim-cursor" style="left:${startCursorX}; top:${startCursorY};">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path d="M4 2L20 10.5L12.5 13L9.5 20.5L4 2Z" fill="#ffffff" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
            </svg>
            <div class="sim-cursor-tag" id="sim-cursor-tag"></div>
          </div>
        </div>
      </div>
    `;
  }

  // Shared Step 1: Microsoft Rewards Dashboard -> Scroll down to Footer -> Click "Order history"
  function buildMsDashboardScrollStep() {
    const bodyHtml = `
      <div class="ms-page-scroll" id="ms-page-scroll">
        ${renderMsNavbar("dashboard")}
        <div class="ms-dashboard-body">
          <div class="ms-hero-row">
            <div class="ms-user-block">
              <div class="ms-medal-ring">🏅</div>
              <div>
                <div style="font-weight:800; font-size:15px; color:#111827;">Microsoft Rewards Member</div>
                <span class="ms-gold-pill">Gold Member</span>
                <div style="font-size:9.5px; color:#6b7280;">Refreshing Gold • Points to go: 255 • Activities needed: 2</div>
              </div>
            </div>
            <div class="ms-points-cards">
              <div class="ms-stat-card">
                <small>Available points</small>
                <strong>🪙 9,223</strong>
                <small style="color:#0067b8; margin-top:2px;">Redeem ›</small>
              </div>
              <div class="ms-stat-card">
                <small>Ready to claim</small>
                <strong>🪙 0</strong>
                <small style="color:#0067b8; margin-top:2px;">Claim ›</small>
              </div>
            </div>
          </div>

          <div style="font-size:11px; font-weight:700; color:#111827; margin-bottom:6px;">Your perks ⓘ</div>
          <div class="ms-perks-grid">
            <div class="ms-perk-banner">
              <div class="ms-ornament-art">🎄✨</div>
              <div>
                <strong style="font-size:11px; color:#111827; display:block; margin-bottom:3px;">Deck the walls</strong>
                <p style="font-size:9.5px; color:#6b7280; margin-bottom:6px;">Give your screen holiday cheer with Bing Image Creator.</p>
                <span style="background:#111827; color:#fff; font-size:9px; padding:3px 8px; border-radius:99px; font-weight:600;">Create festive wallpaper</span>
              </div>
            </div>
            <div class="ms-perk-stack">
              <div class="ms-mini-perk"><span class="ms-mini-pts">2,100 pts</span><span><strong>Bing Star bonus</strong></span></div>
              <div class="ms-mini-perk"><span class="ms-mini-pts">420 pts</span><span><strong>Monthly level up bonus</strong></span></div>
              <div class="ms-mini-perk"><span class="ms-mini-pts">210 pts</span><span><strong>Default search bonus</strong></span></div>
            </div>
          </div>

          <div class="ms-hearts-row">
            <div class="ms-heart-card"><div class="ms-heart-box">🖤</div><strong>Heart of hearts</strong></div>
            <div class="ms-heart-card"><div class="ms-heart-box">🩶</div><strong>Heart of gold</strong></div>
            <div class="ms-heart-card"><div class="ms-heart-box">🌍</div><strong>World of thanks</strong></div>
          </div>

          <div class="ms-mid-pills">
            <div class="ms-mid-pill">🎖️ Level benefits</div>
            <div class="ms-mid-pill">🧾 Order history</div>
            <div class="ms-mid-pill">🏷️ Coupon (1)</div>
          </div>
        </div>

        <div class="ms-footer" id="ms-footer-el">
          <div style="font-weight:700; color:#111827; margin-bottom:6px;">Follow Rewards &nbsp;𝕏</div>
          <div class="ms-footer-cols">
            <div class="ms-footer-col">
              <strong>Microsoft Rewards</strong>
              <span>Dashboard</span>
              <span>Redeem</span>
              <span>Earn</span>
              <span>About</span>
              <span class="ms-footer-link target-highlight" id="sim-target-el">Order history</span>
              <span>Refer and Earn</span>
            </div>
            <div class="ms-footer-col">
              <strong>Help</strong>
              <span>FAQ</span>
              <span>Best practices</span>
              <span>Community portal</span>
              <span>Sitemap</span>
            </div>
            <div class="ms-footer-col">
              <strong>Rewards on</strong>
              <span>Bing</span>
              <span>Xbox</span>
            </div>
            <div class="ms-footer-col">
              <strong>Company</strong>
              <span>About Microsoft</span>
              <span>Privacy and cookies</span>
              <span>Terms of use</span>
            </div>
          </div>
        </div>
      </div>
    `;

    return renderBrowserShell({
      tabs: [{ icon: "🏅", title: "Dashboard – Microsoft Rewards", active: true }],
      url: "https://rewards.bing.com/dashboard",
      bodyHtml,
      startCursorX: "62%",
      startCursorY: "42%"
    });
  }

  // Helper: di chuyển con trỏ chuột đến chính giữa phần tử #sim-target-el
  function moveCursorToTarget(tagText, previewUrl) {
    const shell = document.getElementById("sim-browser-shell");
    const target = document.getElementById("sim-target-el");
    const cursor = document.getElementById("sim-cursor");
    const cursorTag = document.getElementById("sim-cursor-tag");
    const urlPreview = document.getElementById("sim-url-preview");
    if (!shell || !target || !cursor) return null;

    const shellRect = shell.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();

    // Tính tọa độ click tối ưu (với thanh URL dài thì click ở khoảng 38% chiều ngang cho tự nhiên)
    const isUrlBar = target.classList.contains("sim-address-bar");
    const xRatio = isUrlBar ? 0.42 : 0.52;
    const x = targetRect.left - shellRect.left + targetRect.width * xRatio;
    const y = targetRect.top - shellRect.top + targetRect.height * 0.55;

    cursor.classList.toggle("tag-left", x > shellRect.width * 0.58);
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;

    if (cursorTag && tagText) {
      cursorTag.textContent = tagText;
      cursorTag.classList.add("visible");
    }

    if (urlPreview && previewUrl) {
      urlPreview.textContent = previewUrl;
    }

    return { x, y, target, urlPreview };
  }

  function triggerTargetHover(info) {
    if (!info) return;
    info.target.classList.add("is-hovered");
    if (info.urlPreview && info.urlPreview.textContent) {
      info.urlPreview.classList.add("visible");
    }
  }

  function triggerTargetClick(info) {
    const cursor = document.getElementById("sim-cursor");
    const ripple = document.getElementById("sim-click-ripple");
    if (!cursor || !ripple || !info) return;

    // Cập nhật lại tọa độ thực tế phòng trường hợp layout vừa cuộn xong
    const shell = document.getElementById("sim-browser-shell");
    const shellRect = shell.getBoundingClientRect();
    const targetRect = info.target.getBoundingClientRect();
    const isUrlBar = info.target.classList.contains("sim-address-bar");
    const x = targetRect.left - shellRect.left + targetRect.width * (isUrlBar ? 0.42 : 0.52);
    const y = targetRect.top - shellRect.top + targetRect.height * 0.55;

    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.classList.remove("boom");
    void ripple.offsetWidth;
    ripple.classList.add("boom");

    cursor.classList.add("is-clicking");
    setTimeout(() => {
      cursor.classList.remove("is-clicking");
    }, 220);
  }

  // ============================================================================
  // DANH SÁCH BƯỚC MÔ PHỎNG CHI TIẾT CHO TỪNG LOẠI THẺ
  // ============================================================================
  function getScenesForCard(card) {
    // 1. JOLLIBEE: TRỌN BỘ 8 BƯỚC MÔ PHỎNG Y HỆT GIAO DIỆN THẬT TỪ MICROSOFT REWARDS -> URBOX -> GỬI SHOP
    if (card.id === "jollibee") {
      return [
        {
          shortLabel: "Cuộn xuống Footer",
          duration: 7200,
          caption: "Vào giao diện <strong>Microsoft Rewards</strong> → Cuộn lăn chuột xuống dưới phần <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => {
            scheduleStepAction(runId, 900, () => {
              const scrollBox = document.getElementById("ms-page-scroll");
              const viewport = document.getElementById("sim-viewport");
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.add("visible");
              if (scrollBox && viewport) {
                const maxScroll = Math.max(0, scrollBox.scrollHeight - viewport.clientHeight);
                scrollBox.style.transform = `translateY(-${maxScroll}px)`;
              }
            });

            let targetInfo = null;
            scheduleStepAction(runId, 2850, () => {
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.remove("visible");
              targetInfo = moveCursorToTarget(
                "👆 Ấn vào Order history",
                "https://rewards.bing.com/redeem/orderhistory"
              );
            });

            scheduleStepAction(runId, 3800, () => triggerTargetHover(targetInfo));
            scheduleStepAction(runId, 4700, () => triggerTargetClick(targetInfo));
          }
        },
        {
          shortLabel: "Chọn Voucher Jollibee",
          duration: 5300,
          caption: "Danh sách voucher đã đổi hiện ra → Tìm dòng <strong>Jollibee Vietnam 100,000₫ eGift</strong> rồi ấn nút <strong>View details</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              <div class="ms-orders-list">
                <div class="ms-order-row is-featured">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-jollibee"><span>🍗 Jollibee</span><span style="font-size:11px;">eGIFT</span></div>
                    <div class="ms-order-info">
                      <strong>Jollibee Vietnam 100,000₫ eGift</strong>
                      <div class="ms-order-meta"><strong>5,260</strong> pts &nbsp;•&nbsp; 7/15/2026</div>
                      <div class="ms-order-no">Order no. efd1c589-2aba-4fde-91d6-29a9452b9f4a</div>
                    </div>
                  </div>
                  <div class="ms-order-right">
                    <span class="ms-view-btn" id="sim-target-el">View details</span>
                  </div>
                </div>

                <div class="ms-order-row">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-sot"><span>🏴‍☠️ Coins</span><span>550</span></div>
                    <div class="ms-order-info">
                      <strong>Lost Chest of the Ancients – 550 Coins</strong>
                      <div class="ms-order-meta"><strong>4,900</strong> pts &nbsp;•&nbsp; 6/28/2026</div>
                      <div class="ms-order-no">Order no. 07077bb9-0e8b-416e-8bf2-9a8b5d0d4978</div>
                    </div>
                  </div>
                  <div class="ms-order-right">
                    <span class="ms-view-btn">View details</span>
                  </div>
                </div>

                <div class="ms-order-row">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-grab"><span>GrabMart</span><span>eGift</span></div>
                    <div class="ms-order-info">
                      <strong>₫50000 Grabmart eGift Card</strong>
                      <div class="ms-order-meta">2,925 pts &nbsp;•&nbsp; 6/18/2026</div>
                      <div class="ms-order-no">Order no. 8cc12c86-ec5d-4980-a7ff-a54fd4090f79</div>
                    </div>
                  </div>
                  <div class="ms-order-right">
                    <span class="ms-failed-tag">▲ Order failed</span>
                    <span class="ms-view-btn">View details</span>
                  </div>
                </div>

                <div class="ms-order-row">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-grab"><span>Grab</span><span>VN</span></div>
                    <div class="ms-order-info">
                      <strong>₫50000 Grab Vietnam Gift Card</strong>
                      <div class="ms-order-meta"><strong>2,925</strong> pts &nbsp;•&nbsp; 3/31/2026</div>
                    </div>
                  </div>
                  <div class="ms-order-right">
                    <span class="ms-view-btn">View details</span>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "warn", text: "🚫 Không copy link này" },
              bodyHtml,
              startCursorX: "22%",
              startCursorY: "78%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Ấn View details (Jollibee)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Ấn URL quy đổi",
          duration: 5400,
          caption: "Bảng <strong>Order detail</strong> hiện lên → Ấn trực tiếp vào chữ <strong>URL quy đổi ↗</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              <div class="ms-orders-list" style="filter: blur(1px); opacity: 0.55;">
                <div class="ms-order-row"><div class="ms-order-left"><div class="ms-thumb ms-thumb-jollibee">Jollibee</div><div class="ms-order-info"><strong>Jollibee Vietnam 100,000₫ eGift</strong></div></div></div>
                <div class="ms-order-row"><div class="ms-order-left"><div class="ms-thumb ms-thumb-sot">Coins</div><div class="ms-order-info"><strong>Lost Chest of the Ancients</strong></div></div></div>
                <div class="ms-order-row"><div class="ms-order-left"><div class="ms-thumb ms-thumb-grab">GrabMart</div><div class="ms-order-info"><strong>₫50000 Grabmart eGift Card</strong></div></div></div>
              </div>

              <div class="ms-modal-backdrop">
                <div class="ms-modal-card">
                  <div class="ms-modal-head">
                    <span>Order detail</span>
                    <span style="color:#6b7280; font-weight:400;">✕</span>
                  </div>
                  <div class="ms-order-left" style="margin-bottom:8px;">
                    <div class="ms-thumb ms-thumb-jollibee"><span>🍗 Jollibee</span><span style="font-size:11px;">eGIFT</span></div>
                    <div class="ms-order-info">
                      <strong>Jollibee Vietnam 100,000₫ eGift</strong>
                      <div class="ms-order-meta"><strong>5,260</strong> pts</div>
                      <div class="ms-order-no">Order no. efd1c589-2aba-4fde-91d6...</div>
                    </div>
                  </div>

                  <div class="ms-rewards-box">
                    <div class="ms-rewards-box-head">
                      <span>🎁 Rewards details</span>
                      <span>⌃</span>
                    </div>
                    <div class="ms-rewards-box-body">
                      <span class="ms-redeem-url-link" id="sim-target-el">URL quy đổi ↗</span>
                    </div>
                  </div>

                  <div class="ms-completed-banner">
                    ✔ Your order has been completed.
                  </div>

                  <div class="ms-modal-actions">
                    <span class="ms-btn-dark">Resend email</span>
                    <span class="ms-btn-light">Close</span>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              bodyHtml,
              startCursorX: "78%",
              startCursorY: "36%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget(
                "👆 Ấn chữ URL quy đổi",
                "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592-aba8-a723c1ecfe07"
              );
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2500, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Giải Captcha",
          duration: 5600,
          caption: "Chuyển sang trang <strong>MERIT</strong> → Tích vào ô <strong>I'm not a robot</strong> để giải Captcha xác minh",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-header">M E R I T</div>
                <div class="merit-center">
                  <div class="merit-shield-icon">🛡️</div>
                  <div class="merit-title">Security Verification</div>
                  <p class="merit-sub">
                    To protect your reward, please complete this quick security check before revealing your gift card code.
                  </p>
                  <div class="merit-verify-widget">
                    <div class="merit-verify-left">
                      <span class="merit-checkbox" id="sim-target-el"></span>
                      <span>I'm not a robot</span>
                    </div>
                    <div style="font-size:9px; color:#9ca3af; text-align:center;">
                      <div style="font-size:15px;">🔄</div>
                      reCAPTCHA
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { icon: "🏅", title: "Order history – Microsoft...", active: false },
                { icon: "🎁", title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "warn", text: "🚫 Link trung gian (Đừng copy!)" },
              bodyHtml,
              startCursorX: "30%",
              startCursorY: "42%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Tích giải Captcha", "");
            });
            scheduleStepAction(runId, 1450, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2150, () => {
              triggerTargetClick(info);
              const cb = document.getElementById("sim-target-el");
              if (cb) {
                cb.classList.remove("is-hovered");
                cb.classList.add("is-spinning");
              }
            });
            scheduleStepAction(runId, 3050, () => {
              const cb = document.getElementById("sim-target-el");
              const tag = document.getElementById("sim-cursor-tag");
              if (cb) {
                cb.classList.remove("is-spinning");
                cb.classList.add("is-checked");
                cb.textContent = "✓";
              }
              if (tag) tag.textContent = "✅ Giải Captcha thành công!";
            });
          }
        },
        {
          shortLabel: "Reveal Code (Lần 1)",
          duration: 5200,
          caption: "Hiện thẻ <strong>₫100000 Jollibee Gift Card</strong> → Ấn nút màu xanh đậm <strong>Reveal Gift Card Code →</strong>",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-header">M E R I T</div>
                <div class="merit-center">
                  <div class="merit-title">₫100000 Jollibee Gift Card</div>
                  <p class="merit-sub" style="margin-bottom:10px;">
                    Your card is ready to use immediately at participating retailers.
                  </p>
                  <div class="merit-card-box">
                    <div class="merit-jb-art">
                      <div class="merit-jb-art-left">
                        <span style="font-size:11px; font-weight:700;">🐝 Jollibee</span>
                        <strong>eGIFT</strong>
                      </div>
                      <div class="merit-jb-bucket">🍗🪣</div>
                    </div>
                    <div class="merit-card-meta">
                      <div class="merit-price-row">
                        <strong>₫100000<span style="font-size:10px; font-weight:400;">.00</span></strong>
                        <span class="merit-pill">GIFT CARD</span>
                      </div>
                      <div class="merit-dots">•••• &nbsp;•••• &nbsp;•••• &nbsp;•••• &nbsp;&nbsp;&nbsp;&nbsp;••••</div>
                    </div>
                  </div>

                  <div class="merit-primary-btn" id="sim-target-el">
                    Reveal Gift Card Code &nbsp;→
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { icon: "🏅", title: "Order history – Microsoft...", active: false },
                { icon: "🎁", title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "warn", text: "🚫 Chưa phải link gửi shop" },
              bodyHtml,
              startCursorX: "72%",
              startCursorY: "48%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Ấn Reveal Gift Card Code →", "");
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2450, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Ấn Reveal tiếp (Lần 2)",
          duration: 5800,
          caption: "Hiện mã Card Number (UB100K...) → <strong>Ấn tiếp nút Reveal Gift Card Code ›</strong> ở bên dưới để mở sang trang Link UrBox!",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-center" style="padding-top:8px;">
                  <div class="merit-unlocked-badge">✓ Reward Unlocked</div>
                  <div class="merit-title" style="margin-bottom:8px;">Enjoy your reward!</div>

                  <div class="merit-jb-art" style="width:215px; height:68px; border-radius:9px; margin-bottom:8px;">
                    <div class="merit-jb-art-left">
                      <span style="font-size:10px; font-weight:700;">🐝 Jollibee</span>
                      <strong style="font-size:16px;">eGIFT</strong>
                    </div>
                    <div style="font-size:28px;">🍗</div>
                  </div>

                  <div class="merit-unlocked-panel">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <strong style="font-size:14px; color:#111827;">₫100000<span style="font-size:9px;">.00</span></strong>
                      <span style="font-size:9px; color:#6b7280;">VALID THRU <strong>22 Nov 2026</strong></span>
                    </div>

                    <div class="merit-cardnum-box">
                      <div>
                        <small>CARD NUMBER (Không gửi mã lẻ này)</small>
                        <strong>UB100K6B213CE</strong>
                      </div>
                      <span style="font-size:12px; color:#64748b;">❐</span>
                    </div>

                    <div style="font-size:9.5px; color:#64748b;">Please click on button to access your Gift Card</div>
                    <div class="merit-dual-btns">
                      <div class="merit-soft-btn" id="sim-target-el">Reveal Gift Card Code ›</div>
                      <div class="merit-outline-btn">|||| In-Store Barcode</div>
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { icon: "🏅", title: "Order history – Microsoft...", active: false },
                { icon: "🎁", title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "warn", text: "🚫 Ấn tiếp để qua UrBox!" },
              bodyHtml,
              startCursorX: "74%",
              startCursorY: "52%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget(
                "👆 Ấn tiếp nút này để mở UrBox!",
                "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html"
              );
            });
            scheduleStepAction(runId, 1650, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2650, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Copy Link UrBox",
          duration: 6600,
          caption: "Sang giao diện trang <strong>UrBox</strong> → Bấm lên <strong>thanh địa chỉ trình duyệt</strong> và <strong>COPY ĐƯỜNG LINK https://urbox.vn/nhan-qua/...</strong>",
          render: () => {
            const bodyHtml = `
              <div class="urbox-page">
                <div class="urbox-topbar">
                  <span></span>
                  <span style="font-size:11px; font-weight:800; color:#dc2626;">🐝 Jollibee</span>
                  <span class="urbox-lang-pill">VN | EN</span>
                </div>
                <div class="urbox-grid">
                  <div class="urbox-left-card">
                    <div>
                      <div class="urbox-voucher-art">
                        🍗 Jollibee eGIFT
                        <div style="font-size:8.5px; color:#7c2d12; font-weight:600;">Provided by URBOX</div>
                      </div>
                      <div style="font-size:9.5px; color:#374151; font-weight:600;">
                        [UrBox Voucher] JOLLIBEE chỉ sử dụng tại cửa hàng
                      </div>
                      <div style="font-size:13px; font-weight:800; color:#991b1b; margin:3px 0;">100.000 đ</div>
                    </div>
                    <div style="border-top:1px dashed #e5e7eb; padding-top:6px;">
                      <div style="font-size:10px; font-weight:800; color:#6b21a8;">📦 URBOX</div>
                      <div class="urbox-barcode"></div>
                      <div style="font-family:'JetBrains Mono',monospace; font-size:10.5px; font-weight:800; color:#111827;">
                        UB100KCC98997
                      </div>
                      <div style="font-size:8.5px; color:#dc2626; margin-top:3px;">
                        🛑 Hạn sử dụng: <strong>20-03-2027</strong>
                      </div>
                    </div>
                  </div>

                  <div class="urbox-right-terms">
                    <h4>Điều kiện sử dụng</h4>
                    <p>• eGift có thể sử dụng tại tất cả các nhà hàng Jollibee.</p>
                    <p style="color:#dc2626; font-weight:700;">• Không áp dụng Tại ứng dụng Jollibee Việt Nam</p>
                    <p>• Quý khách có thể sử dụng nhiều eGift trên cùng 1 hoá đơn.</p>
                    <p>• Vui lòng xuất trình mã eGift cho nhân viên tại quầy trước khi thanh toán.</p>
                    <h4 style="margin-top:8px;">Địa chỉ cửa hàng</h4>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; padding:5px 8px; border-radius:6px; margin-bottom:4px;">
                      🏪 BigC Hạ Long, Đường Cột 5, P.Hồng Hải, TP.Hạ Long
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; padding:5px 8px; border-radius:6px;">
                      🏪 CoopMart, 1 Lê Hồng Phong, Q.Ngô Quyền, TP.Hải Phòng
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { icon: "🏅", title: "Order history...", active: false },
                { icon: "🎁", title: "Gift Card", active: false },
                { icon: "🎁", title: "Nhận quà | UrBox", active: true }
              ],
              url: "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html",
              urlTag: { type: "good", text: "✅ LINK CHUẨN CẦN COPY" },
              urlIsTarget: true,
              bodyHtml,
              startCursorX: "48%",
              startCursorY: "64%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget("👆 Bấm chọn & Copy Link UrBox này!", "");
            });
            scheduleStepAction(runId, 1700, () => {
              triggerTargetClick(info);
              if (info && info.target) {
                info.target.classList.add("is-url-selected");
              }
              const tag = document.getElementById("sim-cursor-tag");
              if (tag) tag.textContent = "📋 Ctrl + C (Đã Copy Link!)";
            });
            scheduleStepAction(runId, 2450, () => {
              const banner = document.getElementById("sim-copy-banner");
              if (banner) banner.classList.add("visible");
            });
          }
        },
        {
          shortLabel: "Gửi Shop + QR Bank",
          duration: 6200,
          caption: "Dán <strong>Link UrBox</strong> vừa copy gửi qua Zalo / Facebook cho Shop, kèm luôn <strong>Ảnh QR Ngân hàng + SĐT chính chủ</strong>!",
          render: () => {
            const bodyHtml = `
              <div class="sim-chat-stage">
                <div class="chat-sim-window">
                  <div class="chat-bubble" id="sim-msg-1">
                    1️⃣ <strong>Mình bán Voucher Jollibee 100k (Giá thu 72.000đ):</strong><br>
                    <span style="font-family:'JetBrains Mono',monospace; font-size:11px; background:rgba(0,0,0,0.25); padding:2px 6px; border-radius:4px; display:inline-block; margin-top:3px;">
                      https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html
                    </span>
                  </div>
                  <div class="chat-bubble bubble-verify" id="sim-msg-2">
                    2️⃣ <strong>Thông tin nhận tiền & xác minh nguồn gốc:</strong><br>
                    🏦 <em>[Đính kèm Ảnh Mã QR Ngân Hàng nhận tiền]</em><br>
                    📱 SĐT chính chủ: <strong>09xx.xxx.xxx</strong>
                  </div>
                  <div class="chat-shop-reply" id="sim-msg-3">
                    ⚡ <strong>Shop (Zalo 0985.194.873 / FB trnblng):</strong> Đã nhận đúng Link UrBox chuẩn + Đủ QR & SĐT! Shop chuyển khoản ngay <strong>72.000đ</strong> cho bạn nhé! ✅
                  </div>
                </div>

                <div class="sim-chat-inputbar">
                  <span id="sim-chat-draft">📋 Dán: https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html</span>
                  <span class="sim-send-btn" id="sim-target-el">Gửi ngay ➤</span>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "💬", title: "Chat Zalo 0985.194.873 / FB trnblng", active: true }],
              url: "https://zalo.me/0985194873",
              urlTag: { type: "good", text: "⚡ Gửi 1 lần nhận tiền ngay" },
              bodyHtml,
              startCursorX: "45%",
              startCursorY: "50%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 400, () => {
              info = moveCursorToTarget("👆 Gửi Link UrBox + QR + SĐT", "");
            });
            scheduleStepAction(runId, 1150, () => {
              triggerTargetClick(info);
              const m1 = document.getElementById("sim-msg-1");
              const draft = document.getElementById("sim-chat-draft");
              if (m1) m1.classList.add("visible");
              if (draft) draft.textContent = "Đính kèm Ảnh QR Ngân hàng + SĐT...";
            });
            scheduleStepAction(runId, 2150, () => {
              const m2 = document.getElementById("sim-msg-2");
              const draft = document.getElementById("sim-chat-draft");
              if (m2) m2.classList.add("visible");
              if (draft) draft.textContent = "Đã gửi đủ thông tin chuẩn trong 1 lần!";
            });
            scheduleStepAction(runId, 3300, () => {
              const m3 = document.getElementById("sim-msg-3");
              if (m3) m3.classList.add("visible");
            });
          }
        }
      ];
    }

    // 2. GRABMART: 4 BƯỚC MÔ PHỎNG TỪ MICROSOFT REWARDS -> COPY LINK ACTIVE -> GỬI SHOP
    if (card.id === "grabmart") {
      return [
        {
          shortLabel: "Cuộn xuống Footer",
          duration: 6800,
          caption: "Vào <strong>Microsoft Rewards</strong> → Cuộn lăn chuột xuống dưới <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => {
            scheduleStepAction(runId, 850, () => {
              const scrollBox = document.getElementById("ms-page-scroll");
              const viewport = document.getElementById("sim-viewport");
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.add("visible");
              if (scrollBox && viewport) {
                scrollBox.style.transform = `translateY(-${Math.max(0, scrollBox.scrollHeight - viewport.clientHeight)}px)`;
              }
            });
            let info = null;
            scheduleStepAction(runId, 2750, () => {
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.remove("visible");
              info = moveCursorToTarget("👆 Ấn vào Order history", "https://rewards.bing.com/redeem/orderhistory");
            });
            scheduleStepAction(runId, 3650, () => triggerTargetHover(info));
            scheduleStepAction(runId, 4550, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Mở đơn GrabMart",
          duration: 5200,
          caption: "Tại <strong>Order history</strong> → Chọn đơn <strong>GrabMart 100,000₫ eGift Card</strong> → Ấn <strong>View details</strong> & mở <strong>URL quy đổi</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              <div class="ms-orders-list">
                <div class="ms-order-row is-featured">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-grab"><span>🛒 GrabMart</span><span style="font-size:10px;">100,000₫</span></div>
                    <div class="ms-order-info">
                      <strong>₫100000 Grabmart eGift Card</strong>
                      <div class="ms-order-meta"><strong>5,850</strong> pts &nbsp;•&nbsp; Completed</div>
                      <div class="ms-order-no">Order no. 9ab42c11-7d3e-4980-a7ff-grabmart100k</div>
                    </div>
                  </div>
                  <div class="ms-order-right">
                    <span class="ms-view-btn" id="sim-target-el">View details</span>
                  </div>
                </div>
                <div class="ms-order-row">
                  <div class="ms-order-left">
                    <div class="ms-thumb ms-thumb-jollibee"><span>🍗 Jollibee</span><span>eGIFT</span></div>
                    <div class="ms-order-info"><strong>Jollibee Vietnam 100,000₫ eGift</strong><div class="ms-order-meta">5,260 pts</div></div>
                  </div>
                  <div class="ms-order-right"><span class="ms-view-btn">View details</span></div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "warn", text: "🚫 Không copy link này" },
              bodyHtml
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Ấn View details (GrabMart)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Copy Link Active",
          duration: 6000,
          caption: "Mở qua bước xác minh tới trang <strong>Link Active GrabMart</strong> cuối cùng → <strong>Copy đường Link Active trên thanh địa chỉ!</strong>",
          render: () => {
            const bodyHtml = `
              <div class="merit-page" style="background:#f0fdf4;">
                <div class="urbox-topbar" style="width:100%;">
                  <span style="font-weight:800; color:#15803d; font-size:12px;">🛒 GrabMart eGift Voucher</span>
                  <span class="status-badge buying">Link Active Chuẩn</span>
                </div>
                <div class="merit-center">
                  <div class="merit-card-box" style="border:1px solid #86efac;">
                    <div class="ms-thumb-grab" style="height:82px; padding:12px; color:#fff; display:flex; justify-content:space-between; align-items:flex-end;">
                      <div><small>Voucher</small><strong style="display:block; font-size:18px;">GrabMart 100.000đ</strong></div>
                      <span style="font-size:30px;">🛒</span>
                    </div>
                    <div class="merit-card-meta">
                      <strong style="color:#15803d; font-size:13px;">Sẵn sàng kích hoạt (Link Active)</strong>
                      <div style="font-size:10px; color:#6b7280; margin-top:3px;">Copy đường dẫn Link Active trên thanh địa chỉ trình duyệt để gửi cho Shop!</div>
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { icon: "🏅", title: "Order history...", active: false },
                { icon: "🛒", title: "GrabMart Active Voucher", active: true }
              ],
              url: "https://gift.grab.com/active-voucher/grabmart-100k-xxxxxxxx",
              urlTag: { type: "good", text: "✅ COPY LINK ACTIVE NÀY" },
              urlIsTarget: true,
              bodyHtml
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget("👆 Copy Link Active này!", "");
            });
            scheduleStepAction(runId, 1650, () => {
              triggerTargetClick(info);
              if (info && info.target) info.target.classList.add("is-url-selected");
            });
            scheduleStepAction(runId, 2350, () => {
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "✅ ĐÃ COPY LINK ACTIVE GRABMART! Gửi kèm QR Bank + SĐT cho Shop!";
                banner.classList.add("visible");
              }
            });
          }
        },
        {
          shortLabel: "Gửi Shop + QR Bank",
          duration: 5800,
          caption: "Gửi <strong>Link Active GrabMart</strong> + <strong>Ảnh QR Ngân hàng + SĐT chính chủ</strong> trong 1 lần nhắn (Thu 70.000đ)",
          render: () => {
            const bodyHtml = `
              <div class="sim-chat-stage">
                <div class="chat-sim-window">
                  <div class="chat-bubble" id="sim-msg-1">
                    1️⃣ <strong>Bán Voucher GrabMart 100k (Giá thu 70.000đ):</strong><br>
                    Link Active: https://.../grabmart-100k-xxxxxxxx
                  </div>
                  <div class="chat-bubble bubble-verify" id="sim-msg-2">
                    2️⃣ 🏦 <em>[Ảnh Mã QR Ngân Hàng]</em> + 📱 SĐT xác minh: <strong>09xx.xxx.xxx</strong>
                  </div>
                  <div class="chat-shop-reply" id="sim-msg-3">
                    ⚡ <strong>Shop:</strong> Đã nhận Link Active chuẩn + QR & SĐT! Chuyển khoản <strong>70.000đ</strong> ngay nhé! ✅
                  </div>
                </div>
                <div class="sim-chat-inputbar">
                  <span>📋 Gửi Link Active + QR + SĐT</span>
                  <span class="sim-send-btn" id="sim-target-el">Gửi ngay ➤</span>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "💬", title: "Chat Zalo 0985.194.873 / FB trnblng", active: true }],
              url: "https://zalo.me/0985194873",
              bodyHtml
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 450, () => { info = moveCursorToTarget("👆 Ấn Gửi", ""); });
            scheduleStepAction(runId, 1150, () => {
              triggerTargetClick(info);
              const m1 = document.getElementById("sim-msg-1");
              if (m1) m1.classList.add("visible");
            });
            scheduleStepAction(runId, 2050, () => {
              const m2 = document.getElementById("sim-msg-2");
              if (m2) m2.classList.add("visible");
            });
            scheduleStepAction(runId, 3150, () => {
              const m3 = document.getElementById("sim-msg-3");
              if (m3) m3.classList.add("visible");
            });
          }
        }
      ];
    }

    // 3. OVERWATCH COINS: 3 BƯỚC MÔ PHỎNG LẤY MÃ CODE -> GỬI KÈM QR + SĐT
    if (card.id === "overwatch") {
      return [
        {
          shortLabel: "Vào Order history",
          duration: 6600,
          caption: "Vào <strong>Microsoft Rewards</strong> → Cuộn xuống <strong>Footer</strong> → Ấn <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => {
            scheduleStepAction(runId, 850, () => {
              const scrollBox = document.getElementById("ms-page-scroll");
              const viewport = document.getElementById("sim-viewport");
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.add("visible");
              if (scrollBox && viewport) {
                scrollBox.style.transform = `translateY(-${Math.max(0, scrollBox.scrollHeight - viewport.clientHeight)}px)`;
              }
            });
            let info = null;
            scheduleStepAction(runId, 2750, () => {
              const indicator = document.getElementById("sim-scroll-indicator");
              if (indicator) indicator.classList.remove("visible");
              info = moveCursorToTarget("👆 Ấn Order history", "https://rewards.bing.com/redeem/orderhistory");
            });
            scheduleStepAction(runId, 3650, () => triggerTargetHover(info));
            scheduleStepAction(runId, 4550, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Copy Mã Code 1000 Coins",
          duration: 5400,
          caption: "Mở chi tiết đơn <strong>1000 Overwatch Coins</strong> → Copy trực tiếp dãy <strong>Mã Code (PIN)</strong> dạng chữ!",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              <div class="ms-modal-backdrop" style="background:rgba(15,23,42,0.35);">
                <div class="ms-modal-card">
                  <div class="ms-modal-head"><span>Order detail</span><span>✕</span></div>
                  <div class="ms-order-left" style="margin-bottom:8px;">
                    <div class="ms-thumb" style="background:linear-gradient(135deg,#ea580c,#9a3412);"><span>🎮 OW2</span><span>1000</span></div>
                    <div class="ms-order-info">
                      <strong>Overwatch Coins Digital Code – 1000 Coins</strong>
                      <div class="ms-order-meta"><strong>10,000</strong> pts</div>
                    </div>
                  </div>
                  <div class="ms-rewards-box">
                    <div class="ms-rewards-box-head"><span>🔑 PIN / Gift Card Code</span></div>
                    <div class="ms-rewards-box-body" style="display:flex; justify-content:space-between; align-items:center;">
                      <strong style="font-family:'JetBrains Mono',monospace; font-size:12.5px; color:#0f172a;">OW2-8492-XXXX-XXXX-2026</strong>
                      <span class="ms-view-btn" id="sim-target-el" style="font-weight:800; color:#047857; border-color:#22c55e;">📋 Copy Code</span>
                    </div>
                  </div>
                  <div class="ms-completed-banner">✔ Chỉ cần gửi Mã Code dạng chữ (Không gửi link web).</div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              bodyHtml
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => { info = moveCursorToTarget("👆 Copy Mã Overwatch", ""); });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2350, () => {
              triggerTargetClick(info);
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "✅ ĐÃ COPY MÃ OVERWATCH 1000 COINS! Gửi kèm QR Bank + SĐT!";
                banner.classList.add("visible");
              }
            });
          }
        },
        {
          shortLabel: "Gửi Mã + QR + SĐT",
          duration: 5800,
          caption: "Dán <strong>Mã Code Overwatch 1000 Coins</strong> + <strong>Ảnh QR Ngân hàng + SĐT</strong> gửi cho Shop (Thu 140.000đ)",
          render: () => {
            const bodyHtml = `
              <div class="sim-chat-stage">
                <div class="chat-sim-window">
                  <div class="chat-bubble" id="sim-msg-1">
                    1️⃣ <strong>Bán Overwatch 1000 Coins (Giá thu 140.000đ):</strong><br>
                    Mã Code: <code>OW2-8492-XXXX-XXXX-2026</code>
                  </div>
                  <div class="chat-bubble bubble-verify" id="sim-msg-2">
                    2️⃣ 🏦 <em>[Ảnh Mã QR Ngân Hàng]</em> + 📱 SĐT xác minh: <strong>09xx.xxx.xxx</strong>
                  </div>
                  <div class="chat-shop-reply" id="sim-msg-3">
                    ⚡ <strong>Shop:</strong> Đã nhận Mã Code + QR & SĐT! Check xong chuyển khoản <strong>140.000đ</strong> ngay! ✅
                  </div>
                </div>
                <div class="sim-chat-inputbar">
                  <span>📋 Dán Mã Overwatch + QR + SĐT</span>
                  <span class="sim-send-btn" id="sim-target-el">Gửi ngay ➤</span>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [{ icon: "💬", title: "Chat Zalo 0985.194.873 / FB trnblng", active: true }],
              url: "https://zalo.me/0985194873",
              bodyHtml
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 450, () => { info = moveCursorToTarget("👆 Ấn Gửi", ""); });
            scheduleStepAction(runId, 1150, () => {
              triggerTargetClick(info);
              const m1 = document.getElementById("sim-msg-1");
              if (m1) m1.classList.add("visible");
            });
            scheduleStepAction(runId, 2050, () => {
              const m2 = document.getElementById("sim-msg-2");
              if (m2) m2.classList.add("visible");
            });
            scheduleStepAction(runId, 3150, () => {
              const m3 = document.getElementById("sim-msg-3");
              if (m3) m3.classList.add("visible");
            });
          }
        }
      ];
    }

    // 4. ROBLOX: 4 BƯỚC MÔ PHỎNG LẤY MÃ + ẢNH WEB ORDER HISTORY + ẢNH MAIL MICROSOFT + GỬI KÈM QR & SĐT
    return [
      {
        shortLabel: "1. Lấy Mã & Chụp Web MS",
        duration: 5800,
        caption: "Tại <strong>Order history</strong> trên web Microsoft Rewards → Copy <strong>Mã Code Roblox</strong> VÀ <strong>chụp ảnh màn hình lịch sử đổi thưởng này</strong>!",
        render: () => {
          const bodyHtml = `
            ${renderMsNavbar("redeem")}
            <div class="ms-modal-backdrop" style="background:rgba(15,23,42,0.35);">
              <div class="ms-modal-card">
                <div class="ms-modal-head"><span>Order detail (Chụp ảnh màn hình này 📸)</span><span>✕</span></div>
                <div class="ms-order-left" style="margin-bottom:8px;">
                  <div class="ms-thumb" style="background:linear-gradient(135deg,#2563eb,#1e3a8a);"><span>🧱 ROBLOX</span><span>840 / 1050</span></div>
                  <div class="ms-order-info">
                    <strong>Roblox Digital Card – 840 / 1050 Robux</strong>
                    <div class="ms-order-meta">Microsoft Rewards Order History</div>
                  </div>
                </div>
                <div class="ms-rewards-box">
                  <div class="ms-rewards-box-head"><span>🔑 PIN Code Roblox</span></div>
                  <div class="ms-rewards-box-body" style="display:flex; justify-content:space-between; align-items:center;">
                    <strong style="font-family:'JetBrains Mono',monospace; font-size:12px; color:#0f172a;">RBX-9921-XXXX-XXXX</strong>
                    <span class="ms-view-btn" id="sim-target-el" style="font-weight:800; color:#1d4ed8; border-color:#3b82f6;">📋 Copy + 📸 Chụp Web</span>
                  </div>
                </div>
                <div class="ms-completed-banner">✔ Bằng chứng 1/2: Ảnh lịch sử đổi trên website Microsoft Rewards.</div>
              </div>
            </div>
          `;
          return renderBrowserShell({
            tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
            url: "https://rewards.bing.com/redeem/orderhistory",
            urlTag: { type: "good", text: "📸 Chụp ảnh màn hình trang này" },
            bodyHtml
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => { info = moveCursorToTarget("👆 Copy Mã & Chụp màn hình Web", ""); });
          scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2400, () => {
            triggerTargetClick(info);
            const banner = document.getElementById("sim-copy-banner");
            if (banner) {
              banner.textContent = "📸 Đã lưu Mã Code + Ảnh chụp lịch sử đổi trên Web MS Rewards!";
              banner.classList.add("visible");
            }
          });
        }
      },
      {
        shortLabel: "2. Chụp Mail Microsoft",
        duration: 5500,
        caption: "Mở hộp thư Email nhận thưởng → <strong>Chụp ảnh màn hình Email từ Microsoft gửi mã Roblox về</strong> (Bằng chứng 2/2)",
        render: () => {
          const bodyHtml = `
            <div class="urbox-page" style="background:#f8fafc;">
              <div class="urbox-topbar">
                <strong style="font-size:11.5px; color:#0f172a;">📧 Hộp thư đến — Your Microsoft Rewards Order</strong>
                <span class="status-badge buying">Email từ Microsoft</span>
              </div>
              <div style="padding:14px 20px;">
                <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:10px; padding:14px; box-shadow:0 4px 14px rgba(0,0,0,0.05);">
                  <div style="display:flex; justify-content:space-between; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:10px;">
                    <div>
                      <strong style="font-size:12px; color:#111827;">Microsoft Rewards &lt;microsoftrewards@e.microsoft.com&gt;</strong>
                      <div style="font-size:10px; color:#64748b;">Here is your Roblox Digital Gift Card reward!</div>
                    </div>
                    <span class="ms-view-btn" id="sim-target-el" style="border-color:#2563eb; color:#1d4ed8; font-weight:800;">📸 Chụp ảnh Mail này</span>
                  </div>
                  <div style="font-size:11px; color:#334155; line-height:1.55;">
                    Reward: <strong>Roblox Digital Card (840 / 1050 Robux)</strong><br>
                    PIN Code: <strong style="font-family:'JetBrains Mono',monospace;">RBX-9921-XXXX-XXXX</strong><br>
                    Order Number: <code>efd1c589-roblox-msrewards</code>
                  </div>
                </div>
              </div>
            </div>
          `;
          return renderBrowserShell({
            tabs: [
              { icon: "🏅", title: "Order history...", active: false },
              { icon: "📧", title: "Mail – Microsoft Rewards Order", active: true }
            ],
            url: "https://outlook.live.com/mail/0/inbox/microsoft-rewards",
            urlTag: { type: "good", text: "📸 Chụp ảnh Email Microsoft" },
            bodyHtml
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => { info = moveCursorToTarget("📸 Chụp ảnh Email Microsoft", ""); });
          scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2350, () => {
            triggerTargetClick(info);
            const banner = document.getElementById("sim-copy-banner");
            if (banner) {
              banner.textContent = "✅ Đã đủ 2 ảnh bằng chứng (Ảnh Web MS + Ảnh Email Microsoft)!";
              banner.classList.add("visible");
            }
          });
        }
      },
      {
        shortLabel: "3. Gửi Đủ Bộ + QR + SĐT",
        duration: 6200,
        caption: "Gửi 1 lần qua Zalo/FB: <strong>Mã Code Roblox + Ảnh Web MS + Ảnh Mail MS + Ảnh QR Ngân hàng + SĐT</strong> (840R$=185k • 1050R$=230k)",
        render: () => {
          const bodyHtml = `
            <div class="sim-chat-stage">
              <div class="chat-sim-window">
                <div class="chat-bubble" id="sim-msg-1">
                  1️⃣ <strong>Bán Giftcard Roblox (840R$ = 185k / 1050R$ = 230k):</strong><br>
                  Mã Code: <code>RBX-9921-XXXX-XXXX</code><br>
                  📸 <em>[Đính kèm 1: Ảnh lịch sử đổi trên Web MS] + [Đính kèm 2: Ảnh Mail từ Microsoft]</em>
                </div>
                <div class="chat-bubble bubble-verify" id="sim-msg-2">
                  2️⃣ 🏦 <em>[Đính kèm 3: Ảnh Mã QR Ngân Hàng]</em> + 📱 SĐT xác minh: <strong>09xx.xxx.xxx</strong>
                </div>
                <div class="chat-shop-reply" id="sim-msg-3">
                  ⚡ <strong>Shop:</strong> Đã nhận đủ Mã + 2 Ảnh bằng chứng MS + QR & SĐT! Chuyển khoản ngay cho bạn nhé! ✅
                </div>
              </div>
              <div class="sim-chat-inputbar">
                <span>📋 Gửi Mã + 2 Ảnh MS + QR Bank + SĐT</span>
                <span class="sim-send-btn" id="sim-target-el">Gửi ngay ➤</span>
              </div>
            </div>
          `;
          return renderBrowserShell({
            tabs: [{ icon: "💬", title: "Chat Zalo 0985.194.873 / FB trnblng", active: true }],
            url: "https://zalo.me/0985194873",
            bodyHtml
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 450, () => { info = moveCursorToTarget("👆 Gửi trọn bộ 1 lần", ""); });
          scheduleStepAction(runId, 1150, () => {
            triggerTargetClick(info);
            const m1 = document.getElementById("sim-msg-1");
            if (m1) m1.classList.add("visible");
          });
          scheduleStepAction(runId, 2150, () => {
            const m2 = document.getElementById("sim-msg-2");
            if (m2) m2.classList.add("visible");
          });
          scheduleStepAction(runId, 3300, () => {
            const m3 = document.getElementById("sim-msg-3");
            if (m3) m3.classList.add("visible");
          });
        }
      }
    ];
  }

  // ============================================================================
  // KHỞI TẠO THÔNG TIN CHUNG & BẢNG GIÁ
  // ============================================================================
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

  function renderPricingCards() {
    pricingGrid.innerHTML = "";
    playerQuickTabs.innerHTML = "";

    config.cards.forEach((card, index) => {
      const isBuying = card.status === "buying";
      const isActive = index === activeCardIndex;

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
          <span class="watch-guide-pill">${isActive ? "▶ Đang chiếu" : "Xem mô phỏng →"}</span>
        </div>
      `;

      btn.addEventListener("click", () => selectCard(index, true));
      pricingGrid.appendChild(btn);

      const qTab = document.createElement("button");
      qTab.type = "button";
      qTab.className = `quick-tab-btn ${isActive ? "active" : ""}`;
      qTab.textContent = `${card.icon} ${card.shortName}`;
      qTab.addEventListener("click", () => selectCard(index, false));
      playerQuickTabs.appendChild(qTab);
    });
  }

  function renderSceneTabs(scenes) {
    sceneTabsContainer.innerHTML = "";
    scenes.forEach((sc, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `scene-tab ${idx === activeSceneIndex ? "active" : ""} ${idx < activeSceneIndex ? "done" : ""}`;
      btn.innerHTML = `
        <span class="scene-num">B${idx + 1}</span>
        <span class="scene-name">${sc.shortLabel}</span>
      `;
      btn.addEventListener("click", () => setScene(idx));
      sceneTabsContainer.appendChild(btn);
    });
  }

  function getCurrentSceneDuration() {
    const card = config.cards[activeCardIndex];
    const scenes = getScenesForCard(card);
    const scene = scenes[activeSceneIndex] || scenes[0];
    return scene.duration || 5600;
  }

  function renderPlayerState() {
    clearSceneTimeouts();
    sceneRunId += 1;
    const currentRunId = sceneRunId;

    const card = config.cards[activeCardIndex];
    const scenes = getScenesForCard(card);
    if (activeSceneIndex >= scenes.length) activeSceneIndex = 0;
    const scene = scenes[activeSceneIndex];

    // Cập nhật thanh tiêu đề & phụ đề từng bước
    playerCurrentCardTitle.textContent = `${card.icon} ${card.name}`;
    stageSceneIndicator.textContent = `Bước ${activeSceneIndex + 1} / ${scenes.length}`;
    stageStepBadge.textContent = `BƯỚC ${activeSceneIndex + 1}/${scenes.length}`;
    stageWindowTitle.innerHTML = scene.caption;

    // Render thanh timeline bước
    renderSceneTabs(scenes);

    // Render giao diện trình duyệt giả lập và chạy kịch bản chuột/scroll
    animatedStageContent.innerHTML = scene.render();
    requestAnimationFrame(() => {
      if (scene.play) scene.play(currentRunId);
    });

    // Cập nhật cột Checklist Đúng / Sai & Mẫu tin nhắn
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
    const scenes = getScenesForCard(config.cards[activeCardIndex]);
    activeSceneIndex = ((sceneIdx % scenes.length) + scenes.length) % scenes.length;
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
      const duration = getCurrentSceneDuration();
      progressPercent += (TICK_MS / duration) * 100;
      if (progressPercent >= 100) {
        setScene(activeSceneIndex + 1);
      } else {
        updateProgressBar();
      }
    }, TICK_MS);
  }

  function initPlayerControls() {
    prevSceneBtn.addEventListener("click", () => {
      setScene(activeSceneIndex - 1);
    });

    togglePlayBtn.addEventListener("click", () => {
      isPlaying = !isPlaying;
      togglePlayBtn.textContent = isPlaying ? "⏸ Tạm dừng" : "▶ Tự động chạy";
    });

    nextSceneBtn.addEventListener("click", () => {
      setScene(activeSceneIndex + 1);
    });

    restartSceneBtn.addEventListener("click", () => {
      isPlaying = true;
      togglePlayBtn.textContent = "⏸ Tạm dừng";
      setScene(0);
    });
  }

  // Khởi chạy
  initGlobalInfo();
  renderPricingCards();
  renderPlayerState();
  initPlayerControls();
  startAutoLoop();
})();
