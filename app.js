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

  const COPY_ICON_SVG = `
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
    </svg>
  `;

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
  // REUSABLE UI FRAGMENTS (MICROSOFT REWARDS, ORDER HISTORY, BROWSER CHROME)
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
          <span>14,520</span>
          <span class="ms-coin-pill">🏅</span>
          <span class="ms-avatar">MS</span>
        </div>
      </div>
    `;
  }

  // Danh sách Order History chuẩn theo thứ tự: 1. Jollibee -> 2. Overwatch -> 3. Roblox -> 4. GrabMart
  function renderOrderHistoryList(featuredId, blurred) {
    const styleAttr = blurred ? 'style="filter: blur(1px); opacity: 0.5; padding: 8px 20px; gap: 6px;"' : 'style="padding: 8px 20px; gap: 6px;"';

    return `
      <div class="ms-orders-list" ${styleAttr}>
        <div class="ms-order-row ${featuredId === "jollibee" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/jollibee.png" alt="Jollibee eGIFT" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>Jollibee Vietnam 100,000₫ eGift</strong>
              <div class="ms-order-meta"><strong>5,460</strong> pts &nbsp;|&nbsp; 7/15/2026</div>
              <div class="ms-order-no">Order no. efd1c589-2aba-4fde-91d6-29a9452b9f4a</div>
            </div>
          </div>
          <div class="ms-order-right">
            <span class="ms-view-btn" ${featuredId === "jollibee" && !blurred ? 'id="sim-target-el"' : ""}>View details</span>
          </div>
        </div>

        <div class="ms-order-row ${featuredId === "overwatch" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/overwatch.png" alt="Overwatch 2 Coins" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>Overwatch Digital Code—1000 Coins</strong>
              <div class="ms-order-meta"><strong>9,800</strong> pts &nbsp;|&nbsp; 11/14/2026</div>
              <div class="ms-order-no">Order no. f8a064e2-d305-4762-8ea8-e7b272ead9b3</div>
            </div>
          </div>
          <div class="ms-order-right">
            <span class="ms-view-btn" ${featuredId === "overwatch" && !blurred ? 'id="sim-target-el"' : ""}>View details</span>
          </div>
        </div>

        <div class="ms-order-row ${featuredId === "roblox" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/roblox.png" alt="Roblox Digital Card" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>Roblox Digital Card</strong>
              <div class="ms-order-meta"><strong>13,400</strong> pts &nbsp;|&nbsp; 2/10/2026</div>
              <div class="ms-order-no">Order no. e47ad314-5ff2-4476-81c0-7ce9e6c7822f</div>
            </div>
          </div>
          <div class="ms-order-right">
            <span class="ms-view-btn" ${featuredId === "roblox" && !blurred ? 'id="sim-target-el"' : ""}>View details</span>
          </div>
        </div>

        <div class="ms-order-row ${featuredId === "grabmart" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/grabmart.jpg" alt="GrabMart eGift Card" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>₫100000 Grabmart eGift Card</strong>
              <div class="ms-order-meta"><strong>5,850</strong> pts &nbsp;|&nbsp; 7/18/2026</div>
              <div class="ms-order-no">Order no. 7c8125e9-a436-44f0-9907-294dfa307c5c</div>
            </div>
          </div>
          <div class="ms-order-right">
            <span class="ms-view-btn" ${featuredId === "grabmart" && !blurred ? 'id="sim-target-el"' : ""}>View details</span>
          </div>
        </div>
      </div>
    `;
  }

  function triggerScreenshotSnap(bannerText) {
    const frame = document.getElementById("sim-screenshot-frame");
    const flash = document.getElementById("sim-shutter-flash");
    const banner = document.getElementById("sim-copy-banner");
    if (frame) frame.classList.add("visible");
    if (flash) {
      flash.classList.remove("snap");
      void flash.offsetWidth;
      flash.classList.add("snap");
    }
    if (banner && bannerText) {
      banner.textContent = bannerText;
      banner.classList.add("visible");
    }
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
          ✅ ĐÃ COPY THÀNH CÔNG! Gửi ngay cho Shop kèm QR Bank + SĐT!
        </div>

        <div class="sim-viewport" id="sim-viewport">
          ${bodyHtml}
          <div class="sim-screenshot-frame" id="sim-screenshot-frame"></div>
          <div class="sim-shutter-flash" id="sim-shutter-flash"></div>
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
                <strong>🪙 14,520</strong>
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

  function playMsDashboardScrollStep(runId) {
    scheduleStepAction(runId, 850, () => {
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
    scheduleStepAction(runId, 2800, () => {
      const indicator = document.getElementById("sim-scroll-indicator");
      if (indicator) indicator.classList.remove("visible");
      targetInfo = moveCursorToTarget(
        "👆 Ấn vào Order history",
        "https://rewards.bing.com/redeem/orderhistory"
      );
    });

    scheduleStepAction(runId, 3750, () => triggerTargetHover(targetInfo));
    scheduleStepAction(runId, 4650, () => triggerTargetClick(targetInfo));
  }

  function moveCursorToTarget(tagText, previewUrl) {
    const shell = document.getElementById("sim-browser-shell");
    const target = document.getElementById("sim-target-el");
    const cursor = document.getElementById("sim-cursor");
    const cursorTag = document.getElementById("sim-cursor-tag");
    const urlPreview = document.getElementById("sim-url-preview");
    if (!shell || !target || !cursor) return null;

    const shellRect = shell.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();

    const isUrlBar = target.classList.contains("sim-address-bar");
    const isMailPaper = target.classList.contains("gmail-paper");
    const xRatio = isUrlBar ? 0.42 : isMailPaper ? 0.88 : 0.52;
    const yRatio = isMailPaper ? 0.22 : 0.55;
    const x = targetRect.left - shellRect.left + targetRect.width * xRatio;
    const y = targetRect.top - shellRect.top + targetRect.height * yRatio;

    cursor.classList.toggle("tag-left", x > shellRect.width * 0.56);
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
    // 1. JOLLIBEE: 8 BƯỚC CHUẨN TỪ MICROSOFT REWARDS (5,460 pts) -> MERIT (UB100xxxxx / Reveal) -> URBOX -> GỬI SHOP
    if (card.id === "jollibee") {
      return [
        {
          shortLabel: "Cuộn xuống Footer",
          duration: 7000,
          caption: "Vào giao diện <strong>Microsoft Rewards</strong> → Cuộn lăn chuột xuống dưới phần <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn Voucher Jollibee",
          duration: 5300,
          caption: "Trang <strong>Order history</strong> hiện ra (Jollibee → Overwatch → Roblox) → Ấn <strong>View details</strong> ở dòng <strong>Jollibee 100,000₫ (5,460 pts)</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("jollibee", false)}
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
              ${renderOrderHistoryList("jollibee", true)}

              <div class="ms-modal-backdrop">
                <div class="ms-modal-card">
                  <div class="ms-modal-head">
                    <span>Order detail</span>
                    <span style="color:#6b7280; font-weight:400;">✕</span>
                  </div>
                  <div class="ms-order-left" style="margin-bottom:8px;">
                    <img src="assets/jollibee.png" alt="Jollibee eGIFT" class="ms-thumb-img-lg" />
                    <div class="ms-order-info">
                      <strong>Jollibee Vietnam 100,000₫ eGift</strong>
                      <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">5,460</strong> pts</div>
                      <div class="ms-order-no">Order no. efd1c589-2aba-4fde-91d6-29a9452b9f4a</div>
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
          shortLabel: "Xác minh bảo mật",
          duration: 5500,
          caption: "Chuyển sang trang <strong>MERIT</strong> → Tích vào ô xác minh bảo mật (Giải Captcha) để mở khóa quà",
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
                      <span>Xác minh không phải người máy</span>
                    </div>
                    <div style="font-size:9px; color:#9ca3af; text-align:center;">
                      <div style="font-size:15px;">🔄</div>
                      Security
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
              info = moveCursorToTarget("👆 Tích ô xác minh", "");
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
              if (tag) tag.textContent = "✅ Đã mở khóa thành công!";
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
                  <p class="merit-sub" style="margin-bottom:8px;">
                    Your card is ready to use immediately at participating retailers.
                  </p>
                  <div class="merit-card-box">
                    <img src="assets/jollibee.png" alt="Jollibee eGIFT" class="merit-jb-img" />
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
          shortLabel: "Mã UB100... / Ấn tiếp",
          duration: 6000,
          caption: "Hiện mã <strong>UB100xxxxx</strong> → Bạn có thể <strong>Copy mã UB100xxxxx này gửi luôn cho Shop</strong>, hoặc ấn tiếp <strong>Reveal Gift Card Code ›</strong> để lấy Link UrBox!",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-center" style="padding-top:6px;">
                  <div class="merit-unlocked-badge">✓ Reward Unlocked</div>
                  <div class="merit-title" style="margin-bottom:6px;">Enjoy your reward!</div>

                  <img src="assets/jollibee.png" alt="Jollibee eGIFT" class="merit-jb-img-sm" />

                  <div class="merit-unlocked-panel">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <strong style="font-size:14px; color:#111827;">₫100000<span style="font-size:9px;">.00</span></strong>
                      <span style="font-size:9px; color:#6b7280;">VALID THRU <strong>22 Nov 2026</strong></span>
                    </div>

                    <div class="merit-cardnum-box" style="border-color:#86efac; background:#f0fdf4;">
                      <div>
                        <small style="color:#15803d; font-weight:700;">CARD NUMBER (Copy mã này gửi Shop luôn cũng được ✓)</small>
                        <strong>UB100K6B213CE</strong>
                      </div>
                      <span class="ms-copy-icon-btn" style="color:#15803d;">${COPY_ICON_SVG}</span>
                    </div>

                    <div style="font-size:9.5px; color:#64748b;">Hoặc ấn tiếp nút dưới để qua trang lấy Link UrBox:</div>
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
              urlTag: { type: "good", text: "💡 Copy mã UB100... hoặc ấn tiếp" },
              bodyHtml,
              startCursorX: "74%",
              startCursorY: "52%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget(
                "👆 Ấn tiếp để mở trang Link UrBox!",
                "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html"
              );
            });
            scheduleStepAction(runId, 1650, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2650, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Copy Link UrBox",
          duration: 6500,
          caption: "Sang giao diện <strong>UrBox</strong> → Bấm lên <strong>thanh địa chỉ trình duyệt</strong> để <strong>Copy Link https://urbox.vn/nhan-qua/...</strong> (hoặc copy mã UB100xxxxx bên dưới)",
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
                      <img src="assets/jollibee.png" alt="Jollibee UrBox" class="urbox-jb-img" />
                      <div style="font-size:9.5px; color:#374151; font-weight:600;">
                        [UrBox Voucher] JOLLIBEE chỉ sử dụng tại cửa hàng
                      </div>
                      <div style="font-size:13px; font-weight:800; color:#991b1b; margin:3px 0;">100.000 đ</div>
                    </div>
                    <div style="border-top:1px dashed #e5e7eb; padding-top:6px;">
                      <div style="font-size:10px; font-weight:800; color:#6b21a8;">📦 URBOX</div>
                      <div class="urbox-barcode"></div>
                      <div style="font-size:11px; font-weight:800; color:#111827;">
                        UB100KCC98997
                      </div>
                      <div style="font-size:8.5px; color:#dc2626; margin-top:2px;">
                        Hạn sử dụng: <strong>20-03-2027</strong>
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
              if (banner) {
                banner.textContent = "✅ ĐÃ COPY LINK URBOX! (Gửi Link này hoặc mã UB100xxxxx đều được)";
                banner.classList.add("visible");
              }
            });
          }
        },
        {
          shortLabel: "Gửi Shop + QR Bank",
          duration: 6200,
          caption: "Dán <strong>Link UrBox</strong> (hoặc mã <strong>UB100xxxxx</strong>) gửi qua Zalo / Facebook cho Shop, kèm <strong>Ảnh QR Ngân hàng + SĐT chính chủ</strong>!",
          render: () => {
            const bodyHtml = `
              <div class="sim-chat-stage">
                <div class="chat-sim-window">
                  <div class="chat-bubble" id="sim-msg-1">
                    1️⃣ <strong>Mình bán Voucher Jollibee 100k (Giá thu 72.000đ):</strong><br>
                    <span style="font-size:11.5px; background:rgba(0,0,0,0.25); padding:2px 7px; border-radius:4px; display:inline-block; margin-top:3px;">
                      https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html
                    </span>
                    <div style="font-size:10.5px; opacity:0.9; margin-top:2px;">(Hoặc gửi mã UB100K6B213CE đều được)</div>
                  </div>
                  <div class="chat-bubble bubble-verify" id="sim-msg-2">
                    2️⃣ <strong>Thông tin nhận tiền & xác minh nguồn gốc:</strong><br>
                    🏦 <em>[Đính kèm Ảnh Mã QR Ngân Hàng nhận tiền]</em><br>
                    📱 SĐT chính chủ: <strong>09xx.xxx.xxx</strong>
                  </div>
                  <div class="chat-shop-reply" id="sim-msg-3">
                    ⚡ <strong>Shop (Zalo 0985.194.873 / FB trnblng):</strong> Đã nhận đủ thông tin chuẩn! Shop chuyển khoản ngay <strong>72.000đ</strong> cho bạn nhé! ✅
                  </div>
                </div>

                <div class="sim-chat-inputbar">
                  <span id="sim-chat-draft">📋 Dán Link UrBox (hoặc mã UB100xxxxx)...</span>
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
              info = moveCursorToTarget("👆 Gửi Link/Mã + QR + SĐT", "");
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

    // 2. GRABMART: 5 BƯỚC TỪ ORDER HISTORY -> BẢNG ORDER DETAIL (URL QUY ĐỔI) -> COPY LINK ACTIVE -> GỬI SHOP
    if (card.id === "grabmart") {
      return [
        {
          shortLabel: "Cuộn xuống Footer",
          duration: 6800,
          caption: "Vào <strong>Microsoft Rewards</strong> → Cuộn lăn chuột xuống dưới <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn đơn GrabMart",
          duration: 5200,
          caption: "Tại <strong>Order history</strong> → Chọn dòng <strong>Grabmart eGift Card</strong> → Ấn nút <strong>View details</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("grabmart", false)}
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "warn", text: "🚫 Không copy link này" },
              bodyHtml,
              startCursorX: "30%",
              startCursorY: "35%"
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
          shortLabel: "Ấn URL quy đổi",
          duration: 5400,
          caption: "Bảng <strong>Order detail</strong> của GrabMart hiện lên → Ấn trực tiếp vào chữ <strong>URL quy đổi ↗</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("grabmart", true)}

              <div class="ms-modal-backdrop">
                <div class="ms-modal-card">
                  <div class="ms-modal-head">
                    <span>Order detail</span>
                    <span style="color:#6b7280; font-weight:400;">✕</span>
                  </div>
                  <div class="ms-order-left" style="margin-bottom:8px;">
                    <img src="assets/grabmart.jpg" alt="GrabMart eGift Card" class="ms-thumb-img-lg" />
                    <div class="ms-order-info">
                      <strong>₫100000 Grabmart eGift Card</strong>
                      <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">5,850</strong> pts</div>
                      <div class="ms-order-no">Order no. 7c8125e9-a436-44f0-9907-294dfa307c5c</div>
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
              startCursorX: "75%",
              startCursorY: "36%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget(
                "👆 Ấn chữ URL quy đổi",
                "https://gift.grab.com/active-voucher/grabmart-100k-xxxxxxxx"
              );
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2500, () => triggerTargetClick(info));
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
                    <img src="assets/grabmart.jpg" alt="GrabMart 100k" class="merit-jb-img" />
                    <div class="merit-card-meta">
                      <strong style="color:#15803d; font-size:13px;">₫100.000 GrabMart — Sẵn sàng kích hoạt</strong>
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

    // 3. OVERWATCH COINS: 4 BƯỚC KHỚP Y HỆT GIAO DIỆN THẬT (9,800 pts -> Order detail -> Ấn nút Copy mã -> Gửi Shop)
    if (card.id === "overwatch") {
      return [
        {
          shortLabel: "Cuộn xuống Footer",
          duration: 6800,
          caption: "Vào <strong>Microsoft Rewards</strong> → Cuộn xuống <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn Overwatch Coins",
          duration: 5300,
          caption: "Tại <strong>Order history</strong> → Ấn <strong>View details</strong> ở dòng <strong>Overwatch Digital Code—1000 Coins (9,800 pts)</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("overwatch", false)}
            `;
            return renderBrowserShell({
              tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              bodyHtml,
              startCursorX: "28%",
              startCursorY: "78%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Ấn View details (Overwatch)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Ấn Copy Mã Code",
          duration: 5600,
          caption: "Bảng <strong>Order detail</strong> hiện ra mã Code → Chỉ cần <strong>ấn biểu tượng Copy</strong> bên cạnh mã rồi gửi cho Shop là xong!",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("overwatch", true)}

              <div class="ms-modal-backdrop">
                <div class="ms-modal-card">
                  <div class="ms-modal-head">
                    <span>Order detail</span>
                    <span style="color:#6b7280; font-weight:400;">✕</span>
                  </div>
                  <div class="ms-order-left" style="margin-bottom:8px;">
                    <img src="assets/overwatch.png" alt="Overwatch 2 Coins" class="ms-thumb-img-lg" />
                    <div class="ms-order-info">
                      <strong>Overwatch Digital Code—1000 Coins</strong>
                      <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">9,800</strong> pts</div>
                      <div class="ms-order-no">Order no. f8a064e2-d305-4762-8ea8-e7b272ead9b3</div>
                    </div>
                  </div>

                  <div class="ms-rewards-box">
                    <div class="ms-rewards-box-head">
                      <span>🎁 Rewards details</span>
                      <span>⌃</span>
                    </div>
                    <div class="ms-detail-kv-row">
                      <span>Code</span>
                      <span class="ms-detail-code-right">
                        <span id="ow-code-val">NDWW-8LLF-P8P9G-L8QW-85XR</span>
                        <span class="ms-copy-icon-btn" id="sim-target-el">${COPY_ICON_SVG}</span>
                      </span>
                    </div>
                    <div class="ms-detail-kv-row">
                      <span>Expiration Date</span>
                      <span style="color:#111827; font-weight:500;">Jan 1, 3000</span>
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
              urlTag: { type: "good", text: "✅ Ấn Copy mã gửi luôn" },
              bodyHtml,
              startCursorX: "35%",
              startCursorY: "42%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("👆 Ấn Copy mã này!", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2350, () => {
              triggerTargetClick(info);
              if (info && info.target) info.target.classList.add("is-copied");
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "✅ ĐÃ COPY MÃ OVERWATCH! Gửi luôn mã này kèm QR Bank + SĐT cho Shop!";
                banner.classList.add("visible");
              }
            });
          }
        },
        {
          shortLabel: "Gửi Mã + QR + SĐT",
          duration: 5800,
          caption: "Dán <strong>Mã Overwatch</strong> vừa copy gửi qua Zalo / Facebook cho Shop + kèm <strong>Ảnh QR Ngân hàng + SĐT</strong> (Thu 140.000đ)",
          render: () => {
            const bodyHtml = `
              <div class="sim-chat-stage">
                <div class="chat-sim-window">
                  <div class="chat-bubble" id="sim-msg-1">
                    1️⃣ <strong>Mình bán Overwatch 1000 Coins (Giá thu 140.000đ):</strong><br>
                    Mã Code: <strong>NDWW-8LLF-P8P9G-L8QW-85XR</strong>
                  </div>
                  <div class="chat-bubble bubble-verify" id="sim-msg-2">
                    2️⃣ 🏦 <em>[Ảnh Mã QR Ngân Hàng]</em> + 📱 SĐT xác minh: <strong>09xx.xxx.xxx</strong>
                  </div>
                  <div class="chat-shop-reply" id="sim-msg-3">
                    ⚡ <strong>Shop:</strong> Đã nhận Mã Code Overwatch + QR & SĐT! Chuyển khoản <strong>140.000đ</strong> ngay nhé! ✅
                  </div>
                </div>
                <div class="sim-chat-inputbar">
                  <span>📋 Dán mã NDWW-8LLF-P8P9G-L8QW-85XR + QR + SĐT</span>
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

    // 4. ROBLOX: 5 BƯỚC KHỚP Y HỆT GIAO DIỆN THẬT (Roblox Digital Card - 13,400 pts -> Copy PIN & Chụp Web -> Chụp Mail -> Gửi Shop)
    return [
      {
        shortLabel: "Cuộn xuống Footer",
        duration: 6800,
        caption: "Vào <strong>Microsoft Rewards</strong> → Cuộn xuống <strong>Footer</strong> → Ấn vào <strong>Order history</strong>",
        render: () => buildMsDashboardScrollStep(),
        play: (runId) => playMsDashboardScrollStep(runId)
      },
      {
        shortLabel: "Chọn thẻ Roblox",
        duration: 5300,
        caption: "Tại <strong>Order history</strong> → Ấn <strong>View details</strong> ở dòng <strong>Roblox Digital Card (13,400 pts)</strong>",
        render: () => {
          const bodyHtml = `
            ${renderMsNavbar("redeem")}
            ${renderOrderHistoryList("roblox", false)}
          `;
          return renderBrowserShell({
            tabs: [{ icon: "🏅", title: "Order history – Microsoft Rewards", active: true }],
            url: "https://rewards.bing.com/redeem/orderhistory",
            bodyHtml,
            startCursorX: "28%",
            startCursorY: "35%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => {
            info = moveCursorToTarget("👆 Ấn View details (Roblox)", "");
          });
          scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
        }
      },
      {
        shortLabel: "Copy PIN & Chụp Web",
        duration: 5800,
        caption: "Bảng <strong>Order detail</strong> hiện ra → Ấn <strong>Copy mã PIN</strong> VÀ <strong>chụp ảnh màn hình bảng Order detail này</strong> (Bằng chứng 1/2)",
        render: () => {
          const bodyHtml = `
            ${renderMsNavbar("redeem")}
            ${renderOrderHistoryList("roblox", true)}

            <div class="ms-modal-backdrop">
              <div class="ms-modal-card">
                <div class="ms-modal-head">
                  <span>Order detail</span>
                  <span style="color:#6b7280; font-weight:400;">✕</span>
                </div>
                <div class="ms-order-left" style="margin-bottom:8px;">
                  <img src="assets/roblox.png" alt="Roblox Digital Card" class="ms-thumb-img-lg" />
                  <div class="ms-order-info">
                    <strong>Roblox Digital Card</strong>
                    <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">13,400</strong> pts</div>
                    <div class="ms-order-no">Order no. e47ad314-5ff2-4476-81c0-7ce9e6c7822f</div>
                  </div>
                </div>

                <div class="ms-rewards-box">
                  <div class="ms-rewards-box-head">
                    <span>🎁 Rewards details</span>
                    <span>⌃</span>
                  </div>
                  <div class="ms-detail-kv-row">
                    <span>PIN</span>
                    <span class="ms-detail-code-right">
                      <span>NKLH2-BPRER-88W8N</span>
                      <span class="ms-copy-icon-btn" id="sim-target-el">${COPY_ICON_SVG}</span>
                    </span>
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
            urlTag: { type: "good", text: "📸 Chụp ảnh màn hình này" },
            bodyHtml,
            startCursorX: "35%",
            startCursorY: "42%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => {
            info = moveCursorToTarget("👆 Copy PIN & Chụp màn hình này", "");
          });
          scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2350, () => {
            triggerTargetClick(info);
            if (info && info.target) info.target.classList.add("is-copied");
            triggerScreenshotSnap("📸 Đã Copy PIN + Chụp màn hình bảng Order detail trên Web!");
          });
        }
      },
      {
        shortLabel: "Chụp Mail Microsoft",
        duration: 6200,
        caption: "Vào <strong>Gmail</strong> mở thư từ <strong>Microsoft Rewards</strong> → <strong>Chụp ảnh màn hình toàn bộ Email chứa Order Confirmation & PIN</strong> (Bằng chứng 2/2)",
        render: () => {
          const bodyHtml = `
            <div class="gmail-page">
              <div class="gmail-topbar">
                <div class="gmail-brand">
                  <span>☰</span>
                  <span class="gmail-m-icon">M</span>
                  <span>Gmail</span>
                </div>
                <div class="gmail-search">
                  <span>🔍 &nbsp;roblox</span>
                  <span>✕ &nbsp;🎛️</span>
                </div>
                <div style="font-size:12px; opacity:0.9;">❔ &nbsp;⚙️ &nbsp;✦</div>
              </div>

              <div class="gmail-layout">
                <div class="gmail-sidebar">
                  <div class="gmail-compose-btn">✏️ &nbsp;Soạn thư</div>
                  <div class="gmail-nav-item active"><span>📥 Hộp thư đến</span><span>5.048</span></div>
                  <div class="gmail-nav-item"><span>☆ Có gắn dấu sao</span></div>
                  <div class="gmail-nav-item"><span>🕒 Đã tạm ẩn</span></div>
                  <div class="gmail-nav-item"><span>➤ Đã gửi</span></div>
                  <div class="gmail-nav-item"><span>📄 Thư nháp</span><span>2</span></div>
                  <div class="gmail-nav-item"><span>🏷️ Giao dịch mua</span><span>307</span></div>
                </div>

                <div class="gmail-pane">
                  <div class="gmail-pane-toolbar">
                    <span>←</span><span>📥</span><span>ⓘ</span><span>🗑️</span><span>✉️</span><span>⋮</span>
                  </div>
                  <div class="gmail-subject-row">
                    <strong>Say hello to your reward: Roblox Digital Card</strong>
                    <span class="gmail-inbox-tag">Hộp thư đến ×</span>
                  </div>
                  <div class="gmail-sender-row">
                    <div class="gmail-sender-left">
                      <span class="gmail-avatar">👤</span>
                      <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <strong style="color:#111827;">Microsoft Rewards</strong>
                        <span style="color:#6b7280;">&lt;MicrosoftRewards@emailnotify.microsoft.com&gt;</span>
                        <div style="font-size:9px; color:#6b7280;">đến tôi ▾</div>
                      </div>
                    </div>
                    <span style="color:#6b7280; font-size:9.5px; white-space:nowrap;">20:24 Thứ 3, 10 thg 2 ☆</span>
                  </div>

                  <div class="gmail-paper-canvas">
                    <div class="gmail-paper" id="sim-target-el">
                      <div style="font-size:8px; text-decoration:underline; color:#6b7280; margin-bottom:5px;">View as webpage</div>
                      <div style="display:flex; align-items:center; gap:5px; font-weight:700; color:#4b5563; font-size:10.5px; margin-bottom:7px;">
                        <span class="ms-squares" style="width:11px; height:11px;"><span></span><span></span><span></span><span></span></span>
                        <span>Microsoft</span>
                      </div>
                      <p style="margin-bottom:8px; font-size:9.3px; color:#374151;">
                        Roblox is the ultimate virtual universe that lets you connect, create, share experiences with friends, and be anything you can imagine. Join millions of people and discover an infinite variety of immersive 3D experiences!*
                      </p>
                      <div style="font-size:10px; line-height:1.42;">
                        <strong style="color:#0067b8;">Reward:</strong><br>
                        <span style="color:#111827;">Roblox Digital Card</span><br>
                        <strong style="color:#0067b8;">Order Confirmation:</strong><br>
                        <span style="color:#111827;">e47ad314-5ff2-4476-81c0-7ce9e6c7822f</span><br>
                        <span style="color:#374151;">PIN:</span><br>
                        <strong style="color:#111827;">NKLH2-BPRER-88W8N</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
          return renderBrowserShell({
            tabs: [
              { icon: "🏅", title: "Order history...", active: false },
              { icon: "📧", title: "Say hello to your reward: Roblox... - Gmail", active: true }
            ],
            url: "https://mail.google.com/mail/u/0/#search/roblox",
            urlTag: { type: "good", text: "📸 Chụp toàn màn hình Mail này" },
            bodyHtml,
            startCursorX: "78%",
            startCursorY: "52%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 600, () => {
            info = moveCursorToTarget("📸 Chụp màn hình Mail Microsoft", "");
          });
          scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2400, () => {
            triggerTargetClick(info);
            triggerScreenshotSnap("📸 ĐÃ CHỤP MÀN HÌNH MAIL MICROSOFT! (Đủ người gửi + Order Confirmation + PIN)");
          });
        }
      },
      {
        shortLabel: "Gửi Đủ Bộ + QR Bank",
        duration: 6200,
        caption: "Gửi 1 lần qua Zalo/FB: <strong>Mã PIN Roblox + Ảnh Web MS + Ảnh Mail MS + Ảnh QR Ngân hàng + SĐT</strong> (840R$=185k • 1050R$=230k)",
        render: () => {
          const bodyHtml = `
            <div class="sim-chat-stage">
              <div class="chat-sim-window">
                <div class="chat-bubble" id="sim-msg-1">
                  1️⃣ <strong>Bán Giftcard Roblox (840R$ = 185k / 1050R$ = 230k):</strong><br>
                  Mã PIN: <strong>NKLH2-BPRER-88W8N</strong><br>
                  📸 <em>[Đính kèm 1: Ảnh Order detail trên Web MS] + [Đính kèm 2: Ảnh Mail từ Microsoft]</em>
                </div>
                <div class="chat-bubble bubble-verify" id="sim-msg-2">
                  2️⃣ 🏦 <em>[Đính kèm 3: Ảnh Mã QR Ngân Hàng]</em> + 📱 SĐT xác minh: <strong>09xx.xxx.xxx</strong>
                </div>
                <div class="chat-shop-reply" id="sim-msg-3">
                  ⚡ <strong>Shop:</strong> Đã nhận đủ Mã PIN + 2 Ảnh bằng chứng MS + QR & SĐT! Chuyển khoản ngay cho bạn nhé! ✅
                </div>
              </div>
              <div class="sim-chat-inputbar">
                <span>📋 Gửi Mã PIN + 2 Ảnh MS + QR Bank + SĐT</span>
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

    playerCurrentCardTitle.textContent = `${card.icon} ${card.name}`;
    stageSceneIndicator.textContent = `Bước ${activeSceneIndex + 1} / ${scenes.length}`;
    stageStepBadge.textContent = `BƯỚC ${activeSceneIndex + 1}/${scenes.length}`;
    stageWindowTitle.innerHTML = scene.caption;

    renderSceneTabs(scenes);

    animatedStageContent.innerHTML = scene.render();
    requestAnimationFrame(() => {
      if (scene.play) scene.play(currentRunId);
    });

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
