(function () {
  function isBlockedDevtoolsShortcut(e) {
    const key = String(e.key || "");
    const code = String(e.code || "");
    if (key === "F12" || code === "F12" || e.keyCode === 123) return true;
    // Windows / Linux: Ctrl+Shift+I/J/C/K
    if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && /^(I|J|C|K)$/i.test(key)) return true;
    // macOS: Cmd+Option+I/J/C/K/U
    if (e.metaKey && e.altKey && /^(I|J|C|K|U)$/i.test(key)) return true;
    // View Source (Ctrl+U) & Save Page (Ctrl+S / Cmd+S)
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^(U|S)$/i.test(key)) return true;
    return false;
  }

  function isEditableField(target) {
    if (!target || typeof target !== "object") return false;
    const tag = String(target.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || Boolean(target.isContentEditable);
  }

  const handleInspectKeydown = (e) => {
    if (isBlockedDevtoolsShortcut(e)) {
      e.preventDefault();
      if (typeof e.stopPropagation === "function") e.stopPropagation();
    }
  };

  const handleInspectContextMenu = (e) => {
    if (!isEditableField(e.target)) {
      e.preventDefault();
    }
  };

  window.addEventListener("keydown", handleInspectKeydown, { capture: true });
  document.addEventListener("keydown", handleInspectKeydown, { capture: true });
  document.addEventListener("contextmenu", handleInspectContextMenu, { capture: true });
  document.addEventListener(
    "dragstart",
    (e) => {
      if (e.target && String(e.target.tagName || "").toUpperCase() === "IMG") {
        e.preventDefault();
      }
    },
    { capture: true }
  );

  window.__devtoolsGuard = { isBlockedDevtoolsShortcut, isEditableField };

  // Trạng thái trình phát mô phỏng & Pop-up bắt buộc đầu trang
  let config = window.SITE_CONFIG;
  if (!config) return;

  let activeCardIndex = 0;
  let activeSceneIndex = 0;
  let isPlaying = true;
  let isModalBlocking = false;
  let progressPercent = 0;
  const TICK_MS = 60;
  let timerId = null;
  let sceneRunId = 0;
  let activeTimeouts = [];

  // ============================================================================
  // BỘ UI SVG ICON COMPONENTS (THAY THẾ EMOJI THÔ TRÊN GIAO DIỆN)
  // ============================================================================
  const UI_ICONS = {
    copy: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
    check: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    ban: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>`,
    pause: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`,
    play: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>`,
    arrowRight: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`,
    lock: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
    globe: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
    gift: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path></svg>`,
    shield: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>`,
    mail: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>`,
    chat: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>`,
    send: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`,
    camera: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>`,
    image: `<svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path></svg>`,
    coinMini: `<svg class="tier-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="3.2"></circle></svg>`,
    trendUpMini: `<svg class="tier-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>`,
    msSquaresMini: `<span class="ms-squares" style="width:11px; height:11px;"><span></span><span></span><span></span><span></span></span>`
  };

  // Component QR Bank Mẫu hiển thị trong khung chat (có dòng chữ "QR BANK CỦA BẠN" trên ảnh)
  function renderSampleQrCard() {
    return `
      <div class="sample-qr-card">
        <div class="sample-qr-top">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0284c7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          <span>VIETQR • NAPAS 247</span>
        </div>
        <div class="sample-qr-svg-wrap">
          <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="4" fill="#ffffff"/>
            <!-- 3 góc định vị QR -->
            <rect x="6" y="6" width="20" height="20" rx="3" stroke="#0f172a" stroke-width="4"/>
            <rect x="12" y="12" width="8" height="8" rx="1" fill="#0f172a"/>
            <rect x="54" y="6" width="20" height="20" rx="3" stroke="#0f172a" stroke-width="4"/>
            <rect x="60" y="12" width="8" height="8" rx="1" fill="#0f172a"/>
            <rect x="6" y="54" width="20" height="20" rx="3" stroke="#0f172a" stroke-width="4"/>
            <rect x="12" y="60" width="8" height="8" rx="1" fill="#0f172a"/>
            <!-- Hạt dữ liệu QR mô phỏng -->
            <rect x="33" y="6" width="5" height="5" fill="#0f172a"/>
            <rect x="42" y="6" width="5" height="9" fill="#0f172a"/>
            <rect x="33" y="16" width="14" height="5" fill="#0f172a"/>
            <rect x="6" y="33" width="9" height="5" fill="#0f172a"/>
            <rect x="20" y="33" width="6" height="12" fill="#0f172a"/>
            <rect x="32" y="32" width="16" height="16" rx="3" fill="#0284c7"/>
            <path d="M37 40h6M40 37v6" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
            <rect x="54" y="33" width="8" height="5" fill="#0f172a"/>
            <rect x="66" y="33" width="8" height="11" fill="#0f172a"/>
            <rect x="54" y="43" width="6" height="6" fill="#0f172a"/>
            <rect x="33" y="54" width="11" height="5" fill="#0f172a"/>
            <rect x="49" y="54" width="9" height="9" fill="#0f172a"/>
            <rect x="63" y="54" width="11" height="6" fill="#0f172a"/>
            <rect x="33" y="64" width="6" height="10" fill="#0f172a"/>
            <rect x="44" y="68" width="14" height="6" fill="#0f172a"/>
            <rect x="64" y="65" width="10" height="9" fill="#0f172a"/>
          </svg>
        </div>
        <div class="sample-qr-overlay-label">QR BANK CỦA BẠN</div>
      </div>
    `;
  }

  // DOM Elements
  const topStatusBar = document.getElementById("top-status-bar");
  const globalStatusText = document.getElementById("global-status-text");
  const heroHeaderEl = document.querySelector(".hero-header");
  const topZaloBtn = document.getElementById("top-zalo-btn");
  const topFbBtn = document.getElementById("top-fb-btn");
  const shopTitleEl = document.getElementById("shop-title");
  const footerShopName = document.getElementById("footer-shop-name");

  const headerZaloBtn = document.getElementById("header-zalo-btn");
  const headerZaloPhone = document.getElementById("header-zalo-phone");
  const headerFbBtn = document.getElementById("header-fb-btn");
  const headerFbName = document.getElementById("header-fb-name");
  const copyPhoneLabel = document.getElementById("copy-phone-label");
  const copyZaloBtn = document.getElementById("copy-zalo-btn");
  const footerZaloBtn = document.getElementById("footer-zalo-btn");
  const footerZaloLabel = document.getElementById("footer-zalo-label");
  const footerFbBtn = document.getElementById("footer-fb-btn");
  const bottomCtaTitle = document.getElementById("bottom-cta-title");
  const shopContactActions = document.querySelectorAll("[data-buying-only]");
  const shopPausedNotes = document.querySelectorAll("[data-shop-paused]");

  const pricingGrid = document.getElementById("pricing-cards-grid");
  const bestRateCalloutEl = document.getElementById("best-rate-callout");
  const priceUpdateNote = document.getElementById("price-update-note");
  const priceUpdateTime = document.getElementById("price-update-time");
  const priceDateFormatter = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hourCycle: "h23"
  });
  const playerQuickTabs = document.getElementById("player-quick-tabs");
  const playerCurrentCardTitle = document.getElementById("player-current-card-title");
  const copyGuideLinkBtn = document.getElementById("copy-guide-link-btn");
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
  const stageGestureHint = document.getElementById("stage-gesture-hint");
  const stageContextualCta = document.getElementById("stage-contextual-cta");
  const stageCtaLabelText = document.getElementById("stage-cta-label-text");
  const stageChecklistJump = document.getElementById("stage-checklist-jump");
  const stageCtaZalo = document.getElementById("stage-cta-zalo");
  const stageCtaFb = document.getElementById("stage-cta-fb");
  const stageFinalZalo = document.getElementById("stage-final-zalo");
  const stageFinalFb = document.getElementById("stage-final-fb");
  const guideModalEl = document.getElementById("guide-modal");
  const guideModalCloseBtn = document.getElementById("guide-modal-close-btn");
  const guideModalScrollEl = document.getElementById("guide-modal-scroll");
  const playerSectionEl = document.getElementById("player-section");
  let isGuideModalOpen = false;
  let wasGuideAutoOpenedByTour = false;
  let lastGuideTriggerEl = null;

  const shopEmptyState = document.getElementById("shop-empty-state");
  const pausedCardBanner = document.getElementById("stage-paused-card-banner");
  const pausedCardBannerTitle = document.getElementById("paused-card-banner-title");
  const jumpBuyingCardBtn = document.getElementById("jump-buying-card-btn");

  const sendChecklistEl = document.getElementById("send-checklist");
  const sendCardName = document.getElementById("send-card-name");
  const sendCustomerMode = document.getElementById("send-customer-mode");
  const sendCustomerOptions = document.getElementById("send-customer-options");
  const customerModePill = document.getElementById("customer-mode-pill");
  const sendCustomerReturning = document.getElementById("send-customer-returning");
  const sendChecklistItems = document.getElementById("send-checklist-items");
  const formatCheckerInput = document.getElementById("format-checker-input");
  const formatCheckerClear = document.getElementById("format-checker-clear");
  const formatCheckerHint = document.getElementById("format-checker-hint");
  const formatCheckerResult = document.getElementById("format-checker-result");

  const payoutCalcToggle = document.getElementById("payout-calc-toggle");
  const payoutCalcBody = document.getElementById("payout-calc-body");
  const payoutCalcRows = document.getElementById("payout-calc-rows");
  const payoutCalcSummaryPill = document.getElementById("payout-calc-summary-pill");
  const payoutCalcToggleLabel = document.getElementById("payout-calc-toggle-label");
  const payoutCalcCountText = document.getElementById("payout-calc-count-text");
  const payoutCalcTotalValue = document.getElementById("payout-calc-total-value");
  const payoutCalcReset = document.getElementById("payout-calc-reset");
  const calcCtaZalo = document.getElementById("calc-cta-zalo");
  const calcCtaFb = document.getElementById("calc-cta-fb");
  const calcQuantities = new Map();
  const vndNumberFormatter = new Intl.NumberFormat("vi-VN");
  const ratePerPointFormatter = new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const startTourBtn = document.getElementById("start-tour-btn");
  const tourRoot = document.getElementById("onboarding-tour");
  const tourBackdrop = document.getElementById("tour-backdrop");
  const tourSpotlight = document.getElementById("tour-spotlight");
  const tourPopover = document.getElementById("tour-popover");
  const tourStepCounter = document.getElementById("tour-step-counter");
  const tourStepTitle = document.getElementById("tour-step-title");
  const tourStepDesc = document.getElementById("tour-step-desc");
  const tourDots = document.getElementById("tour-dots");
  const tourPrevBtn = document.getElementById("tour-prev-btn");
  const tourNextBtn = document.getElementById("tour-next-btn");
  const tourSkipBtn = document.getElementById("tour-skip-btn");
  const TOUR_STORAGE_KEY = "giftcard_ui_tour_seen_v2";
  let isTourActive = false;
  let activeTourStepIndex = 0;
  let wasCalcAutoOpenedByTour = false;
  let tourCalcExpandTimer = null;
  const sendContactLinks = document.getElementById("send-contact-links");
  const sendUnavailable = document.getElementById("send-unavailable");
  const dontSendList = document.getElementById("dont-send-list");
  const toastEl = document.getElementById("toast-notification");
  let toastTimerId = null;
  let isConfigSyncing = false;
  let priceCardEls = [];
  let quickTabEls = [];
  let sceneTabEls = [];
  let renderedSceneCardKey = "";
  const defaultDocumentTitle = document.title;
  let isGuideRouteActive = false;
  let shouldAutoScrollToGuide = false;
  let hasUserManuallySwitchedCard = false;
  let initialRequestedCardId = "";
  const activeEnterAnimations = typeof WeakMap === "function" ? new WeakMap() : null;
  const prefersReducedMotionQuery =
    typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  const TOOL_GITHUB_URL = "https://github.com/longbtran-dev/bing-auto-search";
  const TOOL_RELEASES_URL = "https://github.com/longbtran-dev/bing-auto-search/releases/latest";
  const rewardToolSectionEl = document.getElementById("reward-tool-section");
  const toolOssBadge = document.getElementById("tool-oss-badge");
  const toolOssDot = document.getElementById("tool-oss-dot");
  const toolOssBadgeText = document.getElementById("tool-oss-badge-text");
  const toolRepoChip = document.getElementById("tool-repo-chip");
  const toolRepoChipText = document.getElementById("tool-repo-chip-text");
  const toolLockedBanner = document.getElementById("tool-locked-banner");
  const toolLockedBannerText = document.getElementById("tool-locked-banner-text");
  const toolGithubRepoBtn = document.getElementById("tool-github-repo-btn");
  const toolGithubRepoLabel = document.getElementById("tool-github-repo-label");
  const toolDownloadZipBtn = document.getElementById("tool-download-zip-btn");
  const toolDownloadZipLabel = document.getElementById("tool-download-zip-label");
  const copyToolGithubBtn = document.getElementById("copy-tool-github-btn");
  const copyToolGithubLabel = document.getElementById("copy-tool-github-label");
  let shouldAutoScrollToTool = false;

  function isRewardToolLocked() {
    return Boolean(config && config.rewardTool && config.rewardTool.isLocked);
  }

  function getRewardToolLockedMessage() {
    return (
      (config && config.rewardTool && String(config.rewardTool.lockedMessage || "").trim()) ||
      "Mã nguồn & liên kết tải tiện ích hiện đang tạm khóa. Vui lòng quay lại sau khi shop mở lại."
    );
  }

  function syncRewardToolLockUI() {
    const locked = isRewardToolLocked();
    const msg = getRewardToolLockedMessage();

    if (rewardToolSectionEl && rewardToolSectionEl.classList) {
      rewardToolSectionEl.classList.toggle("is-compact-locked", locked);
    }
    if (toolOssBadge && toolOssBadge.classList) {
      toolOssBadge.classList.toggle("is-locked", locked);
    }
    if (toolOssDot && toolOssDot.classList) {
      toolOssDot.classList.toggle("eyebrow-dot-amber", locked);
    }
    if (toolOssBadgeText) {
      toolOssBadgeText.textContent = locked
        ? "Đang tạm khóa mã nguồn"
        : "Mã nguồn mở miễn phí (Open Source)";
    }

    if (toolLockedBanner) {
      toolLockedBanner.hidden = !locked;
    }
    if (toolLockedBannerText) {
      toolLockedBannerText.textContent = msg;
    }

    const syncAnchorLock = (anchorEl, unlockedHref) => {
      if (!anchorEl) return;
      if (anchorEl.classList) anchorEl.classList.toggle("is-tool-locked", locked);
      if (locked) {
        if (typeof anchorEl.removeAttribute === "function") {
          anchorEl.removeAttribute("href");
          anchorEl.removeAttribute("target");
        }
        if (typeof anchorEl.setAttribute === "function") {
          anchorEl.setAttribute("aria-disabled", "true");
          anchorEl.setAttribute("tabindex", "-1");
        }
      } else {
        if (typeof anchorEl.setAttribute === "function") {
          anchorEl.setAttribute("href", unlockedHref);
          anchorEl.setAttribute("target", "_blank");
        }
        if (typeof anchorEl.removeAttribute === "function") {
          anchorEl.removeAttribute("aria-disabled");
          anchorEl.removeAttribute("tabindex");
        }
      }
    };

    syncAnchorLock(toolRepoChip, TOOL_GITHUB_URL);
    syncAnchorLock(toolGithubRepoBtn, TOOL_GITHUB_URL);
    syncAnchorLock(toolDownloadZipBtn, TOOL_RELEASES_URL);

    if (toolRepoChipText) {
      toolRepoChipText.textContent = locked
        ? "Mã nguồn đang tạm khóa"
        : "longbtran-dev/bing-auto-search";
    }
    if (toolGithubRepoLabel) {
      toolGithubRepoLabel.textContent = locked
        ? "Xem Mã Nguồn (Đang khóa)"
        : "Xem Mã Nguồn & Hướng Dẫn";
    }
    if (toolDownloadZipLabel) {
      toolDownloadZipLabel.textContent = locked
        ? "Tải Bản Mới Nhất .zip (Đang khóa)"
        : "Tải Bản Mới Nhất (.zip)";
    }

    if (copyToolGithubBtn) {
      copyToolGithubBtn.disabled = locked;
      if (copyToolGithubBtn.classList) copyToolGithubBtn.classList.toggle("is-tool-locked", locked);
      if (typeof copyToolGithubBtn.setAttribute === "function") {
        if (locked) copyToolGithubBtn.setAttribute("aria-disabled", "true");
        else if (typeof copyToolGithubBtn.removeAttribute === "function") {
          copyToolGithubBtn.removeAttribute("aria-disabled");
        }
      }
    }
    if (copyToolGithubLabel) {
      copyToolGithubLabel.textContent = locked
        ? "Sao chép link (Đang khóa)"
        : "Sao chép link GitHub";
    }
  }

  const proofsSectionEl = document.getElementById("proofs-section");
  const heroProofsPill = document.getElementById("hero-proofs-pill");
  const heroProofsCount = document.getElementById("hero-proofs-count");
  const proofsTotalCountEl = document.getElementById("proofs-total-count");
  const proofsCategoryTabsEl = document.getElementById("proofs-category-tabs");
  const proofsZoneEmptyEl = document.getElementById("proofs-zone-empty");
  const proofsZoneEmptyText = document.getElementById("proofs-zone-empty-text");
  const proofsZoneBackAllBtn = document.getElementById("proofs-zone-back-all-btn");
  const proofsTrackEl = document.getElementById("proofs-track");
  const proofsFooterBar = document.getElementById("proofs-footer-bar");
  const proofsLoadedStatus = document.getElementById("proofs-loaded-status");
  const proofsLoadMoreBtn = document.getElementById("proofs-load-more-btn");
  const proofsToggleGridBtn = document.getElementById("proofs-toggle-grid-btn");
  const proofsToggleGridLabel = document.getElementById("proofs-toggle-grid-label");
  const proofsPrevBtn = document.getElementById("proofs-prev-btn");
  const proofsNextBtn = document.getElementById("proofs-next-btn");

  const proofLightboxModal = document.getElementById("proof-lightbox-modal");
  const proofLightboxCounter = document.getElementById("proof-lightbox-counter");
  const proofLightboxImg = document.getElementById("proof-lightbox-img");
  const proofLightboxClose = document.getElementById("proof-lightbox-close");
  const proofLightboxPrev = document.getElementById("proof-lightbox-prev");
  const proofLightboxNext = document.getElementById("proof-lightbox-next");
  const proofLightboxStage = document.getElementById("proof-lightbox-stage");

  const PROOF_BRAND_META = {
    jollibee: { short: "Jollibee", full: "Voucher Jollibee", logo: "assets/logo-jollibee.png" },
    grabmart: { short: "GrabMart", full: "Voucher GrabMart", logo: "assets/logo-grabmart.png" },
    overwatch: { short: "Overwatch", full: "Overwatch Coins", logo: "assets/logo-overwatch.png" },
    roblox: { short: "Roblox", full: "Giftcard Roblox", logo: "assets/logo-roblox.png" }
  };

  let shouldAutoScrollToProofs = false;
  let isProofLightboxOpen = false;
  let activeProofLightboxIndex = 0;
  let activeProofCategory = "all";
  let proofFetchRequestId = 0;
  let publicProofItems = [];
  let publicProofsPage = 0;
  let publicProofsHasMore = false;
  let publicProofsFilteredTotal = 0;
  let publicProofsTotalItems = 0;
  let publicProofsDisplayTotal = 0;
  let publicProofCategoryCounts = { all: 0, jollibee: 0, grabmart: 0, overwatch: 0, roblox: 0 };
  let isPublicProofsLoading = false;
  let isProofsGridMode = false;

  function normalizeCardSlug(raw) {
    return String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, "");
  }

  function isToolRouteSlug(slug) {
    return slug === "tool" || slug === "bing-auto-search" || slug === "reward-tool-section";
  }

  function isProofsRouteSlug(slug) {
    return slug === "proofs" || slug === "bill" || slug === "bills" || slug === "proofs-section";
  }

  function checkInitialProofsRoute() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      if (params.get("proofs") === "1" || isProofsRouteSlug(normalizeCardSlug(params.get("section")))) {
        return true;
      }
    } catch (_) {}
    const pathSlug = normalizeCardSlug(decodeURIComponent(window.location.pathname || ""));
    if (isProofsRouteSlug(pathSlug)) return true;
    const hashSlug = normalizeCardSlug(String(window.location.hash || "").replace(/^#+/, ""));
    return isProofsRouteSlug(hashSlug);
  }

  function checkInitialToolRoute() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      if (params.get("tool") === "1" || isToolRouteSlug(normalizeCardSlug(params.get("section")))) {
        return true;
      }
    } catch (_) {}
    const pathSlug = normalizeCardSlug(decodeURIComponent(window.location.pathname || ""));
    if (isToolRouteSlug(pathSlug)) return true;
    const hashSlug = normalizeCardSlug(String(window.location.hash || "").replace(/^#+/, ""));
    return isToolRouteSlug(hashSlug);
  }

  function extractRequestedCardSlug() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const querySlug = normalizeCardSlug(params.get("card") || params.get("guide"));
      if (querySlug) return querySlug;
    } catch (_) {}

    const pathSlug = normalizeCardSlug(decodeURIComponent(window.location.pathname || ""));
    if (
      pathSlug &&
      pathSlug !== "index.html" &&
      pathSlug !== "admin" &&
      pathSlug !== "admin.html" &&
      !isToolRouteSlug(pathSlug) &&
      !isProofsRouteSlug(pathSlug) &&
      !pathSlug.includes("/")
    ) {
      return pathSlug;
    }

    const rawHash = String(window.location.hash || "").replace(/^#+/, "");
    if (/^(card|guide)=/i.test(rawHash)) {
      return normalizeCardSlug(rawHash.split("=").slice(1).join("="));
    }
    const hashSlug = normalizeCardSlug(rawHash);
    if (
      hashSlug &&
      hashSlug !== "send-checklist" &&
      hashSlug !== "player-section" &&
      hashSlug !== "faq-section" &&
      !isToolRouteSlug(hashSlug) &&
      !isProofsRouteSlug(hashSlug)
    ) {
      return hashSlug;
    }
    return "";
  }

  function resolveRequestedCard(cards) {
    const safeCards = Array.isArray(cards) ? cards : [];
    const slug = extractRequestedCardSlug();
    if (!slug || !safeCards.length) {
      return { index: 0, matched: false, hadUnknownSlug: Boolean(slug), cardId: safeCards[0]?.id || "" };
    }
    const idx = safeCards.findIndex((c) => normalizeCardSlug(c && c.id) === slug);
    if (idx >= 0) {
      return { index: idx, matched: true, hadUnknownSlug: false, cardId: safeCards[idx].id || "" };
    }
    return { index: 0, matched: false, hadUnknownSlug: true, cardId: safeCards[0]?.id || "" };
  }

  function buildShareGuideUrl(cardId) {
    const safeId = encodeURIComponent(String(cardId || "").trim());
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return `${window.location.origin}/${safeId}`;
    }
    const cleanBase = window.location.href.split("?")[0].split("#")[0];
    return `${cleanBase}?card=${safeId}`;
  }

  function syncActiveGuideShareMeta(updateHistoryPath) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    const card = cards[activeCardIndex] || cards[0];
    if (!card || !card.id) return;
    const shareUrl = buildShareGuideUrl(card.id);
    if (copyGuideLinkBtn) {
      copyGuideLinkBtn.title = `Sao chép link hướng dẫn ${card.name} (${shareUrl})`;
      copyGuideLinkBtn.setAttribute("aria-label", `Sao chép link hướng dẫn ${card.name}`);
    }
    if (isGuideRouteActive) {
      document.title = `Hướng dẫn ${card.name} — ${defaultDocumentTitle}`;
      if (
        updateHistoryPath &&
        typeof window.history?.replaceState === "function" &&
        (window.location.protocol === "http:" || window.location.protocol === "https:")
      ) {
        const nextPath = `/${encodeURIComponent(card.id)}`;
        if (window.location.pathname !== nextPath || window.location.search) {
          window.history.replaceState(null, "", nextPath);
        }
      }
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "").replace("#", "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
      return `rgba(255, 255, 255, ${alpha})`;
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function bindSpotlight(el) {
    if (!el || el.dataset.spotlightBound === "1") return;
    el.dataset.spotlightBound = "1";
    let rafId = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let cachedRect = null;

    el.addEventListener(
      "pointerenter",
      () => {
        cachedRect = el.getBoundingClientRect();
      },
      { passive: true }
    );

    el.addEventListener(
      "pointerleave",
      () => {
        cachedRect = null;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { passive: true }
    );

    el.addEventListener(
      "pointermove",
      (e) => {
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const rect = cachedRect || el.getBoundingClientRect();
          cachedRect = rect;
          el.style.setProperty("--mx", `${lastClientX - rect.left}px`);
          el.style.setProperty("--my", `${lastClientY - rect.top}px`);
        });
      },
      { passive: true }
    );
  }

  function syncQuickTabPill(preReadMetrics, immediate) {
    if (!playerQuickTabs) return;
    const pill = document.getElementById("quick-tab-pill");
    if (!pill) return;
    let metrics = preReadMetrics;
    if (!metrics) {
      const activeBtn = quickTabEls[activeCardIndex] || playerQuickTabs.querySelector(".quick-tab-btn.active");
      if (!activeBtn || activeBtn.offsetWidth === 0) return;
      metrics = { w: activeBtn.offsetWidth, x: activeBtn.offsetLeft };
    }
    if (immediate) {
      pill.style.transition = "none";
    }
    pill.style.setProperty("--pill-w", `${metrics.w}px`);
    pill.style.setProperty("--pill-x", `${metrics.x}px`);
    if (immediate) {
      requestAnimationFrame(() => {
        pill.style.transition = "";
      });
    }
  }

  function syncSceneTabPill(immediate, preReadMetrics) {
    if (!sceneTabsContainer) return;
    const pill = document.getElementById("scene-tab-pill");
    if (!pill) return;
    let metrics = preReadMetrics;
    if (!metrics) {
      const activeTab = sceneTabEls[activeSceneIndex] || sceneTabsContainer.querySelector(".scene-tab.active");
      if (!activeTab || activeTab.offsetWidth === 0) return;
      metrics = {
        w: activeTab.offsetWidth,
        h: activeTab.offsetHeight,
        x: activeTab.offsetLeft,
        y: activeTab.offsetTop
      };
    }
    if (immediate) {
      pill.classList.add("no-transition");
    }
    pill.style.setProperty("--pill-w", `${metrics.w}px`);
    pill.style.setProperty("--pill-h", `${metrics.h}px`);
    pill.style.setProperty("--pill-x", `${metrics.x}px`);
    pill.style.setProperty("--pill-y", `${metrics.y}px`);
    sceneTabsContainer.classList.add("has-pill");
    const timelineBar = sceneTabsContainer.parentElement;
    if (
      timelineBar &&
      timelineBar.scrollWidth > timelineBar.clientWidth + 4 &&
      typeof timelineBar.scrollTo === "function"
    ) {
      const targetLeft = Math.max(0, metrics.x - (timelineBar.clientWidth - metrics.w) / 2);
      timelineBar.scrollTo({ left: targetLeft, behavior: immediate ? "auto" : "smooth" });
    }
    if (immediate) {
      requestAnimationFrame(() => {
        pill.classList.remove("no-transition");
      });
    }
  }

  function syncCustomerModePill() {
    if (!sendCustomerOptions || !customerModePill) return;
    const checkedInput = sendCustomerOptions.querySelector("input:checked");
    const activeLabel = checkedInput && checkedInput.closest("label");
    if (!activeLabel || activeLabel.offsetWidth === 0) return;
    sendCustomerOptions.classList.add("has-pill");
    customerModePill.style.setProperty("--pill-w", `${activeLabel.offsetWidth}px`);
    customerModePill.style.setProperty("--pill-x", `${activeLabel.offsetLeft}px`);
  }

  function triggerSmoothEnter(el, distancePx = 4) {
    if (!el || isModalBlocking) return;
    if (prefersReducedMotionQuery && prefersReducedMotionQuery.matches) return;
    if (typeof el.animate !== "function") return;
    if (activeEnterAnimations) {
      const prev = activeEnterAnimations.get(el);
      if (prev) prev.cancel();
    }
    const anim = el.animate(
      [
        { opacity: 0.6, transform: `translate3d(0, ${distancePx}px, 0)` },
        { opacity: 1, transform: "translate3d(0, 0, 0)" }
      ],
      {
        duration: 145,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "none"
      }
    );
    if (activeEnterAnimations) {
      activeEnterAnimations.set(el, anim);
    }
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    if (!toastEl) return;
    if (toastTimerId) clearTimeout(toastTimerId);
    toastEl.textContent = message;
    toastEl.classList.add("show");
    toastTimerId = setTimeout(() => {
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

  function syncPlayButtonUI() {
    if (!togglePlayBtn) return;
    togglePlayBtn.innerHTML = isPlaying
      ? `${UI_ICONS.pause}<span>Tạm dừng</span>`
      : `${UI_ICONS.play}<span>Chạy tự động</span>`;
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

  // Danh sách Order History chuẩn: 1. Jollibee -> 2. Overwatch -> 3. Roblox -> 4. GrabMart
  function renderOrderHistoryList(featuredId, blurred) {
    const styleAttr = blurred
      ? 'style="filter: blur(1px); opacity: 0.5; padding: 8px 20px; gap: 6px;"'
      : 'style="padding: 8px 20px; gap: 6px;"';

    return `
      <div class="ms-orders-list" ${styleAttr}>
        <div class="ms-order-row ${featuredId === "jollibee" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/jollibee.png" alt="Jollibee eGIFT" width="78" height="46" decoding="async" class="ms-thumb-img" />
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
            <img src="assets/overwatch.png" alt="Overwatch 2 Coins" width="78" height="46" decoding="async" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>Overwatch Digital Code—1000 Coins</strong>
              <div class="ms-order-meta"><strong>10,000</strong> pts &nbsp;|&nbsp; 11/14/2026</div>
              <div class="ms-order-no">Order no. f8a064e2-d305-4762-8ea8-e7b272ead9b3</div>
            </div>
          </div>
          <div class="ms-order-right">
            <span class="ms-view-btn" ${featuredId === "overwatch" && !blurred ? 'id="sim-target-el"' : ""}>View details</span>
          </div>
        </div>

        <div class="ms-order-row ${featuredId === "roblox" ? "is-featured" : ""}" style="padding: 7px 11px;">
          <div class="ms-order-left">
            <img src="assets/roblox.png" alt="Roblox Digital Card" width="78" height="46" decoding="async" class="ms-thumb-img" />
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
            <img src="assets/grabmart.jpg" alt="GrabMart eGift Card" width="78" height="46" decoding="async" class="ms-thumb-img" />
            <div class="ms-order-info">
              <strong>₫100000 Grabmart eGift Card</strong>
              <div class="ms-order-meta"><strong>5,460</strong> pts &nbsp;|&nbsp; 7/18/2026</div>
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
          ${t.svgIcon || UI_ICONS.globe}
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
              <span class="sim-lock">${UI_ICONS.lock}</span>
              <span class="sim-url-text" id="sim-url-text">${url}</span>
            </div>
            ${tagHtml}
          </div>
        </div>

        <div class="sim-copy-banner" id="sim-copy-banner">
          Đã sao chép thành công — Vui lòng gửi kèm SĐT và ảnh QR ngân hàng
        </div>

        <div class="sim-viewport" id="sim-viewport">
          ${bodyHtml}
          <div class="sim-screenshot-frame" id="sim-screenshot-frame"></div>
          <div class="sim-shutter-flash" id="sim-shutter-flash"></div>
          <div class="sim-scroll-indicator" id="sim-scroll-indicator">
            <span class="mouse-wheel-icon"></span>
            <span>Cuộn trang xuống phần Footer...</span>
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

  // Bước 1 dùng chung: Trang chủ Microsoft Rewards -> Cuộn xuống Footer -> Ấn Order history
  function buildMsDashboardScrollStep() {
    const bodyHtml = `
      <div class="ms-page-scroll" id="ms-page-scroll">
        ${renderMsNavbar("dashboard")}
        <div class="ms-dashboard-body">
          <div class="ms-hero-row">
            <div class="ms-user-block">
              <div class="ms-medal-ring">🏅</div>
              <div>
                <div style="font-weight:700; font-size:15px; color:#111827;">Microsoft Rewards Member</div>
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
            <div class="ms-heart-card"><div class="ms-heart-box">♥</div><strong>Heart of hearts</strong></div>
            <div class="ms-heart-card"><div class="ms-heart-box">♥</div><strong>Heart of gold</strong></div>
            <div class="ms-heart-card"><div class="ms-heart-box">⊕</div><strong>World of thanks</strong></div>
          </div>

          <div class="ms-mid-pills">
            <div class="ms-mid-pill">Level benefits</div>
            <div class="ms-mid-pill">Order history</div>
            <div class="ms-mid-pill">Coupon (1)</div>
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
      tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Dashboard – Microsoft Rewards", active: true }],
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
        "Chọn Order history",
        "https://rewards.bing.com/redeem/orderhistory"
      );
    });

    scheduleStepAction(runId, 3750, () => triggerTargetHover(targetInfo));
    scheduleStepAction(runId, 4650, () => triggerTargetClick(targetInfo));
  }

  // Component 2 ảnh chụp màn hình Demo gửi trực tiếp trong khung chat Roblox
  function renderRobloxDemoProofImages() {
    return `
      <div class="chat-demo-shot-card">
        <div class="demo-shot-body">
          <div class="demo-shot-ms-head">
            <span>Order detail</span>
            <span style="color:#64748b;">✕</span>
          </div>
          <div class="demo-shot-ms-row">
            <img src="assets/roblox.png" alt="Roblox" class="demo-shot-ms-thumb" />
            <div>
              <strong style="display:block; font-size:7.8px; color:#0f172a;">Roblox Digital Card</strong>
              <span style="color:#334155; font-weight:700;">13,400 pts</span>
            </div>
          </div>
          <div class="demo-shot-pin-box">
            <span style="color:#64748b;">PIN</span>
            <span style="color:#0f172a;">NKLH2-BPRER-88W8N</span>
          </div>
          <div class="demo-shot-ok">✔ Your order has been completed.</div>
        </div>
        <div class="demo-shot-label">
          ${UI_ICONS.image}
          <span>Ảnh 1: Order detail (Web MS)</span>
        </div>
      </div>

      <div class="chat-demo-shot-card">
        <div class="demo-shot-gmail-bar">
          <span>M Gmail</span>
          <span style="opacity:0.85;">Microsoft Rewards</span>
        </div>
        <div class="demo-shot-body" style="padding:5px 7px;">
          <div style="display:flex; align-items:center; gap:4px; font-weight:700; margin-bottom:2px;">
            <span class="ms-squares" style="width:8px; height:8px;"><span></span><span></span><span></span><span></span></span>
            <span style="font-size:7.5px;">Microsoft</span>
          </div>
          <div style="font-size:7.2px; line-height:1.28;">
            <strong style="color:#0067b8;">Reward:</strong> Roblox Digital Card<br>
            <strong style="color:#0067b8;">Order Confirmation:</strong> e47ad314...<br>
            <strong>PIN: NKLH2-BPRER-88W8N</strong>
          </div>
        </div>
        <div class="demo-shot-label">
          ${UI_ICONS.image}
          <span>Ảnh 2: Email Microsoft</span>
        </div>
      </div>
    `;
  }

  // Bước cuối dùng chung cho cả 4 thẻ:
  // Tin 1: Gửi thẳng Link/Mã (+ 2 ảnh demo thực tế nếu là Roblox) -> Tin 2: 09xxxxxxxx -> Tin 3: Ảnh QR BANK CỦA BẠN
  function buildDirectChatSendScene({ shortLabel, caption, firstBubbleHtml, extraDemoPhotosHtml, firstDraftText }) {
    return {
      shortLabel: shortLabel || "Gửi Link + SĐT + QR",
      duration: extraDemoPhotosHtml ? 6800 : 6200,
      caption:
        caption ||
        "Gửi thẳng qua Zalo / Facebook (không cần nhắn hỏi trước): <strong>Link / Mã thẻ</strong> → <strong>09xxxxxxxx</strong> → <strong>Ảnh QR ngân hàng</strong>",
      render: () => {
        const photosBlock = extraDemoPhotosHtml
          ? `<div class="chat-demo-photos-bubble" id="sim-msg-photos">${extraDemoPhotosHtml}</div>`
          : "";

        const bodyHtml = `
          <div class="sim-chat-stage">
            <div class="chat-repeat-banner">
              ${UI_ICONS.check}
              <span><strong>Giao dịch từ lần 2:</strong> Không cần gửi lại SĐT • Chỉ gửi mã QR mới khi thay đổi tài khoản nhận tiền</span>
            </div>

            <div class="chat-sim-window">
              <div class="chat-bubble" id="sim-msg-1">
                ${firstBubbleHtml}
              </div>
              ${photosBlock}
              <div class="chat-bubble chat-bubble-phone" id="sim-msg-2">
                09xxxxxxxx <span class="chat-nowrap" style="font-size:10px; font-weight:500; opacity:0.85;">(Chỉ cung cấp ở lần đầu)</span>
              </div>
              <div class="chat-qr-bubble" id="sim-msg-3">
                ${renderSampleQrCard()}
              </div>
            </div>

            <div class="sim-chat-inputbar">
              <span id="sim-chat-draft">${firstDraftText}</span>
              <span class="sim-send-btn" id="sim-target-el">
                ${UI_ICONS.send}
                <span>Gửi</span>
              </span>
            </div>
          </div>
        `;
        return renderBrowserShell({
          tabs: [{ svgIcon: UI_ICONS.chat, title: "Zalo 0985.194.873 / Facebook trnblng", active: true }],
          url: "https://zalo.me/0985194873",
          urlTag: { type: "good", text: "Gửi thẳng không cần hỏi trước" },
          bodyHtml,
          startCursorX: "46%",
          startCursorY: "48%"
        });
      },
      play: (runId) => {
        let info = null;
        if (extraDemoPhotosHtml) {
          scheduleStepAction(runId, 350, () => {
            info = moveCursorToTarget("1. Gửi thẳng mã PIN", "");
          });
          scheduleStepAction(runId, 1000, () => {
            triggerTargetClick(info);
            const m1 = document.getElementById("sim-msg-1");
            const draft = document.getElementById("sim-chat-draft");
            const tag = document.getElementById("sim-cursor-tag");
            if (m1) m1.classList.add("visible");
            if (draft) draft.textContent = "[Đính kèm 2 ảnh: Order detail Web MS + Email Microsoft]";
            if (tag) tag.textContent = "2. Gửi 2 ảnh xác thực";
          });
          scheduleStepAction(runId, 1950, () => {
            triggerTargetClick(info);
            const mp = document.getElementById("sim-msg-photos");
            const draft = document.getElementById("sim-chat-draft");
            const tag = document.getElementById("sim-cursor-tag");
            if (mp) mp.classList.add("visible");
            if (draft) draft.textContent = "09xxxxxxxx";
            if (tag) tag.textContent = "3. Nhập SĐT 09xxxxxxxx";
          });
          scheduleStepAction(runId, 2900, () => {
            triggerTargetClick(info);
            const m2 = document.getElementById("sim-msg-2");
            const draft = document.getElementById("sim-chat-draft");
            const tag = document.getElementById("sim-cursor-tag");
            if (m2) m2.classList.add("visible");
            if (draft) draft.textContent = "[Đính kèm ảnh QR ngân hàng nhận tiền]";
            if (tag) tag.textContent = "4. Gửi ảnh QR ngân hàng";
          });
          scheduleStepAction(runId, 3850, () => {
            triggerTargetClick(info);
            const m3 = document.getElementById("sim-msg-3");
            const draft = document.getElementById("sim-chat-draft");
            if (m3) m3.classList.add("visible");
            if (draft) draft.textContent = "Hoàn tất gửi mã PIN, 2 ảnh xác thực, SĐT và QR ngân hàng";
          });
          return;
        }

        scheduleStepAction(runId, 380, () => {
          info = moveCursorToTarget("1. Gửi thẳng Link / Mã thẻ", "");
        });
        scheduleStepAction(runId, 1100, () => {
          triggerTargetClick(info);
          const m1 = document.getElementById("sim-msg-1");
          const draft = document.getElementById("sim-chat-draft");
          const tag = document.getElementById("sim-cursor-tag");
          if (m1) m1.classList.add("visible");
          if (draft) draft.textContent = "09xxxxxxxx";
          if (tag) tag.textContent = "2. Nhập SĐT 09xxxxxxxx";
        });
        scheduleStepAction(runId, 2200, () => {
          triggerTargetClick(info);
          const m2 = document.getElementById("sim-msg-2");
          const draft = document.getElementById("sim-chat-draft");
          const tag = document.getElementById("sim-cursor-tag");
          if (m2) m2.classList.add("visible");
          if (draft) draft.textContent = "[Đính kèm ảnh QR ngân hàng nhận tiền]";
          if (tag) tag.textContent = "3. Gửi ảnh QR ngân hàng";
        });
        scheduleStepAction(runId, 3300, () => {
          triggerTargetClick(info);
          const m3 = document.getElementById("sim-msg-3");
          const draft = document.getElementById("sim-chat-draft");
          if (m3) m3.classList.add("visible");
          if (draft) draft.textContent = "Hoàn tất gửi Link/Mã thẻ, SĐT và QR ngân hàng";
        });
      }
    };
  }

  function moveCursorToTarget(tagText, previewUrl, customTargetId) {
    const shell = document.getElementById("sim-browser-shell");
    const target = document.getElementById(customTargetId || "sim-target-el");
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
    cursor.classList.toggle("tag-up", y > shellRect.height * 0.78);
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
    const isMailPaper = info.target.classList.contains("gmail-paper");
    const x = targetRect.left - shellRect.left + targetRect.width * (isUrlBar ? 0.42 : isMailPaper ? 0.88 : 0.52);
    const y = targetRect.top - shellRect.top + targetRect.height * (isMailPaper ? 0.22 : 0.55);

    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.classList.remove("boom");
    void ripple.offsetWidth;
    ripple.classList.add("boom");

    cursor.classList.add("is-clicking");
    const clickTimerId = setTimeout(() => {
      cursor.classList.remove("is-clicking");
    }, 220);
    activeTimeouts.push(clickTimerId);
  }

  // ============================================================================
  // DANH SÁCH BƯỚC MÔ PHỎNG CHI TIẾT CHO TỪNG LOẠI THẺ
  // ============================================================================
  function getScenesForCard(card) {
    if (!card) return [];
    // 1. JOLLIBEE: 8 BƯỚC
    if (card.id === "jollibee") {
      return [
        {
          shortLabel: "Mở Order history",
          duration: 7000,
          caption: "Truy cập <strong>Microsoft Rewards</strong> → Cuộn xuống cuối trang (<strong>Footer</strong>) → Chọn <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn Jollibee",
          duration: 5300,
          caption: "Tại trang <strong>Order history</strong> → Nhấn <strong>View details</strong> ở dòng <strong>Jollibee Vietnam 100,000₫ eGift (5,460 pts)</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("jollibee", false)}
            `;
            return renderBrowserShell({
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "warn", text: "Không gửi đường dẫn này" },
              bodyHtml,
              startCursorX: "22%",
              startCursorY: "78%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Nhấn View details (Jollibee)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Nhấn URL quy đổi",
          duration: 5400,
          caption: "Cửa sổ <strong>Order detail</strong> hiện ra → Nhấn trực tiếp vào liên kết <strong>URL quy đổi ↗</strong>",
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
                      <span>Rewards details</span>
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
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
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
                "Nhấn URL quy đổi",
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
          caption: "Tại trang bảo mật <strong>MERIT</strong> → Tích vào ô xác minh để mở khóa thẻ quà tặng",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-header">M E R I T</div>
                <div class="merit-center">
                  <div class="merit-shield-icon">${UI_ICONS.shield}</div>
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
                      Security
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "warn", text: "Link trung gian — Không sao chép" },
              bodyHtml,
              startCursorX: "30%",
              startCursorY: "42%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Tích xác minh bảo mật", "");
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
              if (tag) tag.textContent = "Đã xác minh thành công";
            });
          }
        },
        {
          shortLabel: "Mở khóa thẻ",
          duration: 5200,
          caption: "Khi thẻ <strong>₫100000 Jollibee Gift Card</strong> hiển thị → Nhấn nút <strong>Reveal Gift Card Code →</strong>",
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
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "warn", text: "Chưa phải link gửi giao dịch" },
              bodyHtml,
              startCursorX: "72%",
              startCursorY: "48%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Nhấn Reveal Gift Card Code →", "");
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2450, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Copy mã UB",
          duration: 7200,
          caption: "Mã thẻ <strong>UB100xxxxx</strong> xuất hiện → Nhấn <strong>Sao chép mã UB...</strong> để gửi thẳng qua chat (nhanh nhất), hoặc nhấn <strong>Reveal Gift Card Code ›</strong> nếu muốn lấy Link UrBox",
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

                    <div class="merit-cardnum-box" id="sim-target-el" style="border-color:#86efac; background:#f0fdf4;">
                      <div>
                        <small style="color:#15803d; font-weight:700;">CARD NUMBER (Sao chép mã này gửi thẳng luôn ✓)</small>
                        <strong>UB100K6B213CE</strong>
                      </div>
                      <span class="ms-copy-icon-btn" id="sim-ub-copy-status" style="color:#15803d; display:inline-flex; align-items:center; gap:3px; font-size:9.5px; font-weight:700;">
                        ${UI_ICONS.copy}
                        <span>Copy</span>
                      </span>
                    </div>

                    <div style="font-size:9.5px; color:#64748b;">Hoặc nhấn tiếp nút bên dưới nếu muốn mở trang nhận quà UrBox:</div>
                    <div class="merit-dual-btns">
                      <div class="merit-soft-btn" id="sim-secondary-target-el">Reveal Gift Card Code ›</div>
                      <div class="merit-outline-btn">|||| In-Store Barcode</div>
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_e716aff4-ae4b-4592...",
              urlTag: { type: "good", text: "Copy mã UB100... gửi luôn hoặc mở tiếp" },
              bodyHtml,
              startCursorX: "74%",
              startCursorY: "34%"
            });
          },
          play: (runId) => {
            let copyInfo = null;
            scheduleStepAction(runId, 550, () => {
              copyInfo = moveCursorToTarget("1. Nhấn Copy mã UB100... (Gửi luôn!)", "");
            });
            scheduleStepAction(runId, 1400, () => triggerTargetHover(copyInfo));
            scheduleStepAction(runId, 2150, () => {
              triggerTargetClick(copyInfo);
              if (copyInfo && copyInfo.target) {
                copyInfo.target.classList.remove("is-hovered");
                copyInfo.target.classList.add("is-copied");
              }
              const copyStatus = document.getElementById("sim-ub-copy-status");
              if (copyStatus) {
                copyStatus.innerHTML = `${UI_ICONS.check}<span>Đã chép</span>`;
              }
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "Đã sao chép mã UB100K6B213CE — Bạn có thể qua Zalo/FB gửi thẳng mã này luôn!";
                banner.classList.add("visible");
              }
            });
            scheduleStepAction(runId, 4300, () => {
              const nextInfo = moveCursorToTarget(
                "Hoặc nhấn mở tiếp để lấy Link UrBox",
                "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html",
                "sim-secondary-target-el"
              );
              triggerTargetHover(nextInfo);
            });
          }
        },
        {
          shortLabel: "Copy Link UrBox",
          duration: 6500,
          caption: "Tại trang nhận quà <strong>UrBox</strong> → Nhấn vào <strong>thanh địa chỉ trình duyệt</strong> để sao chép đường dẫn <strong>https://urbox.vn/nhan-qua/...</strong>",
          render: () => {
            const bodyHtml = `
              <div class="urbox-page">
                <div class="urbox-topbar">
                  <span></span>
                  <span style="font-size:11px; font-weight:700; color:#dc2626;">Jollibee • UrBox</span>
                  <span class="urbox-lang-pill">VN | EN</span>
                </div>
                <div class="urbox-grid">
                  <div class="urbox-left-card">
                    <div>
                      <img src="assets/jollibee.png" alt="Jollibee UrBox" class="urbox-jb-img" />
                      <div style="font-size:9.5px; color:#374151; font-weight:600;">
                        [UrBox Voucher] JOLLIBEE chỉ sử dụng tại cửa hàng
                      </div>
                      <div style="font-size:13px; font-weight:700; color:#991b1b; margin:3px 0;">100.000 đ</div>
                    </div>
                    <div style="border-top:1px dashed #e5e7eb; padding-top:6px;">
                      <div style="font-size:10px; font-weight:700; color:#6b21a8;">URBOX</div>
                      <div class="urbox-barcode"></div>
                      <div style="font-size:11px; font-weight:700; color:#111827;">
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
                      BigC Hạ Long, Đường Cột 5, P.Hồng Hải, TP.Hạ Long
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; padding:5px 8px; border-radius:6px;">
                      CoopMart, 1 Lê Hồng Phong, Q.Ngô Quyền, TP.Hải Phòng
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: false },
                { svgIcon: UI_ICONS.gift, title: "Nhận quà | UrBox", active: true }
              ],
              url: "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html",
              urlTag: { type: "good", text: "ĐƯỜNG DẪN CHUẨN CẦN SAO CHÉP" },
              urlIsTarget: true,
              bodyHtml,
              startCursorX: "48%",
              startCursorY: "64%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget("Chọn & sao chép đường dẫn UrBox", "");
            });
            scheduleStepAction(runId, 1700, () => {
              triggerTargetClick(info);
              if (info && info.target) {
                info.target.classList.add("is-url-selected");
              }
              const tag = document.getElementById("sim-cursor-tag");
              if (tag) tag.textContent = "Ctrl + C (Đã sao chép)";
            });
            scheduleStepAction(runId, 2450, () => {
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "Đã sao chép đường dẫn UrBox — Vui lòng gửi kèm SĐT và ảnh QR ngân hàng";
                banner.classList.add("visible");
              }
            });
          }
        },
        buildDirectChatSendScene({
          shortLabel: "Gửi Mã / Link + QR",
          caption: "Ví dụ gửi qua Zalo / Facebook lần đầu: Gửi thẳng <strong>Mã UB100...</strong> (hoặc <strong>Link UrBox</strong>) → <strong>09xxxxxxxx</strong> → <strong>Ảnh QR ngân hàng</strong>",
          firstBubbleHtml: `<div class="chat-ub-primary">UB100K6B213CE</div><div class="chat-ub-alt-note">Hoặc gửi link <strong class="chat-ub-link">https://urbox.vn/nhan-qua/2845...html</strong> <span class="chat-nowrap">đều được</span></div>`,
          firstDraftText: "UB100K6B213CE"
        })
      ];
    }

    // 2. GRABMART: 7 BƯỚC (ORDER HISTORY -> ORDER DETAIL URL QUY ĐỔI -> MERIT CAPTCHA -> MERIT REVEAL -> WOGI.GIFTS LINK ACTIVE -> GỬI SHOP)
    if (card.id === "grabmart") {
      return [
        {
          shortLabel: "Mở Order history",
          duration: 6800,
          caption: "Truy cập <strong>Microsoft Rewards</strong> → Cuộn xuống cuối trang (<strong>Footer</strong>) → Chọn <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn đơn GrabMart",
          duration: 5200,
          caption: "Tại trang <strong>Order history</strong> → Nhấn <strong>View details</strong> ở dòng <strong>₫100000 Grabmart eGift Card</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("grabmart", false)}
            `;
            return renderBrowserShell({
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "warn", text: "Không gửi đường dẫn này" },
              bodyHtml,
              startCursorX: "30%",
              startCursorY: "35%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Nhấn View details (GrabMart)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Nhấn URL quy đổi",
          duration: 5400,
          caption: "Cửa sổ <strong>Order detail</strong> của GrabMart hiển thị → Nhấn trực tiếp vào liên kết <strong>URL quy đổi ↗</strong>",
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
                      <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">5,460</strong> pts</div>
                      <div class="ms-order-no">Order no. 7c8125e9-a436-44f0-9907-294dfa307c5c</div>
                    </div>
                  </div>

                  <div class="ms-rewards-box">
                    <div class="ms-rewards-box-head">
                      <span>Rewards details</span>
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
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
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
                "Nhấn URL quy đổi",
                "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_7c8125e9-grabmart"
              );
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2500, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Xác minh bảo mật",
          duration: 5500,
          caption: "Tại trang bảo mật <strong>MERIT</strong> → Tích vào ô xác minh để mở khóa voucher GrabMart",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-header">M E R I T</div>
                <div class="merit-center">
                  <div class="merit-shield-icon">${UI_ICONS.shield}</div>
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
                      Security
                    </div>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_7c8125e9-grabmart...",
              urlTag: { type: "warn", text: "Link trung gian — Không sao chép" },
              bodyHtml,
              startCursorX: "30%",
              startCursorY: "42%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Tích xác minh bảo mật", "");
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
              if (tag) tag.textContent = "Đã xác minh thành công";
            });
          }
        },
        {
          shortLabel: "Mở khóa voucher",
          duration: 5400,
          caption: "Khi thẻ <strong>₫100000 Grabmart eGift Card</strong> hiển thị trên MERIT → Nhấn <strong>Reveal Gift Card Code →</strong> để mở trang voucher",
          render: () => {
            const bodyHtml = `
              <div class="merit-page">
                <div class="merit-header">M E R I T</div>
                <div class="merit-center">
                  <div class="merit-title">₫100000 Grabmart eGift Card</div>
                  <p class="merit-sub" style="margin-bottom:8px;">
                    Your card is ready to use immediately at participating retailers.
                  </p>
                  <div class="merit-card-box">
                    <img src="assets/grabmart.jpg" alt="GrabMart eGift" class="merit-jb-img" />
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
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: true }
              ],
              url: "https://gift.shopmygiftcards.com/giftcards/preview/v3/key_7c8125e9-grabmart...",
              urlTag: { type: "warn", text: "Nhấn Reveal để mở Link Active" },
              bodyHtml,
              startCursorX: "72%",
              startCursorY: "48%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget(
                "Nhấn Reveal Gift Card Code →",
                "https://wogi.gifts/redeem/mSwxLSvomCpPJMzmQQYu93n4LHLRHWuJATfcQe6Tzsj_4ufKMKzSBmXzZDn9FykoM/activate"
              );
            });
            scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2450, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Sao chép Link Active",
          duration: 6400,
          caption: "Trang voucher <strong>GrabMart (wogi.gifts/.../activate)</strong> mở ra → Nhấn vào <strong>thanh địa chỉ trình duyệt</strong> để sao chép <strong>Link Active</strong>",
          render: () => {
            const bodyHtml = `
              <div class="wogi-page">
                <div class="wogi-card">
                  <img src="assets/grabmart-logo.png" alt="GrabMart" class="wogi-logo" />
                  <div style="font-size:10.5px; font-weight:700; color:#111827;">Số tiền</div>
                  <div style="font-size:14px; font-weight:700; color:#111827; margin-bottom:1px;">
                    100.000 <span style="text-decoration:underline;">đ</span>
                  </div>
                  <div style="font-size:8.8px; color:#6b7280; margin-bottom:7px;">GrabGifts (Mart) Cash Voucher</div>

                  <div class="wogi-split-strip">
                    <div>
                      <small>Cách đổi quà</small>
                      <strong>Trực tuyến</strong>
                    </div>
                    <div>
                      <small>Loại</small>
                      <strong>Tiền mặt</strong>
                    </div>
                  </div>

                  <div class="wogi-meta-rows">
                    <div class="wogi-meta-row"><span>Ngày hết hạn</span><strong>30/05/2027</strong></div>
                    <div class="wogi-meta-row"><span>Ngày phát hành</span><strong>01/12/2026</strong></div>
                    <div class="wogi-meta-row"><span>Số thẻ</span><strong>0055333738</strong></div>
                  </div>

                  <div class="wogi-dark-btn">Đổi quà</div>
                  <div class="wogi-outline-btn">Sao chép đường dẫn voucher</div>
                  <div class="wogi-outline-btn" style="color:#9ca3af;">Đánh dấu đã sử dụng (Tuyệt đối không bấm)</div>

                  <div class="wogi-acc-row">
                    <span>CÁCH ĐỔI QUÀ</span>
                    <span>⌄</span>
                  </div>
                </div>
              </div>
            `;
            return renderBrowserShell({
              tabs: [
                { svgIcon: UI_ICONS.msSquaresMini, title: "Order history...", active: false },
                { svgIcon: UI_ICONS.gift, title: "Gift Card", active: false },
                { svgIcon: UI_ICONS.globe, title: "wogi.gifts – GrabMart Voucher", active: true }
              ],
              url: "https://wogi.gifts/redeem/mSwxLSvomCpPJMzmQQYu93n4LHLRHWuJATfcQe6Tzsj_4ufKMKzSBmXzZDn9FykoM/activate",
              urlTag: { type: "good", text: "LINK ACTIVE CHUẨN CẦN SAO CHÉP" },
              urlIsTarget: true,
              bodyHtml,
              startCursorX: "52%",
              startCursorY: "62%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 600, () => {
              info = moveCursorToTarget("Chọn & sao chép Link Active", "");
            });
            scheduleStepAction(runId, 1650, () => {
              triggerTargetClick(info);
              if (info && info.target) info.target.classList.add("is-url-selected");
              const tag = document.getElementById("sim-cursor-tag");
              if (tag) tag.textContent = "Ctrl + C (Đã sao chép)";
            });
            scheduleStepAction(runId, 2400, () => {
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "Đã sao chép Link Active (wogi.gifts/.../activate) — Vui lòng gửi kèm SĐT và ảnh QR ngân hàng";
                banner.classList.add("visible");
              }
            });
          }
        },
        buildDirectChatSendScene({
          shortLabel: "Gửi Link + SĐT + QR",
          caption: "Ví dụ gửi qua Zalo / Facebook lần đầu: <strong>Link Active (wogi.gifts/.../activate)</strong> → <strong>09xxxxxxxx</strong> → <strong>Ảnh QR ngân hàng</strong>",
          firstBubbleHtml: `https://wogi.gifts/redeem/mSwxLSvomCpPJMzmQQYu93n4LHLRHWuJATfcQe6Tzsj_4ufKMKzSBmXzZDn9FykoM/activate`,
          firstDraftText: "https://wogi.gifts/redeem/mSwxLSvomCpPJMzmQQYu93n4.../activate"
        })
      ];
    }

    // 3. OVERWATCH COINS: 4 BƯỚC
    if (card.id === "overwatch") {
      return [
        {
          shortLabel: "Mở Order history",
          duration: 6800,
          caption: "Truy cập <strong>Microsoft Rewards</strong> → Cuộn xuống cuối trang (<strong>Footer</strong>) → Chọn <strong>Order history</strong>",
          render: () => buildMsDashboardScrollStep(),
          play: (runId) => playMsDashboardScrollStep(runId)
        },
        {
          shortLabel: "Chọn Overwatch Coins",
          duration: 5300,
          caption: "Tại trang <strong>Order history</strong> → Nhấn <strong>View details</strong> ở dòng <strong>Overwatch Digital Code—1000 Coins (10,000 pts)</strong>",
          render: () => {
            const bodyHtml = `
              ${renderMsNavbar("redeem")}
              ${renderOrderHistoryList("overwatch", false)}
            `;
            return renderBrowserShell({
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              bodyHtml,
              startCursorX: "28%",
              startCursorY: "78%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Nhấn View details (Overwatch)", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
          }
        },
        {
          shortLabel: "Sao chép Mã Code",
          duration: 5600,
          caption: "Cửa sổ <strong>Order detail</strong> hiển thị → Nhấn biểu tượng <strong>Sao chép (Copy)</strong> bên cạnh dãy mã Code",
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
                      <div class="ms-order-meta"><strong style="font-size:13px; color:#111827;">10,000</strong> pts</div>
                      <div class="ms-order-no">Order no. f8a064e2-d305-4762-8ea8-e7b272ead9b3</div>
                    </div>
                  </div>

                  <div class="ms-rewards-box">
                    <div class="ms-rewards-box-head">
                      <span>Rewards details</span>
                      <span>⌃</span>
                    </div>
                    <div class="ms-detail-kv-row">
                      <span>Code</span>
                      <span class="ms-detail-code-right">
                        <span id="ow-code-val">NDWW-8LLF-P8P9G-L8QW-85XR</span>
                        <span class="ms-copy-icon-btn" id="sim-target-el">${UI_ICONS.copy}</span>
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
              tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
              url: "https://rewards.bing.com/redeem/orderhistory",
              urlTag: { type: "good", text: "Sao chép mã ký tự để gửi" },
              bodyHtml,
              startCursorX: "35%",
              startCursorY: "42%"
            });
          },
          play: (runId) => {
            let info = null;
            scheduleStepAction(runId, 550, () => {
              info = moveCursorToTarget("Nhấn biểu tượng Sao chép mã", "");
            });
            scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
            scheduleStepAction(runId, 2350, () => {
              triggerTargetClick(info);
              if (info && info.target) info.target.classList.add("is-copied");
              const banner = document.getElementById("sim-copy-banner");
              if (banner) {
                banner.textContent = "Đã sao chép mã Overwatch Coins — Vui lòng gửi kèm SĐT và ảnh QR ngân hàng";
                banner.classList.add("visible");
              }
            });
          }
        },
        buildDirectChatSendScene({
          shortLabel: "Gửi Mã + SĐT + QR",
          caption: "Ví dụ gửi qua Zalo / Facebook lần đầu: <strong>NDWW-8LLF-P8P9G-L8QW-85XR</strong> → <strong>09xxxxxxxx</strong> → <strong>Ảnh QR ngân hàng</strong>",
          firstBubbleHtml: `NDWW-8LLF-P8P9G-L8QW-85XR`,
          firstDraftText: "NDWW-8LLF-P8P9G-L8QW-85XR"
        })
      ];
    }

    // 4. ROBLOX: 5 BƯỚC
    return [
      {
        shortLabel: "Mở Order history",
        duration: 6800,
        caption: "Truy cập <strong>Microsoft Rewards</strong> → Cuộn xuống cuối trang (<strong>Footer</strong>) → Chọn <strong>Order history</strong>",
        render: () => buildMsDashboardScrollStep(),
        play: (runId) => playMsDashboardScrollStep(runId)
      },
      {
        shortLabel: "Chọn thẻ Roblox",
        duration: 5300,
        caption: "Tại trang <strong>Order history</strong> → Nhấn <strong>View details</strong> ở dòng <strong>Roblox Digital Card (13,400 pts)</strong>",
        render: () => {
          const bodyHtml = `
            ${renderMsNavbar("redeem")}
            ${renderOrderHistoryList("roblox", false)}
          `;
          return renderBrowserShell({
            tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
            url: "https://rewards.bing.com/redeem/orderhistory",
            bodyHtml,
            startCursorX: "28%",
            startCursorY: "35%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => {
            info = moveCursorToTarget("Nhấn View details (Roblox)", "");
          });
          scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2400, () => triggerTargetClick(info));
        }
      },
      {
        shortLabel: "Sao chép PIN & Chụp Web",
        duration: 5800,
        caption: "Tại cửa sổ <strong>Order detail</strong> → Nhấn <strong>Sao chép mã PIN</strong> đồng thời <strong>chụp màn hình cửa sổ này</strong> (Ảnh xác thực 1/2)",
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
                    <span>Rewards details</span>
                    <span>⌃</span>
                  </div>
                  <div class="ms-detail-kv-row">
                    <span>PIN</span>
                    <span class="ms-detail-code-right">
                      <span>NKLH2-BPRER-88W8N</span>
                      <span class="ms-copy-icon-btn" id="sim-target-el">${UI_ICONS.copy}</span>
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
            tabs: [{ svgIcon: UI_ICONS.msSquaresMini, title: "Order history – Microsoft Rewards", active: true }],
            url: "https://rewards.bing.com/redeem/orderhistory",
            urlTag: { type: "good", text: "Sao chép PIN & Chụp màn hình" },
            bodyHtml,
            startCursorX: "35%",
            startCursorY: "42%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 550, () => {
            info = moveCursorToTarget("Sao chép PIN & chụp màn hình", "");
          });
          scheduleStepAction(runId, 1500, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2350, () => {
            triggerTargetClick(info);
            if (info && info.target) info.target.classList.add("is-copied");
            triggerScreenshotSnap("Đã sao chép mã PIN & chụp ảnh cửa sổ Order detail trên Web (Ảnh 1/2)");
          });
        }
      },
      {
        shortLabel: "Chụp Email Microsoft",
        duration: 6200,
        caption: "Mở <strong>Gmail</strong> vào thư xác nhận từ <strong>Microsoft Rewards</strong> → <strong>Chụp toàn màn hình email</strong> hiển thị rõ Order Confirmation & PIN (Ảnh xác thực 2/2)",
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
                  <span>roblox</span>
                  <span>✕</span>
                </div>
                <div style="font-size:11px; opacity:0.9;">Gmail</div>
              </div>

              <div class="gmail-layout">
                <div class="gmail-sidebar">
                  <div class="gmail-compose-btn">Soạn thư</div>
                  <div class="gmail-nav-item active"><span>Hộp thư đến</span><span>5.048</span></div>
                  <div class="gmail-nav-item"><span>Có gắn dấu sao</span></div>
                  <div class="gmail-nav-item"><span>Đã tạm ẩn</span></div>
                  <div class="gmail-nav-item"><span>Đã gửi</span></div>
                  <div class="gmail-nav-item"><span>Thư nháp</span><span>2</span></div>
                  <div class="gmail-nav-item"><span>Giao dịch mua</span><span>307</span></div>
                </div>

                <div class="gmail-pane">
                  <div class="gmail-pane-toolbar">
                    <span>←</span><span>ⓘ</span><span>⋮</span>
                  </div>
                  <div class="gmail-subject-row">
                    <strong>Say hello to your reward: Roblox Digital Card</strong>
                    <span class="gmail-inbox-tag">Hộp thư đến ×</span>
                  </div>
                  <div class="gmail-sender-row">
                    <div class="gmail-sender-left">
                      <span class="gmail-avatar">${UI_ICONS.mail}</span>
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
              { svgIcon: UI_ICONS.msSquaresMini, title: "Order history...", active: false },
              { svgIcon: UI_ICONS.mail, title: "Say hello to your reward: Roblox... - Gmail", active: true }
            ],
            url: "https://mail.google.com/mail/u/0/#search/roblox",
            urlTag: { type: "good", text: "Chụp toàn màn hình email này" },
            bodyHtml,
            startCursorX: "78%",
            startCursorY: "52%"
          });
        },
        play: (runId) => {
          let info = null;
          scheduleStepAction(runId, 600, () => {
            info = moveCursorToTarget("Chụp màn hình email xác nhận", "");
          });
          scheduleStepAction(runId, 1550, () => triggerTargetHover(info));
          scheduleStepAction(runId, 2400, () => {
            triggerTargetClick(info);
            triggerScreenshotSnap("Đã chụp ảnh email xác nhận từ Microsoft (Đầy đủ người gửi, Order Confirmation & PIN)");
          });
        }
      },
      buildDirectChatSendScene({
        shortLabel: "Gửi PIN + Ảnh + SĐT + QR",
        caption: "Ví dụ gửi qua Zalo / Facebook lần đầu: <strong>Mã PIN + 2 ảnh xác thực (Web MS và email Microsoft)</strong> → <strong>09xxxxxxxx</strong> → <strong>Ảnh QR ngân hàng</strong>",
        firstBubbleHtml: `NKLH2-BPRER-88W8N`,
        extraDemoPhotosHtml: renderRobloxDemoProofImages(),
        firstDraftText: "NKLH2-BPRER-88W8N"
      })
    ];
  }

  // ============================================================================
  // KHỞI TẠO THÔNG TIN CHUNG & BẢNG GIÁ (VỚI CARD ARTWORK & UI SVG ICONS)
  // ============================================================================
  let hasPreloadedImages = false;
  function preloadSimulationImages() {
    if (hasPreloadedImages) return;
    hasPreloadedImages = true;
    const assets = [
      "assets/jollibee.png",
      "assets/grabmart.jpg",
      "assets/grabmart-logo.png",
      "assets/overwatch.png",
      "assets/roblox.png"
    ];
    const scheduleIdle = window.requestIdleCallback || ((cb) => setTimeout(cb, 150));
    scheduleIdle(() => {
      assets.forEach((src) => {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
      });
    });
  }

  function isShopBuying() {
    return config.shopStatus?.isBuying !== false;
  }

  function isCardBuying(card) {
    return isShopBuying() && card.status === "buying";
  }

  function renderPriceUpdateTime() {
    const date = new Date(config.lastUpdatedAt || "");
    const hasDate = Number.isFinite(date.getTime());
    priceUpdateNote.hidden = !hasDate;
    if (hasDate) {
      priceUpdateTime.dateTime = date.toISOString();
      priceUpdateTime.textContent = priceDateFormatter.format(date);
    }
  }

  function initGlobalInfo(skipListeners) {
    const shopName = config.shopName || "Thu Mua Voucher & Giftcard Microsoft Rewards";
    if (shopTitleEl) shopTitleEl.textContent = shopName;
    if (footerShopName) footerShopName.textContent = shopName;

    const status = config.shopStatus || {};
    const shopIsBuying = isShopBuying();
    const isBuying = Array.isArray(config.cards) && config.cards.some(isCardBuying);
    if (topStatusBar && globalStatusText) {
      topStatusBar.classList.toggle("is-paused", !isBuying);
      if (!shopIsBuying) {
        globalStatusText.textContent = status.pausedText || "SHOP ĐANG TẠM NGỪNG NHẬN MÃ";
      } else {
        globalStatusText.textContent = isBuying
          ? status.onlineText || "HỆ THỐNG ĐANG MỞ THU"
          : "HIỆN CHƯA CÓ THẺ ĐANG THU";
      }
    }
    shopContactActions.forEach((element) => { element.hidden = !isBuying; });
    shopPausedNotes.forEach((element) => { element.hidden = isBuying; });
    if (shopEmptyState) shopEmptyState.hidden = isBuying;
    if (bottomCtaTitle) {
      bottomCtaTitle.textContent = isBuying ? "Sẵn sàng gửi mã giao dịch?" : "Hiện tất cả hạng mục đang tạm ngưng thu";
    }
    renderPriceUpdateTime();
    syncRewardToolLockUI();

    const contact = config.contact || {};
    if (headerZaloBtn && contact.zaloUrl) headerZaloBtn.href = contact.zaloUrl;
    if (headerZaloPhone && contact.zaloDisplay) headerZaloPhone.textContent = contact.zaloDisplay;
    if (headerFbBtn && contact.facebookUrl) headerFbBtn.href = contact.facebookUrl;
    if (headerFbName && contact.facebookName) headerFbName.textContent = contact.facebookName;
    if (copyPhoneLabel && contact.zaloPhone) copyPhoneLabel.textContent = contact.zaloPhone;

    if (footerZaloBtn && contact.zaloUrl) footerZaloBtn.href = contact.zaloUrl;
    if (footerZaloLabel && contact.zaloDisplay) {
      footerZaloLabel.textContent = `Giao dịch qua Zalo (${contact.zaloDisplay})`;
    }
    if (footerFbBtn && contact.facebookUrl) footerFbBtn.href = contact.facebookUrl;

    if (stageCtaZalo && contact.zaloUrl) stageCtaZalo.href = contact.zaloUrl;
    if (stageCtaFb && contact.facebookUrl) stageCtaFb.href = contact.facebookUrl;
    if (stageFinalZalo && contact.zaloUrl) stageFinalZalo.href = contact.zaloUrl;
    if (stageFinalFb && contact.facebookUrl) stageFinalFb.href = contact.facebookUrl;
    if (topZaloBtn && contact.zaloUrl) topZaloBtn.href = contact.zaloUrl;
    if (topFbBtn && contact.facebookUrl) topFbBtn.href = contact.facebookUrl;
    if (calcCtaZalo && contact.zaloUrl) calcCtaZalo.href = contact.zaloUrl;
    if (calcCtaFb && contact.facebookUrl) calcCtaFb.href = contact.facebookUrl;

    if (!skipListeners) {
      if (heroHeaderEl && topStatusBar && typeof window.IntersectionObserver === "function") {
        const heroObserver = new window.IntersectionObserver(
          (entries) => {
            const entry = entries && entries[0];
            if (!entry) return;
            topStatusBar.classList.toggle("is-scrolled", !entry.isIntersecting);
          },
          { threshold: 0.08 }
        );
        heroObserver.observe(heroHeaderEl);
      }
      if (copyZaloBtn) {
        copyZaloBtn.addEventListener("click", () => {
          const phone = (config.contact && config.contact.zaloPhone) || "0985194873";
          copyText(phone, `Đã sao chép số Zalo: ${phone}`);
        });
      }
      [toolRepoChip, toolGithubRepoBtn, toolDownloadZipBtn].forEach((anchorEl) => {
        if (!anchorEl) return;
        anchorEl.addEventListener("click", (e) => {
          if (isRewardToolLocked()) {
            e.preventDefault();
            showToast(getRewardToolLockedMessage());
          }
        });
      });
      if (copyToolGithubBtn) {
        copyToolGithubBtn.addEventListener("click", () => {
          if (isRewardToolLocked()) {
            showToast(getRewardToolLockedMessage());
            return;
          }
          copyText(TOOL_GITHUB_URL, `Đã sao chép link GitHub: ${TOOL_GITHUB_URL}`);
        });
      }
      if (jumpBuyingCardBtn) {
        jumpBuyingCardBtn.addEventListener("click", () => {
          const cards = Array.isArray(config.cards) ? config.cards : [];
          const nextBuyingIdx = cards.findIndex(isCardBuying);
          if (nextBuyingIdx >= 0) {
            selectCard(nextBuyingIdx, false);
          }
        });
      }
      if (bestRateCalloutEl) {
        bestRateCalloutEl.addEventListener("click", () => {
          const targetIdx = Number(bestRateCalloutEl.dataset.targetCardIndex);
          if (Number.isInteger(targetIdx) && targetIdx >= 0) {
            lastGuideTriggerEl = bestRateCalloutEl;
            openGuideModal(targetIdx);
          }
        });
      }
      document.querySelectorAll(".tool-showcase-card").forEach(bindSpotlight);
      let resizeRafId = 0;
      window.addEventListener(
        "resize",
        () => {
          if (resizeRafId) return;
          resizeRafId = requestAnimationFrame(() => {
            resizeRafId = 0;
            syncQuickTabPill();
            syncSceneTabPill(true);
            syncCustomerModePill();
          });
        },
        { passive: true }
      );
    }
  }

  function applyActiveBrandTheme(card) {
    const accent = (card && card.accentColor) || "#ef4444";
    if (playerSectionEl) {
      playerSectionEl.style.setProperty("--active-brand", accent);
    }
  }

  function updateActiveCardSelectionUI(preReadQuickMetrics) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    if (!cards.length) return;
    applyActiveBrandTheme(cards[activeCardIndex]);

    priceCardEls.forEach((entry, idx) => {
      const isActive = idx === activeCardIndex;
      const wasActive = entry.btn.classList.contains("active");
      if (wasActive === isActive) return;
      entry.btn.classList.toggle("active", isActive);
      entry.btn.setAttribute("aria-selected", isActive ? "true" : "false");
      entry.btn.setAttribute("tabindex", isActive ? "0" : "-1");
    });

    quickTabEls.forEach((qBtn, idx) => {
      qBtn.classList.toggle("active", idx === activeCardIndex);
    });

    syncQuickTabPill(preReadQuickMetrics);
  }

  function renderPricingCards() {
    if (!pricingGrid || !playerQuickTabs) return;
    pricingGrid.innerHTML = "";
    playerQuickTabs.innerHTML = `<span class="sliding-tab-pill" id="quick-tab-pill" aria-hidden="true"></span>`;
    priceCardEls = [];
    quickTabEls = [];

    const cards = Array.isArray(config.cards) ? config.cards : [];
    if (!cards.length) {
      if (shopEmptyState) shopEmptyState.hidden = false;
      if (bestRateCalloutEl) bestRateCalloutEl.hidden = true;
      return;
    }
    if (activeCardIndex < 0 || activeCardIndex >= cards.length) {
      activeCardIndex = 0;
    }

    applyActiveBrandTheme(cards[activeCardIndex]);

    let bestRateVal = 0;
    let bestRateMeta = null;
    cards.forEach((card, cIdx) => {
      if (!isCardBuying(card)) return;
      const safeTiers = Array.isArray(card.tiers) ? card.tiers : [];
      safeTiers.forEach((tier) => {
        const rate = computeTierRate(tier && tier.buyPrice, tier && tier.points);
        if (rate !== null && rate > bestRateVal + 0.0001) {
          bestRateVal = rate;
          bestRateMeta = { cardIndex: cIdx, card, tier, rate };
        }
      });
    });

    if (bestRateCalloutEl) {
      if (bestRateMeta) {
        bestRateCalloutEl.hidden = false;
        bestRateCalloutEl.dataset.targetCardIndex = String(bestRateMeta.cardIndex);
        bestRateCalloutEl.innerHTML = `${UI_ICONS.trendUpMini}<span>Lợi điểm nhất: <strong>${escapeHtml(
          bestRateMeta.card.shortName || bestRateMeta.card.name
        )} — ${escapeHtml(bestRateMeta.tier.label)}</strong> <em>(${escapeHtml(
          formatRatePerPoint(bestRateMeta.rate)
        )})</em></span>`;
      } else {
        bestRateCalloutEl.hidden = true;
      }
    }

    cards.forEach((card, index) => {
      const isBuying = isCardBuying(card);
      const isActive = index === activeCardIndex;
      const accent = card.accentColor || "#e2e8f0";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "price-card";
      btn.classList.toggle("active", isActive);
      btn.classList.toggle("is-paused", !isBuying);
      btn.style.setProperty("--card-accent", accent);
      btn.style.setProperty("--card-glow", hexToRgba(accent, 0.24));
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
      btn.setAttribute("aria-controls", "player-section");
      btn.setAttribute("tabindex", isActive ? "0" : "-1");

      const safeTiers = Array.isArray(card.tiers) ? card.tiers : [];
      const tiersHtml = safeTiers
        .map((t) => {
          const pts = parseTierPoints(t && t.points);
          const rateVal = computeTierRate(t && t.buyPrice, pts);
          const isBestRate =
            isBuying &&
            rateVal !== null &&
            bestRateVal > 0 &&
            Math.abs(rateVal - bestRateVal) < 0.0005;
          const pointsHtml =
            pts > 0
              ? `<span class="tier-points">${UI_ICONS.coinMini}<span>${escapeHtml(formatTierPoints(pts))}</span></span>`
              : "";
          const rateBadgeHtml =
            rateVal !== null
              ? `<span class="tier-rate-badge ${isBestRate ? "is-best" : ""}" title="${
                  isBestRate
                    ? "Mức quy đổi lợi điểm nhất hiện tại"
                    : "Số tiền VNĐ nhận được trên mỗi 1 điểm Microsoft Rewards"
                }">${isBestRate ? UI_ICONS.trendUpMini : ""}<span>${escapeHtml(
                  formatRatePerPoint(rateVal)
                )}</span></span>`
              : "";
          return `
          <div class="tier-row ${isBestRate ? "is-best-tier" : ""}">
            <div class="tier-col-left">
              <span class="tier-label">${escapeHtml(t && t.label)}</span>
              ${pointsHtml}
            </div>
            <div class="tier-col-right">
              <span class="tier-price">${escapeHtml(t && t.buyPrice)}</span>
              ${rateBadgeHtml}
            </div>
          </div>
        `;
        })
        .join("");

      const statusLabel = isBuying
        ? `<span class="status-badge buying">Đang thu</span>`
        : `<span class="status-badge paused">Tạm ngưng</span>`;

      btn.innerHTML = `
        <span class="card-border-beam" aria-hidden="true"></span>
        <div>
          <div class="price-card-top">
            <div class="card-title-group">
              <img src="${escapeHtml(card.image)}" data-card="${escapeHtml(card.id)}" alt="${escapeHtml(card.name)}" width="40" height="40" decoding="async" class="card-brand-thumb" />
              <div>
                <div class="card-name">${escapeHtml(card.name)}</div>
                ${card.badgeText ? `<div class="card-source-tag">${escapeHtml(card.badgeText)}</div>` : ""}
              </div>
            </div>
            ${statusLabel}
          </div>
          <div class="tiers-list">
            ${tiersHtml}
          </div>
        </div>
        <div class="card-req-footer">
          <span class="card-req-summary">${escapeHtml(card.requirementSummary)}</span>
          <span class="watch-guide-btn">
            <span class="watch-guide-icon">${UI_ICONS.play}</span>
            <span class="watch-guide-text">Xem hướng dẫn & Kiểm tra mã</span>
          </span>
        </div>
      `;

      bindSpotlight(btn);
      btn.addEventListener("click", () => {
        lastGuideTriggerEl = btn;
        openGuideModal(index);
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const nextIdx = ((index + dir) % cards.length + cards.length) % cards.length;
        selectCard(nextIdx, false);
        if (priceCardEls[nextIdx] && priceCardEls[nextIdx].btn) {
          priceCardEls[nextIdx].btn.focus();
        }
      });
      pricingGrid.appendChild(btn);
      priceCardEls.push({
        btn,
        iconEl: btn.querySelector(".watch-guide-icon"),
        labelEl: btn.querySelector(".watch-guide-text")
      });

      const qTab = document.createElement("button");
      qTab.type = "button";
      qTab.className = `quick-tab-btn ${isActive ? "active" : ""}`;
      qTab.innerHTML = `
        <img src="${escapeHtml(card.image)}" data-card="${escapeHtml(card.id)}" alt="${escapeHtml(card.shortName)}" width="18" height="18" decoding="async" class="quick-tab-thumb" />
        <span>${escapeHtml(card.shortName)}</span>
      `;
      qTab.addEventListener("click", () => selectCard(index, false));
      playerQuickTabs.appendChild(qTab);
      quickTabEls.push(qTab);
    });

    requestAnimationFrame(() => {
      syncQuickTabPill();
      syncCustomerModePill();
    });
  }

  function renderSceneTabs(card, scenes, preReadSceneMetrics) {
    if (!sceneTabsContainer) return;
    const nextKey = `${card && card.id ? card.id : activeCardIndex}:${scenes.map((s) => s.shortLabel).join("|")}`;
    const shouldRebuild = nextKey !== renderedSceneCardKey || sceneTabEls.length !== scenes.length;

    if (shouldRebuild) {
      renderedSceneCardKey = nextKey;
      sceneTabsContainer.classList.remove("has-pill");
      sceneTabsContainer.innerHTML = `<span class="sliding-scene-pill" id="scene-tab-pill" aria-hidden="true"></span>`;
      sceneTabEls = [];

      scenes.forEach((sc, idx) => {
        const isCurrent = idx === activeSceneIndex;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `scene-tab ${isCurrent ? "active" : ""} ${idx < activeSceneIndex ? "done" : ""}`;
        if (isCurrent) {
          btn.setAttribute("aria-current", "step");
        }
        btn.innerHTML = `
          <span class="scene-num">B${idx + 1}</span>
          <span class="scene-name">${escapeHtml(sc.shortLabel)}</span>
        `;
        btn.addEventListener("click", () => setScene(idx, true));
        sceneTabsContainer.appendChild(btn);
        sceneTabEls.push(btn);
      });

      requestAnimationFrame(() => {
        syncSceneTabPill(true);
      });
      return;
    }

    sceneTabEls.forEach((btn, idx) => {
      const isCurrent = idx === activeSceneIndex;
      btn.classList.toggle("active", isCurrent);
      btn.classList.toggle("done", idx < activeSceneIndex);
      if (isCurrent) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    syncSceneTabPill(false, preReadSceneMetrics);
  }

  function renderSendChecklist(card, shouldSyncPill) {
    const requirements = Array.isArray(card.mustSend) ? card.mustSend : [];
    const code = requirements[0] || "Gửi link hoặc mã theo hướng dẫn của thẻ";
    const proof = card.id === "roblox" ? requirements[1] : "";
    const stepRows = [
      `<li class="send-step-row is-primary"><span class="send-step-num">1</span><div class="send-step-body"><span>${escapeHtml(code)}</span>${proof ? `<span class="send-card-proof">${escapeHtml(proof)}</span>` : ""}</div></li>`
    ];
    if (sendCustomerReturning.checked) {
      stepRows.push(
        `<li class="send-step-row"><span class="send-step-num">2</span><div class="send-step-body"><strong>Không cần gửi lại SĐT</strong> — chỉ gửi ảnh QR mới khi đổi tài khoản nhận tiền.</div></li>`
      );
    } else {
      stepRows.push(
        `<li class="send-step-row"><span class="send-step-num">2</span><div class="send-step-body">Gửi số điện thoại xác minh theo mẫu <strong>09xxxxxxxx</strong>.</div></li>`,
        `<li class="send-step-row"><span class="send-step-num">3</span><div class="send-step-body">Gửi <strong>ảnh mã QR ngân hàng</strong> nhận tiền.</div></li>`
      );
    }
    sendChecklistItems.innerHTML = stepRows.join("");
    if (shouldSyncPill) {
      requestAnimationFrame(syncCustomerModePill);
    }
  }

  // ============================================================================
  // BẢNG TÍNH NHANH TỔNG TIỀN NHẬN ĐƯỢC & BỘ KIỂM TRA ĐỊNH DẠNG LINK / MÃ OFFLINE
  // ============================================================================
  function parseVndPrice(priceStr) {
    const raw = String(priceStr || "").trim().toLowerCase();
    if (!raw) return 0;
    if (/^\d+(\.\d+)?k$/.test(raw)) {
      return Math.round(parseFloat(raw) * 1000);
    }
    const digits = raw.replace(/[^\d]/g, "");
    return digits ? Number(digits) : 0;
  }

  function parseTierPoints(rawPoints) {
    if (typeof rawPoints === "number") {
      return Number.isFinite(rawPoints) && rawPoints > 0 ? Math.round(rawPoints) : 0;
    }
    const raw = String(rawPoints ?? "").trim().toLowerCase();
    if (!raw) return 0;
    const kMatch = raw.match(/^(\d{1,5})(?:[.,](\d{1,3}))?\s*k$/i);
    if (kMatch) {
      const whole = Number(kMatch[1]);
      const fracStr = kMatch[2] || "";
      const frac = fracStr ? Number(fracStr) / Math.pow(10, fracStr.length) : 0;
      const pts = Math.round((whole + frac) * 1000);
      return pts > 0 ? pts : 0;
    }
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) return 0;
    const pts = Number(digits);
    return Number.isFinite(pts) && pts > 0 ? Math.round(pts) : 0;
  }

  function formatTierPoints(points) {
    const pts = parseTierPoints(points);
    return pts > 0 ? `${vndNumberFormatter.format(pts)} điểm` : "";
  }

  function computeTierRate(buyPriceStr, rawPoints) {
    const vnd = parseVndPrice(buyPriceStr);
    const pts = parseTierPoints(rawPoints);
    if (!(vnd > 0) || !(pts > 0)) return null;
    return vnd / pts;
  }

  function formatRatePerPoint(rateVal) {
    if (typeof rateVal !== "number" || !Number.isFinite(rateVal) || rateVal <= 0) return "";
    return `${ratePerPointFormatter.format(rateVal)}đ/điểm`;
  }

  window.__rateTools = {
    parseVndPrice,
    parseTierPoints,
    formatTierPoints,
    computeTierRate,
    formatRatePerPoint
  };

  function formatVndPrice(amount) {
    return `${vndNumberFormatter.format(Math.max(0, Math.round(amount || 0)))}đ`;
  }

  function updatePayoutSummaryUI() {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    let totalCount = 0;
    let totalVnd = 0;
    let totalPoints = 0;

    cards.forEach((card) => {
      const canBuy = isCardBuying(card);
      const tiers = Array.isArray(card.tiers) ? card.tiers : [];
      tiers.forEach((tier, tIdx) => {
        const key = `${card.id}::${tIdx}`;
        const qty = canBuy ? calcQuantities.get(key) || 0 : 0;
        if (!canBuy && calcQuantities.has(key)) {
          calcQuantities.delete(key);
        }
        if (qty > 0) {
          totalCount += qty;
          totalVnd += qty * parseVndPrice(tier && tier.buyPrice);
          totalPoints += qty * parseTierPoints(tier && tier.points);
        }
      });
    });

    if (payoutCalcTotalValue) {
      payoutCalcTotalValue.textContent = formatVndPrice(totalVnd);
    }
    if (payoutCalcCountText) {
      if (totalCount > 0) {
        payoutCalcCountText.textContent =
          totalPoints > 0
            ? `Đang chọn ${totalCount} thẻ • Cần ${formatTierPoints(totalPoints)} (TB ${formatRatePerPoint(
                totalVnd / totalPoints
              )})`
            : `Đang tính tổng cho ${totalCount} thẻ đã chọn`;
      } else {
        payoutCalcCountText.textContent = "Chọn số lượng từng mệnh giá bên trên để tính tổng tiền & tổng điểm cần đổi";
      }
    }
    if (payoutCalcReset) {
      payoutCalcReset.hidden = totalCount === 0;
    }
    if (payoutCalcSummaryPill) {
      payoutCalcSummaryPill.hidden = totalCount === 0;
      if (totalCount > 0) {
        payoutCalcSummaryPill.textContent =
          totalPoints > 0
            ? `${totalCount} thẻ • ${vndNumberFormatter.format(totalPoints)} điểm → ${formatVndPrice(totalVnd)}`
            : `${totalCount} thẻ • ${formatVndPrice(totalVnd)}`;
      }
    }
  }

  function renderPayoutCalculator() {
    if (!payoutCalcRows) return;
    const cards = Array.isArray(config.cards) ? config.cards : [];
    payoutCalcRows.innerHTML = "";

    cards.forEach((card) => {
      const canBuy = isCardBuying(card);
      const tiers = Array.isArray(card.tiers) ? card.tiers : [];
      const brandCard = document.createElement("div");

      const checkCardHasQty = () =>
        tiers.some((_, idx) => (calcQuantities.get(`${card.id}::${idx}`) || 0) > 0);

      brandCard.className = `calc-brand-card ${canBuy && checkCardHasQty() ? "has-qty" : ""} ${!canBuy ? "is-paused" : ""}`;
      brandCard.innerHTML = `
        <div class="calc-brand-head">
          <div class="calc-brand-head-left">
            <img src="${escapeHtml(card.image)}" data-card="${escapeHtml(card.id)}" alt="" width="26" height="26" decoding="async" class="calc-tier-thumb" />
            <span class="calc-brand-title">${escapeHtml(card.name)}</span>
          </div>
          ${!canBuy ? `<span class="calc-paused-tag">Tạm ngưng</span>` : ""}
        </div>
        <div class="calc-brand-tiers"></div>
      `;

      const tiersContainer = brandCard.querySelector(".calc-brand-tiers");
      tiers.forEach((tier, tIdx) => {
        const key = `${card.id}::${tIdx}`;
        const qty = canBuy ? calcQuantities.get(key) || 0 : 0;
        const unitVnd = parseVndPrice(tier && tier.buyPrice);
        const pts = parseTierPoints(tier && tier.points);
        const rateVal = computeTierRate(tier && tier.buyPrice, pts);
        const line = document.createElement("div");
        line.className = `calc-tier-line ${qty > 0 ? "has-qty" : ""}`;
        line.innerHTML = `
          <div class="calc-tier-info">
            <div class="calc-tier-name">${escapeHtml(tier && tier.label)}</div>
            <div class="calc-tier-price-line">
              <span class="calc-tier-price">${escapeHtml(tier && tier.buyPrice)}</span>
              ${rateVal !== null ? `<span class="calc-tier-rate">${escapeHtml(formatRatePerPoint(rateVal))}</span>` : ""}
            </div>
            ${pts > 0 ? `<div class="calc-tier-points">${escapeHtml(formatTierPoints(pts))}</div>` : ""}
          </div>
          <div class="calc-stepper">
            <button type="button" class="calc-step-btn" data-step="-1" aria-label="Giảm ${escapeHtml(tier && tier.label)}" ${qty <= 0 || !canBuy ? "disabled" : ""}>−</button>
            <span class="calc-qty-val">${qty}</span>
            <button type="button" class="calc-step-btn" data-step="1" aria-label="Tăng ${escapeHtml(tier && tier.label)}" ${!canBuy || unitVnd <= 0 ? "disabled" : ""}>+</button>
          </div>
        `;

        const [minusBtn, plusBtn] = line.querySelectorAll(".calc-step-btn");
        const qtySpan = line.querySelector(".calc-qty-val");
        const adjust = (delta) => {
          if (!canBuy) return;
          const current = calcQuantities.get(key) || 0;
          const next = Math.max(0, Math.min(99, current + delta));
          if (next === 0) calcQuantities.delete(key);
          else calcQuantities.set(key, next);
          qtySpan.textContent = String(next);
          minusBtn.disabled = next <= 0;
          line.classList.toggle("has-qty", next > 0);
          brandCard.classList.toggle("has-qty", checkCardHasQty());
          updatePayoutSummaryUI();
        };
        minusBtn.addEventListener("click", () => adjust(-1));
        plusBtn.addEventListener("click", () => adjust(1));
        tiersContainer.appendChild(line);
      });

      payoutCalcRows.appendChild(brandCard);
    });

    updatePayoutSummaryUI();
  }

  function setPayoutCalcExpanded(expanded) {
    if (!payoutCalcToggle || !payoutCalcBody) return;
    const wantOpen = Boolean(expanded);
    if (payoutCalcBody.hidden !== !wantOpen) {
      payoutCalcBody.hidden = !wantOpen;
      payoutCalcToggle.setAttribute("aria-expanded", wantOpen ? "true" : "false");
      if (payoutCalcToggleLabel) {
        payoutCalcToggleLabel.textContent = wantOpen ? "Thu gọn" : "Mở bảng tính";
      }
      if (wantOpen) {
        triggerSmoothEnter(payoutCalcBody, 3);
      }
    }
  }

  function initPayoutCalculatorEvents() {
    if (payoutCalcToggle && payoutCalcBody) {
      payoutCalcToggle.addEventListener("click", () => {
        setPayoutCalcExpanded(payoutCalcBody.hidden);
      });
    }
    if (payoutCalcReset) {
      payoutCalcReset.addEventListener("click", () => {
        calcQuantities.clear();
        renderPayoutCalculator();
      });
    }
  }

  function getCheckerPlaceholderForCard(cardId) {
    if (cardId === "jollibee") {
      return "VD: UB100K6B213CE hoặc https://urbox.vn/nhan-qua/2845...html";
    }
    if (cardId === "grabmart") return "VD: https://wogi.gifts/redeem/.../activate";
    if (cardId === "overwatch") return "VD: NDWW-8LLF-P8P9G-L8QW-85XR";
    if (cardId === "roblox") return "VD: NKLH2-BPRER-88W8N";
    return "Dán thử Link hoặc Mã thẻ cần kiểm tra...";
  }

  function evaluateSingleVoucherToken(token, activeCardId) {
    const trimmed = String(token || "").trim();
    if (!trimmed) return null;

    if (/rewards\.bing\.com|account\.microsoft\.com|microsoft\.com\/.*redeem/i.test(trimmed)) {
      return {
        type: "error",
        kind: "ms_history",
        text: "Sai đường dẫn: Đây là trang Microsoft Rewards, không phải mã thẻ hay link quà tặng. Hãy bấm View details và làm tiếp theo hướng dẫn."
      };
    }

    if (/shopmygiftcards\.com/i.test(trimmed)) {
      return {
        type: "warn",
        kind: "merit_intermediate",
        text: "Chưa mở khóa xong: Đây là link trung gian bảo mật MERIT. Hãy tích xác minh và nhấn Reveal Gift Card Code để lấy mã UB... hoặc link nhận quà cuối."
      };
    }

    if (/^0\d{9}$/.test(trimmed)) {
      return {
        type: "warn",
        kind: "phone",
        text: "Đây là số điện thoại. Hãy gửi Link hoặc Mã thẻ ở tin nhắn đầu tiên trước, sau đó mới gửi SĐT (ở lần đầu) và ảnh QR ngân hàng."
      };
    }

    // Kiểm tra mã Jollibee UB chuẩn thực tế: UB + mệnh giá (VD: 100K, 200K) + đúng 7 ký tự hệ thập lục phân [0-9A-F] (không chứa dấu '-')
    if (/^UB/i.test(trimmed) && !trimmed.includes("-")) {
      if (/x{3,}/i.test(trimmed)) {
        return {
          type: "warn",
          kind: "jollibee_ub_placeholder",
          text: "Đây là mã ví dụ minh họa (UB100xxxxx) — hãy dán mã UB thật vừa mở khóa của bạn để kiểm tra."
        };
      }
      const exactUbMatch = trimmed.match(/^UB(50|100|200|300|500)K([0-9A-F]{7})$/i);
      if (exactUbMatch) {
        const denom = `${exactUbMatch[1]}K`;
        return {
          type: "ok",
          kind: "jollibee_ub",
          denom,
          text:
            activeCardId === "jollibee"
              ? `Đúng chuẩn mã Voucher Jollibee ${denom} (${trimmed.toUpperCase()})! Bạn có thể gửi thẳng mã này qua Zalo/Facebook mà không cần mở tiếp sang UrBox.`
              : `Đúng chuẩn mã Voucher Jollibee ${denom} (${trimmed.toUpperCase()}) — lưu ý bạn đang mở tab thẻ khác, nhưng mã này hoàn toàn gửi thẳng được!`
        };
      }
      if (/^UB\d{2,3}K[0-9A-Z]{7}$/i.test(trimmed)) {
        return {
          type: "warn",
          kind: "jollibee_ub_nonhex",
          text: "Mã UB có độ dài 13 ký tự nhưng chứa chữ cái ngoài chuẩn mã hóa (0–9, A–F) — hãy kiểm tra xem có gõ nhầm ký tự không."
        };
      }
      return {
        type: "warn",
        kind: "jollibee_ub_malformed",
        text: "Mã UB chưa đúng cấu trúc chuẩn (chuẩn gồm UB100K / UB200K + đúng 7 ký tự 0–9/A–F, tổng 13 ký tự — VD: UB100K6B213CE). Hãy kiểm tra xem có copy thiếu hay dư ký tự không!"
      };
    }

    // Kiểm tra đường dẫn UrBox chuẩn thực tế: https://urbox.vn/nhan-qua/<32 ký tự hex 0-9a-f>.html
    if (/urbox\.vn/i.test(trimmed)) {
      if (/^https?:\/\/(www\.)?urbox\.vn\/nhan-qua\/[0-9a-f]{32}\.html(?:[?#].*)?$/i.test(trimmed)) {
        return {
          type: "ok",
          kind: "jollibee_urbox",
          text:
            activeCardId === "jollibee"
              ? "Đúng chuẩn đường dẫn nhận quà UrBox (đủ mã 32 ký tự .html)! Bạn có thể mở Zalo/Facebook gửi thẳng ngay."
              : "Đúng chuẩn đường dẫn UrBox 32 ký tự .html của Jollibee (hiện bạn đang xem mục thẻ khác, nhưng link này hợp lệ)."
        };
      }
      return {
        type: "warn",
        kind: "jollibee_urbox_malformed",
        text: "Đường dẫn UrBox bị thiếu ký tự hoặc mất đuôi .html (chuẩn gồm https://urbox.vn/nhan-qua/ + đúng 32 ký tự 0–9/a–f + .html). Hãy kiểm tra xem đã copy hết thanh địa chỉ chưa!"
      };
    }

    // Kiểm tra đường dẫn GrabMart chuẩn thực tế: https://wogi.gifts/redeem/<token Base64URL ~64 ký tự>/activate
    if (/wogi\.gifts/i.test(trimmed)) {
      if (/\.\.\./.test(trimmed)) {
        return {
          type: "warn",
          kind: "grabmart_wogi_placeholder",
          text: "Đường dẫn có chứa dấu '...' rút gọn — hãy sao chép trọn vẹn đường dẫn thực tế trên thanh địa chỉ trình duyệt."
        };
      }
      const wogiMatch = trimmed.match(
        /^https?:\/\/(?:www\.)?wogi\.gifts\/redeem\/([A-Za-z0-9_-]+)(\/activate)?\/?(?:[?#].*)?$/i
      );
      if (!wogiMatch) {
        return {
          type: "warn",
          kind: "grabmart_wogi_malformed",
          text: "Đường dẫn wogi.gifts chưa đúng cấu trúc chuẩn (https://wogi.gifts/redeem/<mã-64-ký-tự>/activate). Hãy kiểm tra lại thanh địa chỉ tại Bước 6 GrabMart."
        };
      }
      const tokenPart = wogiMatch[1] || "";
      const hasActivate = Boolean(wogiMatch[2]);
      if (!hasActivate) {
        return {
          type: "warn",
          kind: "grabmart_wogi_no_activate",
          text: "Thiếu đuôi /activate: Link wogi.gifts này chưa có hậu tố /activate ở cuối — hãy kiểm tra lại thanh địa chỉ tại Bước 6 của GrabMart."
        };
      }
      if (tokenPart.length < 56 || tokenPart.length > 72) {
        return {
          type: "warn",
          kind: "grabmart_wogi_bad_length",
          text: `Đoạn mã giữa của link GrabMart hiện có ${tokenPart.length} ký tự (chuẩn thực tế dài ~64 ký tự trước /activate). Hãy kiểm tra xem có copy thiếu hay dư ký tự không!`
        };
      }
      return {
        type: "ok",
        kind: "grabmart_wogi",
        text:
          activeCardId === "grabmart" || !activeCardId
            ? "Đúng chuẩn Link Active GrabMart (đủ mã kích hoạt + /activate)! Lưu ý tuyệt đối không nhấn 'Đánh dấu đã sử dụng', hãy gửi thẳng cho shop."
            : "Đúng chuẩn Link Active GrabMart (hiện bạn đang đứng ở tab thẻ khác, nhưng link này hoàn toàn hợp lệ)."
      };
    }

    if (/^https?:\/\//i.test(trimmed)) {
      if (activeCardId === "overwatch" || activeCardId === "roblox") {
        return {
          type: "error",
          kind: "unexpected_url",
          text: "Sai định dạng: Overwatch và Roblox cần gửi Mã ký tự có dấu gạch ngang (-), không gửi đường dẫn trang web."
        };
      }
      return {
        type: "error",
        kind: "unknown_url",
        text: "Đường dẫn chưa đúng định dạng UrBox (urbox.vn/nhan-qua/...32-ký-tự.html) hoặc GrabMart (wogi.gifts/redeem/...64-ký-tự/activate)."
      };
    }

    // Kiểm tra mã Overwatch (5 cụm 4-4-5-4-4) & Roblox (3 cụm 5-5-5 / 4 cụm 4-4-4-4)
    if (/^(?:X{3,}-)+X{3,}$/i.test(trimmed)) {
      return {
        type: "warn",
        kind: "hyphen_placeholder",
        text: "Đây là chuỗi mã ví dụ minh họa — hãy nhấn nút Copy trong cửa sổ Order detail để dán mã thật của bạn."
      };
    }

    const OVERWATCH_CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{5}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;
    const ROBLOX_PIN_RE = /^(?:[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}|[A-Z0-9]{4}(?:-[A-Z0-9]{4}){2,3}|\d{3}-\d{3}-\d{4})$/i;

    if (trimmed.includes("-")) {
      const isOverwatchCode = OVERWATCH_CODE_RE.test(trimmed);
      const isRobloxPin = ROBLOX_PIN_RE.test(trimmed);

      if (isOverwatchCode) {
        if (activeCardId === "roblox") {
          return {
            type: "warn",
            kind: "overwatch_on_roblox_tab",
            text: `Đây là cấu trúc Mã Code 5 cụm (4-4-5-4-4) của Overwatch Coins (${trimmed.toUpperCase()}), không phải Mã PIN Roblox! Hãy chuyển sang mục Overwatch Coins hoặc kiểm tra lại đơn.`
          };
        }
        return {
          type: "ok",
          kind: "overwatch_code",
          text:
            activeCardId === "overwatch" || !activeCardId
              ? `Đúng chuẩn Mã Code Overwatch (${trimmed.toUpperCase()} — đủ 5 cụm 4-4-5-4-4)! Bạn có thể gửi thẳng mã này kèm SĐT (lần đầu) và ảnh QR ngân hàng.`
              : `Đúng chuẩn Mã Code Overwatch 5 cụm 4-4-5-4-4 (${trimmed.toUpperCase()}) — lưu ý hiện bạn đang mở mục thẻ khác, nhưng mã này hoàn toàn hợp lệ!`
        };
      }

      if (isRobloxPin) {
        if (activeCardId === "overwatch") {
          return {
            type: "warn",
            kind: "roblox_on_overwatch_tab",
            text: `Đây là cấu trúc Mã PIN Roblox (${trimmed.toUpperCase()}), không phải Mã Code 5 cụm (4-4-5-4-4) của Overwatch Coins! Mã Overwatch chuẩn gồm 5 cụm như NDWW-8LLF-P8P9G-L8QW-85XR.`
          };
        }
        return {
          type: "ok",
          kind: "roblox_pin",
          text:
            activeCardId === "roblox" || !activeCardId
              ? `Đúng chuẩn Mã PIN Roblox (${trimmed.toUpperCase()})! Nhớ gửi kèm đủ 2 ảnh xác thực (Order detail Web MS + Email Microsoft).`
              : `Đúng chuẩn Mã PIN Roblox (${trimmed.toUpperCase()}) — lưu ý hiện bạn đang mở mục thẻ khác, nếu gửi Roblox nhớ kèm đủ 2 ảnh xác thực!`
        };
      }

      if (activeCardId === "overwatch") {
        return {
          type: "warn",
          kind: "overwatch_code_malformed",
          text: "Mã Overwatch chưa đúng cấu trúc chuẩn: Chuẩn từ Microsoft Rewards gồm đúng 5 cụm theo thứ tự 4-4-5-4-4 ký tự (cụm giữa 5 ký tự, 4 cụm còn lại 4 ký tự — VD: NDWW-8LLF-P8P9G-L8QW-85XR). Hãy kiểm tra xem có copy thiếu hay dư ký tự không!"
        };
      }

      if (activeCardId === "roblox") {
        return {
          type: "warn",
          kind: "roblox_pin_malformed",
          text: "Mã PIN Roblox chưa đúng cấu trúc chuẩn (chuẩn từ Microsoft Rewards gồm 3 cụm 5-5-5 ký tự — VD: NKLH2-BPRER-88W8N). Hãy nhấn nút Copy trong Order detail để chép trọn vẹn!"
        };
      }

      return {
        type: "warn",
        kind: "hyphen_code_malformed",
        text: "Mã có dấu gạch ngang nhưng bị thiếu cụm hoặc sai số ký tự (Overwatch chuẩn 5 cụm 4-4-5-4-4; Roblox chuẩn 3 cụm 5-5-5). Hãy nhấn nút Copy trong Order detail để chép trọn vẹn!"
      };
    }

    if (/^[A-Z0-9]{10,26}$/i.test(trimmed)) {
      return {
        type: "warn",
        kind: "missing_hyphens",
        text:
          activeCardId === "overwatch"
            ? "Mã thiếu dấu gạch ngang (-): Mã Overwatch chuẩn gồm 5 cụm 4-4-5-4-4 ngăn cách bởi dấu '-' (VD: NDWW-8LLF-P8P9G-L8QW-85XR). Hãy dùng nút Copy trong Order detail để sao chép nguyên bản!"
            : "Mã thiếu dấu gạch ngang (-): Mã Overwatch (4-4-5-4-4) và Roblox (5-5-5) từ Microsoft Rewards luôn có dấu '-' ngăn cách các cụm ký tự. Hãy dùng nút Copy trong Order detail để sao chép nguyên bản!"
      };
    }

    return {
      type: "error",
      kind: "invalid",
      text: "Chưa khớp định dạng mã thẻ hoặc đường dẫn chuẩn. Vui lòng đối chiếu lại các bước mô phỏng bên cạnh."
    };
  }

  function evaluateVoucherFormat(rawValue, activeCardId) {
    const trimmed = String(rawValue || "")
      .replace(/[\u200B-\u200D\uFEFF\u2060]/g, "")
      .replace(/\u00A0/g, " ")
      .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, "-")
      .trim();
    if (!trimmed) return null;

    if (
      trimmed.length < 70 &&
      /(còn thu|con thu|online không|online ko|giá bao nhiêu|gia bao nhieu|shop ơi|shop oi)/i.test(trimmed)
    ) {
      return {
        type: "warn",
        text: "Không cần nhắn câu hỏi trước — khi bảng giá hiện Đang thu, bạn chỉ cần gửi thẳng Link hoặc Mã thẻ kèm SĐT (lần đầu) và ảnh QR ngân hàng."
      };
    }

    // Hỗ trợ trường hợp mã PIN có khoảng trắng quanh dấu gạch ngang (VD: "NKLH2 - BPRER - 88W8N")
    const normalizedHyphens = trimmed.replace(/\s*-\s*/g, "-");
    const tokens = normalizedHyphens.split(/[\s,;]+/).filter(Boolean);

    if (tokens.length <= 1) {
      return evaluateSingleVoucherToken(tokens[0] || trimmed, activeCardId);
    }

    const results = tokens.map((tok) => ({ token: tok, res: evaluateSingleVoucherToken(tok, activeCardId) }));
    const firstIssueIdx = results.findIndex((item) => !item.res || item.res.type !== "ok");

    if (firstIssueIdx >= 0) {
      const bad = results[firstIssueIdx];
      const shortTok = bad.token.length > 34 ? `${bad.token.slice(0, 31)}...` : bad.token;
      return {
        type: bad.res ? bad.res.type : "error",
        text: `Mục thứ ${firstIssueIdx + 1} (${shortTok}): ${bad.res ? bad.res.text : "Không hợp lệ."}`
      };
    }

    // Trường hợp dán đúng 1 cặp <Link UrBox> + <Mã UB> trên cùng 1 dòng (từ bảng Excel / Sheet)
    if (
      results.length === 2 &&
      ((results[0].res.kind === "jollibee_urbox" && results[1].res.kind === "jollibee_ub") ||
        (results[0].res.kind === "jollibee_ub" && results[1].res.kind === "jollibee_urbox"))
    ) {
      const ubItem = results.find((r) => r.res.kind === "jollibee_ub");
      return {
        type: "ok",
        text: `Đúng chuẩn cả cặp Link UrBox (32 ký tự .html) và Mã Jollibee ${ubItem.res.denom}! Bạn chỉ cần gửi mã UB, gửi link, hoặc gửi nguyên dòng đều được.`
      };
    }

    return {
      type: "ok",
      text: `Tất cả hợp lệ: Đã kiểm tra ${results.length} mã / đường dẫn đều đúng chuẩn định dạng — sẵn sàng gửi qua Zalo/Facebook!`
    };
  }

  window.__evaluateVoucherFormat = evaluateVoucherFormat;

  function refreshFormatCheckerUI() {
    if (!formatCheckerInput || !formatCheckerResult) return;
    const val = formatCheckerInput.value || "";
    if (formatCheckerClear) {
      formatCheckerClear.hidden = val.length === 0;
    }
    const cards = Array.isArray(config.cards) ? config.cards : [];
    const activeCard = cards[activeCardIndex] || cards[0];
    const verdict = evaluateVoucherFormat(val, activeCard ? activeCard.id : "");
    if (!verdict) {
      formatCheckerResult.hidden = true;
      formatCheckerResult.textContent = "";
      formatCheckerResult.className = "format-checker-result";
      if (formatCheckerHint) formatCheckerHint.hidden = false;
      return;
    }
    if (formatCheckerHint) formatCheckerHint.hidden = true;
    formatCheckerResult.hidden = false;
    formatCheckerResult.className = `format-checker-result is-${verdict.type}`;
    formatCheckerResult.textContent = verdict.text;
  }

  function initFormatCheckerEvents() {
    if (!formatCheckerInput) return;
    formatCheckerInput.addEventListener("paste", (e) => {
      const pasted = e.clipboardData && e.clipboardData.getData("text");
      if (pasted && /[\r\n\t]/.test(pasted)) {
        e.preventDefault();
        formatCheckerInput.value = pasted.replace(/[\r\n\t]+/g, "  ").trim();
        refreshFormatCheckerUI();
      }
    });
    formatCheckerInput.addEventListener("input", refreshFormatCheckerUI);
    if (formatCheckerClear) {
      formatCheckerClear.addEventListener("click", () => {
        formatCheckerInput.value = "";
        refreshFormatCheckerUI();
        formatCheckerInput.focus();
      });
    }
  }

  function renderGuideDetails(card) {
    if (!card) return;
    const canSend = isCardBuying(card);
    const hasOtherBuyingCard = Array.isArray(config.cards) && config.cards.some(isCardBuying);

    sendCardName.textContent = card.name || "";
    sendContactLinks.hidden = !canSend;
    sendUnavailable.hidden = canSend;
    sendUnavailable.textContent = canSend
      ? ""
      : isShopBuying() ? `${card.name || "Thẻ này"} đang tạm ngưng tiếp nhận.` : "Hệ thống đang tạm ngưng nhận mã.";

    if (pausedCardBanner) {
      const showPausedBanner = !canSend && hasOtherBuyingCard;
      pausedCardBanner.hidden = !showPausedBanner;
      if (showPausedBanner && pausedCardBannerTitle) {
        pausedCardBannerTitle.textContent = `${card.name || "Hạng mục này"} hiện đang tạm ngưng thu mua`;
      }
    }

    if (formatCheckerInput) {
      formatCheckerInput.placeholder = getCheckerPlaceholderForCard(card.id);
      if (formatCheckerInput.value) {
        refreshFormatCheckerUI();
      }
    }

    renderSendChecklist(card, false);

    const doNotSend = Array.isArray(card.doNotSend) ? card.doNotSend : [];
    if (dontSendList) {
      dontSendList.innerHTML = doNotSend.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    }
  }

  function getCurrentSceneDuration() {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    const card = cards[activeCardIndex];
    if (!card) return 5600;
    const scenes = getScenesForCard(card);
    if (!scenes.length) return 5600;
    const scene = scenes[activeSceneIndex] || scenes[0];
    return scene.duration || 5600;
  }

  function renderPlayerState(animateEnter, preReadSceneMetrics) {
    clearSceneTimeouts();
    sceneRunId += 1;
    const currentRunId = sceneRunId;

    const cards = Array.isArray(config.cards) ? config.cards : [];
    if (!cards.length) return;
    if (activeCardIndex < 0 || activeCardIndex >= cards.length) {
      activeCardIndex = 0;
    }

    const card = cards[activeCardIndex];
    const scenes = getScenesForCard(card);
    if (!scenes.length) return;

    if (activeSceneIndex < 0 || activeSceneIndex >= scenes.length) {
      activeSceneIndex = 0;
    }
    const scene = scenes[activeSceneIndex];
    const isFinalScene = activeSceneIndex === scenes.length - 1;
    const canSend = isCardBuying(card);

    if (playerCurrentCardTitle) playerCurrentCardTitle.textContent = card.name || "";
    if (stageSceneIndicator) stageSceneIndicator.textContent = `Bước ${activeSceneIndex + 1} / ${scenes.length}`;
    if (stageStepBadge) stageStepBadge.textContent = `BƯỚC ${activeSceneIndex + 1}/${scenes.length}`;
    if (stageWindowTitle) stageWindowTitle.innerHTML = scene.caption;

    renderSceneTabs(card, scenes, preReadSceneMetrics);

    if (animatedStageContent) {
      animatedStageContent.innerHTML = scene.render();
      if (animateEnter && isGuideModalOpen) {
        triggerSmoothEnter(animatedStageContent, 4);
      }
      if (!isModalBlocking && isGuideModalOpen) {
        requestAnimationFrame(() => {
          if (currentRunId !== sceneRunId || isModalBlocking || !isGuideModalOpen) return;
          if (scene.play) scene.play(currentRunId);
        });
      }
    }

    if (stageContextualCta) {
      stageContextualCta.hidden = !isFinalScene;
      if (stageFinalZalo) stageFinalZalo.hidden = !canSend;
      if (stageFinalFb) stageFinalFb.hidden = !canSend;
      if (stageCtaLabelText) {
        stageCtaLabelText.textContent = canSend
          ? "Đã nắm rõ thao tác? Mở kênh chat và gửi thẳng ngay:"
          : `${card.name || "Thẻ này"} đang tạm ngưng thu — Vui lòng xem lại trạng thái trước khi gửi mã.`;
      }
    }
    if (stageChecklistJump) stageChecklistJump.hidden = !isFinalScene;
    if (stageGestureHint) stageGestureHint.hidden = isFinalScene;
  }

  function scrollGuideIntoView() {
    if (!guideModalScrollEl || !isGuideModalOpen) return;
    if (guideModalScrollEl.scrollTop > 120) {
      guideModalScrollEl.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function openGuideModal(cardIdx, options) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    if (!cards.length || !guideModalEl) return;
    const opts = options || {};
    const targetIdx =
      typeof cardIdx === "number" && Number.isFinite(cardIdx)
        ? ((cardIdx % cards.length) + cards.length) % cards.length
        : activeCardIndex;

    hasUserManuallySwitchedCard = true;
    activeCardIndex = targetIdx;
    activeSceneIndex = 0;
    progressPercent = 0;
    isPlaying = !opts.paused;
    syncPlayButtonUI();

    if (priceCardEls.length === cards.length) {
      updateActiveCardSelectionUI(null);
    } else {
      renderPricingCards();
    }

    renderGuideDetails(cards[activeCardIndex]);
    syncActiveGuideShareMeta(true);

    isGuideModalOpen = true;
    guideModalEl.hidden = false;
    document.body.classList.add("guide-modal-open");
    if (guideModalScrollEl) {
      guideModalScrollEl.scrollTop = 0;
    }
    preloadSimulationImages();

    requestAnimationFrame(() => {
      if (!isGuideModalOpen) return;
      syncQuickTabPill(null, true);
      syncCustomerModePill();
      renderPlayerState(true);
      updateProgressBar();
      if (!opts.skipFocus && guideModalCloseBtn && typeof guideModalCloseBtn.focus === "function") {
        guideModalCloseBtn.focus({ preventScroll: true });
      }
    });
  }

  function closeGuideModal(options) {
    if (!isGuideModalOpen || !guideModalEl) return;
    const opts = options || {};
    isGuideModalOpen = false;
    clearSceneTimeouts();
    guideModalEl.hidden = true;
    document.body.classList.remove("guide-modal-open");

    if (isGuideRouteActive) {
      isGuideRouteActive = false;
      document.title = defaultDocumentTitle;
      if (
        typeof window.history?.replaceState === "function" &&
        (window.location.protocol === "http:" || window.location.protocol === "https:") &&
        window.location.pathname !== "/"
      ) {
        window.history.replaceState(null, "", "/");
      }
    }

    if (!opts.skipFocusRestore && lastGuideTriggerEl && typeof lastGuideTriggerEl.focus === "function") {
      lastGuideTriggerEl.focus({ preventScroll: true });
      lastGuideTriggerEl = null;
    }
  }

  function selectCard(cardIdx, scrollToPlayer) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    if (!cards.length) return;
    const nextIdx = ((cardIdx % cards.length) + cards.length) % cards.length;
    const changedCard = nextIdx !== activeCardIndex;

    if (!changedCard && activeSceneIndex === 0) {
      scrollGuideIntoView(Boolean(scrollToPlayer));
      return;
    }

    // Đọc kích thước tab đích trước khi ghi DOM để tránh ép trình duyệt reflow đồng bộ
    const targetQuickBtn = quickTabEls[nextIdx];
    const preReadQuickMetrics =
      targetQuickBtn && targetQuickBtn.offsetWidth > 0
        ? { w: targetQuickBtn.offsetWidth, x: targetQuickBtn.offsetLeft }
        : null;

    hasUserManuallySwitchedCard = true;
    activeCardIndex = nextIdx;
    activeSceneIndex = 0;
    progressPercent = 0;

    if (priceCardEls.length === cards.length) {
      updateActiveCardSelectionUI(preReadQuickMetrics);
    } else {
      renderPricingCards();
    }

    syncActiveGuideShareMeta(true);

    if (changedCard) {
      renderGuideDetails(cards[activeCardIndex]);
      if (sendChecklistItems) triggerSmoothEnter(sendChecklistItems, 3);
    }
    renderPlayerState(true);
    updateProgressBar();

    scrollGuideIntoView(Boolean(scrollToPlayer));
  }

  function setScene(sceneIdx, animateManual) {
    const cards = Array.isArray(config.cards) ? config.cards : [];
    const card = cards[activeCardIndex];
    if (!card) return;
    const scenes = getScenesForCard(card);
    if (!scenes.length) return;
    const nextSceneIdx = ((sceneIdx % scenes.length) + scenes.length) % scenes.length;

    // Đọc vị trí bước đích trước khi thay đổi DOM sân khấu
    const targetSceneBtn = sceneTabEls[nextSceneIdx];
    const preReadSceneMetrics =
      targetSceneBtn && targetSceneBtn.offsetWidth > 0
        ? {
            w: targetSceneBtn.offsetWidth,
            h: targetSceneBtn.offsetHeight,
            x: targetSceneBtn.offsetLeft,
            y: targetSceneBtn.offsetTop
          }
        : null;

    activeSceneIndex = nextSceneIdx;
    progressPercent = 0;
    renderPlayerState(Boolean(animateManual), preReadSceneMetrics);
    updateProgressBar();

    if (animateManual) {
      scrollGuideIntoView(false);
    }
  }

  function updateProgressBar() {
    if (!progressBar) return;
    progressBar.style.width = `${Math.min(100, progressPercent)}%`;
  }

  function startAutoLoop() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (!isGuideModalOpen || !isPlaying || isModalBlocking || isTourActive || document.hidden) return;
      const duration = getCurrentSceneDuration();
      progressPercent += (TICK_MS / duration) * 100;
      if (progressPercent >= 100) {
        setScene(activeSceneIndex + 1);
      } else {
        updateProgressBar();
      }
    }, TICK_MS);
  }

  function isPlayerInViewport() {
    return Boolean(isGuideModalOpen && !isModalBlocking);
  }

  function initPlayerControls() {
    syncPlayButtonUI();

    if (guideModalCloseBtn) {
      guideModalCloseBtn.addEventListener("click", () => closeGuideModal());
    }
    if (guideModalEl) {
      guideModalEl.addEventListener("click", (e) => {
        if (e.target === guideModalEl && !isTourActive) {
          closeGuideModal();
        }
      });
    }
    if (stageChecklistJump) {
      stageChecklistJump.addEventListener("click", (e) => {
        if (sendChecklistEl) {
          e.preventDefault();
          sendChecklistEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
          if (formatCheckerInput) {
            formatCheckerInput.focus({ preventScroll: true });
          }
        }
      });
    }

    if (copyGuideLinkBtn) {
      copyGuideLinkBtn.addEventListener("click", () => {
        const cards = Array.isArray(config.cards) ? config.cards : [];
        const card = cards[activeCardIndex] || cards[0];
        if (!card || !card.id) return;
        const shareUrl = buildShareGuideUrl(card.id);
        copyText(shareUrl, `Đã sao chép link hướng dẫn ${card.name}: ${shareUrl}`);
      });
    }

    window.addEventListener("popstate", () => {
      const cards = Array.isArray(config.cards) ? config.cards : [];
      const resolved = resolveRequestedCard(cards);
      isGuideRouteActive = resolved.matched;
      if (!resolved.matched) {
        document.title = defaultDocumentTitle;
        if (isGuideModalOpen) {
          closeGuideModal({ skipFocusRestore: true });
        }
        return;
      }
      openGuideModal(resolved.index);
    });

    if (prevSceneBtn) {
      prevSceneBtn.addEventListener("click", () => {
        setScene(activeSceneIndex - 1, true);
      });
    }

    if (togglePlayBtn) {
      togglePlayBtn.addEventListener("click", () => {
        isPlaying = !isPlaying;
        syncPlayButtonUI();
      });
    }

    if (nextSceneBtn) {
      nextSceneBtn.addEventListener("click", () => {
        setScene(activeSceneIndex + 1, true);
      });
    }

    if (restartSceneBtn) {
      restartSceneBtn.addEventListener("click", () => {
        isPlaying = true;
        syncPlayButtonUI();
        setScene(0, true);
      });
    }

    // Phím tắt PC trong Pop-up hướng dẫn: Esc đóng, Tab giữ tiêu điểm, ← / → chuyển bước, Space tạm dừng/tiếp tục
    document.addEventListener("keydown", (e) => {
      if (isModalBlocking || isProofLightboxOpen) return;
      if (e.key === "Tab" && isGuideModalOpen && !isTourActive && guideModalEl) {
        const focusables = Array.from(
          guideModalEl.querySelectorAll(
            'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
            return;
          }
          if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
            return;
          }
        }
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && isGuideModalOpen && !isTourActive) {
        e.preventDefault();
        closeGuideModal();
        return;
      }
      const activeEl = document.activeElement;
      if (activeEl) {
        const tag = activeEl.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || activeEl.isContentEditable) {
          return;
        }
        // Để dành phím mũi tên trên lưới thẻ bảng giá cho điều hướng tab
        if (pricingGrid && pricingGrid.contains(activeEl)) {
          return;
        }
      }

      if (!isPlayerInViewport()) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setScene(activeSceneIndex - 1, true);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setScene(activeSceneIndex + 1, true);
      } else if (e.code === "Space" || e.key === " ") {
        const onInteractiveBtn = activeEl && (activeEl.tagName === "BUTTON" || activeEl.tagName === "A");
        if (!onInteractiveBtn && (activeEl === document.body || (playerSectionEl && playerSectionEl.contains(activeEl)))) {
          e.preventDefault();
          isPlaying = !isPlaying;
          syncPlayButtonUI();
        }
      }
    });

    // Vuốt ngang cảm ứng (Touch Swipe) trên màn hình mô phỏng ở điện thoại / tablet
    if (animatedStageContent) {
      let touchStartX = 0;
      let touchStartY = 0;
      let hasTouchStart = false;

      animatedStageContent.addEventListener(
        "touchstart",
        (e) => {
          if (!e.touches || e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          hasTouchStart = true;
        },
        { passive: true }
      );

      animatedStageContent.addEventListener(
        "touchend",
        (e) => {
          if (!hasTouchStart || isModalBlocking || !e.changedTouches || !e.changedTouches.length) return;
          hasTouchStart = false;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            if (dx < 0) {
              setScene(activeSceneIndex + 1, true);
            } else {
              setScene(activeSceneIndex - 1, true);
            }
          }
        },
        { passive: true }
      );
    }

    // Tự động dừng timer khi ẩn tab trình duyệt và khôi phục mượt khi quay lại
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearSceneTimeouts();
        return;
      }
      syncLiveConfig();
      if (isGuideModalOpen && isPlaying && !isModalBlocking) {
        setScene(activeSceneIndex);
      }
    });
  }

  // ============================================================================
  // POP-UP THÔNG BÁO BẮT BUỘC ĐỌC & TÍCH XÁC NHẬN MỖI LẦN MỞ LẠI WEB
  // ============================================================================
  const entryModal = document.getElementById("entry-notice-modal");
  const popupBadgeEl = document.getElementById("popup-notice-badge");
  const popupTitleEl = document.getElementById("popup-notice-title");
  const popupForbiddenWrap = document.getElementById("popup-forbidden-wrap");
  const popupForbiddenChips = document.getElementById("popup-forbidden-chips");
  const popupItemsEl = document.getElementById("popup-notice-items");
  const popupScrollArea = document.getElementById("popup-scroll-area");
  const popupScrollHint = document.getElementById("popup-scroll-hint");
  const popupCheckboxWrap = document.getElementById("popup-checkbox-label-wrap");
  const popupAgreeInput = document.getElementById("popup-agree-input");
  const popupCheckboxText = document.getElementById("popup-checkbox-text");
  const popupConfirmBtn = document.getElementById("popup-confirm-btn");
  const popupConfirmText = document.getElementById("popup-confirm-text");
  let hasDismissedPopupThisLoad = false;

  function renderPopupNoticeContent() {
    if (!entryModal) return;
    const notice = config.popupNotice;
    if (!notice || notice.enabled === false) {
      entryModal.classList.remove("active");
      document.body.classList.remove("modal-locked");
      isModalBlocking = false;
      return;
    }

    if (popupBadgeEl && notice.badge) popupBadgeEl.textContent = notice.badge;
    if (popupTitleEl && notice.title) popupTitleEl.textContent = notice.title;

    if (popupForbiddenWrap && popupForbiddenChips) {
      const fq = Array.isArray(notice.forbiddenQuestions) ? notice.forbiddenQuestions.filter(Boolean) : [];
      if (fq.length > 0) {
        popupForbiddenWrap.style.display = "block";
        popupForbiddenChips.innerHTML = fq
          .map((q) => `<span class="popup-forbidden-chip">${UI_ICONS.ban}<span>"${escapeHtml(q)}"</span></span>`)
          .join("");
      } else {
        popupForbiddenWrap.style.display = "none";
      }
    }

    if (popupItemsEl && Array.isArray(notice.items)) {
      popupItemsEl.innerHTML = notice.items
        .filter(Boolean)
        .map(
          (item, i) => `
          <li>
            <span class="popup-item-num">${i + 1}</span>
            <span>${escapeHtml(item)}</span>
          </li>
        `
        )
        .join("");
    }

    if (popupCheckboxText && notice.checkboxLabel) {
      popupCheckboxText.textContent = notice.checkboxLabel;
    }
    if (popupConfirmText && notice.confirmButtonText) {
      popupConfirmText.textContent = notice.confirmButtonText;
    }

    if (!hasDismissedPopupThisLoad) {
      entryModal.classList.add("active");
      document.body.classList.add("modal-locked");
      isModalBlocking = true;
      requestAnimationFrame(() => {
        checkPopupScrollRequirement();
        if (popupAgreeInput && !popupAgreeInput.disabled) {
          popupAgreeInput.focus({ preventScroll: true });
        } else if (popupScrollArea) {
          popupScrollArea.setAttribute("tabindex", "0");
          popupScrollArea.focus({ preventScroll: true });
        }
      });
    }
  }

  function checkPopupScrollRequirement() {
    if (!popupScrollArea || !popupAgreeInput || !popupCheckboxWrap) return;
    const needsScroll = popupScrollArea.scrollHeight - popupScrollArea.clientHeight > 16;
    const reachedBottom =
      popupScrollArea.scrollTop + popupScrollArea.clientHeight >= popupScrollArea.scrollHeight - 16;

    if (needsScroll && !reachedBottom) {
      popupAgreeInput.disabled = true;
      popupCheckboxWrap.classList.add("is-locked");
      if (popupScrollHint) popupScrollHint.style.display = "block";
    } else {
      popupAgreeInput.disabled = false;
      popupCheckboxWrap.classList.remove("is-locked");
      if (popupScrollHint) popupScrollHint.style.display = "none";
    }
  }

  // ============================================================================
  // SPOTLIGHT TUTORIAL 4 BƯỚC CHO NGƯỜI MỚI TRUY CẬP (CÓ MỞ MẪU BẢNG TÍNH & POP-UP HƯỚNG DẪN)
  // ============================================================================
  const TOUR_STEPS = [
    {
      getTarget: () => pricingGrid || document.getElementById("pricing-section"),
      title: "1. Xem tỷ giá, Rate đ/điểm & Mở hướng dẫn",
      desc: "Kiểm tra trạng thái Đang thu, giá thu và Rate đ/điểm của từng loại thẻ. Nhấn vào nút 'Xem hướng dẫn & Kiểm tra mã' trên thẻ bạn muốn bán để mở cửa sổ hướng dẫn chi tiết."
    },
    {
      getTarget: () => document.getElementById("payout-calc-wrapper"),
      title: "2. Mở bảng tính nhanh tổng tiền & tổng điểm",
      desc: "Nếu bạn gom bán nhiều thẻ cùng lúc, nhấn vào thanh 'Mở bảng tính' rồi bấm dấu [+] ở từng mệnh giá để tính tự động tổng tiền nhận về và tổng điểm cần đổi.",
      autoExpandCalc: true
    },
    {
      getTarget: () => sendChecklistEl || playerSectionEl,
      title: "3. Cửa sổ Mô phỏng từng bước & Kiểm tra mã",
      desc: "Bên trong cửa sổ hướng dẫn có sẵn màn hình làm mẫu từng thao tác lấy mã, danh sách 'Cần gửi gì?' và ô dán thử Link/Mã để bạn tự kiểm tra đúng định dạng trước khi gửi.",
      autoOpenGuidePreview: true
    },
    {
      getTarget: () => document.querySelector(".hero-contact-box"),
      title: "4. Mở Zalo / Facebook gửi thẳng ngay",
      desc: "Khi đã lấy đúng Link/Mã, bấm Mở Zalo hoặc Mở Facebook và gửi thẳng theo thứ tự hướng dẫn — không cần nhắn hỏi trước hay chờ phản hồi mới gửi mã."
    }
  ];

  function hasSeenOnboardingTour() {
    try {
      return window.localStorage.getItem(TOUR_STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function markOnboardingTourSeen() {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch (_) {}
  }

  let tourPositionRaf = 0;
  function updateTourGeometry() {
    if (!isTourActive || !tourSpotlight || !tourPopover) return;
    const step = TOUR_STEPS[activeTourStepIndex];
    const target = step && step.getTarget ? step.getTarget() : null;
    if (!target) return;

    const pad = 7;
    const rect = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const top = Math.max(8, rect.top - pad);
    const left = Math.max(8, rect.left - pad);
    const right = Math.min(vw - 8, rect.right + pad);
    const bottom = Math.min(vh - 8, rect.bottom + pad);
    const width = Math.max(40, right - left);
    const height = Math.max(36, bottom - top);

    tourSpotlight.style.top = `${top}px`;
    tourSpotlight.style.left = `${left}px`;
    tourSpotlight.style.width = `${width}px`;
    tourSpotlight.style.height = `${height}px`;

    const popRect = tourPopover.getBoundingClientRect();
    const popW = popRect.width || Math.min(370, vw - 24);
    const popH = popRect.height || 185;

    let popLeft = left + width / 2 - popW / 2;
    popLeft = Math.max(12, Math.min(vw - popW - 12, popLeft));

    let popTop;
    if (bottom + 14 + popH <= vh - 12) {
      popTop = bottom + 14;
    } else if (top - 14 - popH >= 12) {
      popTop = top - 14 - popH;
    } else {
      popTop = Math.max(12, vh - popH - 16);
    }

    tourPopover.style.left = `${popLeft}px`;
    tourPopover.style.top = `${popTop}px`;
  }

  function scheduleTourGeometrySync() {
    if (!isTourActive || tourPositionRaf) return;
    tourPositionRaf = requestAnimationFrame(() => {
      tourPositionRaf = 0;
      updateTourGeometry();
    });
  }

  function cleanupTourCalcPreview() {
    if (tourCalcExpandTimer) {
      clearTimeout(tourCalcExpandTimer);
      tourCalcExpandTimer = null;
    }
    if (wasCalcAutoOpenedByTour) {
      wasCalcAutoOpenedByTour = false;
      if (calcQuantities.size === 0) {
        setPayoutCalcExpanded(false);
      }
    }
  }

  function cleanupTourGuidePreview() {
    if (wasGuideAutoOpenedByTour) {
      wasGuideAutoOpenedByTour = false;
      closeGuideModal({ skipFocusRestore: true });
    }
  }

  function renderTourStep(stepIdx) {
    if (!tourRoot || !TOUR_STEPS.length) return;
    const nextIdx = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIdx));
    const nextStep = TOUR_STEPS[nextIdx];

    if (!nextStep.autoExpandCalc) {
      cleanupTourCalcPreview();
    } else if (tourCalcExpandTimer) {
      clearTimeout(tourCalcExpandTimer);
      tourCalcExpandTimer = null;
    }

    if (!nextStep.autoOpenGuidePreview) {
      cleanupTourGuidePreview();
    } else if (!isGuideModalOpen) {
      wasGuideAutoOpenedByTour = true;
      openGuideModal(activeCardIndex, { skipFocus: true, paused: true });
    }

    activeTourStepIndex = nextIdx;
    const isLast = activeTourStepIndex === TOUR_STEPS.length - 1;

    if (tourStepCounter) {
      tourStepCounter.textContent = `Khu vực ${activeTourStepIndex + 1} / ${TOUR_STEPS.length}`;
    }
    if (tourStepTitle) tourStepTitle.textContent = nextStep.title;
    if (tourStepDesc) tourStepDesc.textContent = nextStep.desc;
    if (tourPrevBtn) tourPrevBtn.hidden = activeTourStepIndex === 0;
    if (tourNextBtn) tourNextBtn.textContent = isLast ? "Hoàn tất ✓" : "Tiếp theo →";

    if (tourDots) {
      tourDots.innerHTML = TOUR_STEPS.map(
        (_, i) => `<span class="tour-dot ${i === activeTourStepIndex ? "active" : ""}"></span>`
      ).join("");
    }

    if (nextStep.autoExpandCalc && payoutCalcBody && payoutCalcBody.hidden) {
      wasCalcAutoOpenedByTour = true;
      tourCalcExpandTimer = setTimeout(() => {
        tourCalcExpandTimer = null;
        if (!isTourActive || TOUR_STEPS[activeTourStepIndex] !== nextStep) return;
        setPayoutCalcExpanded(true);
        updateTourGeometry();
        setTimeout(scheduleTourGeometrySync, 220);
      }, 320);
    }

    const target = nextStep.getTarget ? nextStep.getTarget() : null;
    if (target && !nextStep.autoOpenGuidePreview) {
      const rect = target.getBoundingClientRect();
      const tallTarget = rect.height > window.innerHeight * 0.68;
      if (rect.top < 56 || rect.bottom > window.innerHeight - 24) {
        target.scrollIntoView({ behavior: "smooth", block: tallTarget ? "start" : "center" });
      }
    }

    updateTourGeometry();
    setTimeout(scheduleTourGeometrySync, 280);
  }

  function startOnboardingTour() {
    if (!tourRoot || isModalBlocking) return;
    if (isGuideModalOpen) {
      closeGuideModal({ skipFocusRestore: true });
    }
    markOnboardingTourSeen();
    isTourActive = true;
    tourRoot.hidden = false;
    renderTourStep(0);
    requestAnimationFrame(() => {
      if (tourNextBtn) tourNextBtn.focus({ preventScroll: true });
    });
  }

  function closeOnboardingTour() {
    if (!tourRoot || !isTourActive) return;
    cleanupTourCalcPreview();
    cleanupTourGuidePreview();
    isTourActive = false;
    tourRoot.hidden = true;
    markOnboardingTourSeen();
  }

  function syncDynamicSectionKickers(hasProofs) {
    const kProofs = document.getElementById("kicker-proofs");
    const kFaq = document.getElementById("kicker-faq");
    const kTool = document.getElementById("kicker-tool");
    if (hasProofs) {
      if (kProofs) kProofs.textContent = "02 / Bằng chứng thanh toán thực tế";
      if (kFaq) kFaq.textContent = "03 / Giải đáp nhanh";
      if (kTool) kTool.textContent = "04 / Công cụ miễn phí cho khách hàng";
    } else {
      if (kFaq) kFaq.textContent = "02 / Giải đáp nhanh";
      if (kTool) kTool.textContent = "03 / Công cụ miễn phí cho khách hàng";
    }
  }

  function renderProofLightboxView() {
    if (!proofLightboxModal || !publicProofItems.length) return;
    const item = publicProofItems[activeProofLightboxIndex];
    if (!item) return;
    if (proofLightboxImg) {
      proofLightboxImg.src = item.url;
    }
    const denom =
      activeProofCategory === "all"
        ? Math.max(publicProofsDisplayTotal, publicProofsTotalItems, publicProofItems.length)
        : Math.max(publicProofsFilteredTotal, publicProofItems.length);
    const brandInfo = PROOF_BRAND_META[item.category];
    const prefix = brandInfo ? `${brandInfo.full} • ` : "";
    if (proofLightboxCounter) {
      proofLightboxCounter.textContent = `${prefix}Giao dịch #${vndNumberFormatter.format(activeProofLightboxIndex + 1)} / ${vndNumberFormatter.format(denom)}`;
    }
    if (proofLightboxPrev) {
      proofLightboxPrev.disabled = activeProofLightboxIndex <= 0;
    }
    if (proofLightboxNext) {
      proofLightboxNext.disabled =
        activeProofLightboxIndex >= publicProofItems.length - 1 && !publicProofsHasMore;
    }
    // Tự tải sẵn trang kế tiếp nếu người xem đang bấm gần tới cuối danh sách hiện tại
    if (
      activeProofLightboxIndex >= publicProofItems.length - 3 &&
      publicProofsHasMore &&
      !isPublicProofsLoading
    ) {
      loadPublicProofsPage(publicProofsPage + 1);
    }
  }

  function openProofLightbox(idx) {
    if (!proofLightboxModal || isModalBlocking || !publicProofItems.length) return;
    activeProofLightboxIndex = Math.max(0, Math.min(publicProofItems.length - 1, idx));
    isProofLightboxOpen = true;
    proofLightboxModal.hidden = false;
    renderProofLightboxView();
    if (proofLightboxClose && typeof proofLightboxClose.focus === "function") {
      proofLightboxClose.focus({ preventScroll: true });
    }
  }

  function closeProofLightbox() {
    if (!proofLightboxModal || !isProofLightboxOpen) return;
    isProofLightboxOpen = false;
    proofLightboxModal.hidden = true;
    if (proofLightboxImg) proofLightboxImg.src = "";
  }

  async function stepProofLightbox(delta) {
    if (!isProofLightboxOpen) return;
    const targetIdx = activeProofLightboxIndex + delta;
    if (targetIdx < 0) return;
    if (targetIdx >= publicProofItems.length) {
      if (publicProofsHasMore) {
        await loadPublicProofsPage(publicProofsPage + 1);
      }
      if (targetIdx >= publicProofItems.length) return;
    }
    activeProofLightboxIndex = targetIdx;
    renderProofLightboxView();
  }

  function appendPublicProofCards(newItems, startIndex) {
    if (!proofsTrackEl || typeof document.createElement !== "function") return;
    newItems.forEach((item, offset) => {
      const globalIdx = startIndex + offset;
      const brand = PROOF_BRAND_META[item.category];
      const brandPillHtml = brand
        ? `<span class="proof-shot-brand-pill"><img src="${escapeHtml(brand.logo)}" alt="" width="14" height="14" decoding="async" /><span>${escapeHtml(brand.short)}</span></span>`
        : "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "proof-shot-card";
      btn.setAttribute("role", "listitem");
      btn.setAttribute("aria-label", `Phóng to bằng chứng giao dịch #${globalIdx + 1}`);
      btn.innerHTML = `
        <img src="${escapeHtml(item.url)}" width="${Number(item.width) || 473}" height="${Number(item.height) || 1024}" alt="Bằng chứng giao dịch thanh toán #${globalIdx + 1}" loading="lazy" decoding="async" />
        ${brandPillHtml}
        <span class="proof-shot-overlay">
          <span class="proof-shot-tag">
            <span class="proof-shot-tag-dot"></span>
            <span>Bill #${vndNumberFormatter.format(globalIdx + 1)}</span>
          </span>
          <span class="proof-shot-zoom" aria-hidden="true">
            <svg class="ui-icon ui-icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          </span>
        </span>
      `;
      btn.addEventListener("click", () => {
        openProofLightbox(globalIdx);
      });
      if (typeof proofsTrackEl.appendChild === "function") {
        proofsTrackEl.appendChild(btn);
      }
    });
  }

  function syncProofCategoryTabsUI() {
    if (!proofsCategoryTabsEl || typeof proofsCategoryTabsEl.querySelectorAll !== "function") return;
    const countEls = proofsCategoryTabsEl.querySelectorAll("[data-proof-cat-count]");
    if (countEls && typeof countEls.forEach === "function") {
      countEls.forEach((el) => {
        if (!el || typeof el.getAttribute !== "function") return;
        const key = el.getAttribute("data-proof-cat-count") || "all";
        const val =
          key === "all"
            ? publicProofsTotalItems
            : Number(publicProofCategoryCounts[key]) || 0;
        el.textContent = vndNumberFormatter.format(val);
      });
    }
    const tabEls = proofsCategoryTabsEl.querySelectorAll("[data-proof-cat]");
    if (tabEls && typeof tabEls.forEach === "function") {
      tabEls.forEach((btn) => {
        if (!btn || typeof btn.getAttribute !== "function") return;
        const isAct = btn.getAttribute("data-proof-cat") === activeProofCategory;
        btn.classList.toggle("active", isAct);
        btn.setAttribute("aria-selected", isAct ? "true" : "false");
      });
    }
  }

  function syncProofsCountersAndFooter() {
    const hasGlobalAny = publicProofsTotalItems > 0;
    const hasTabItems = publicProofItems.length > 0;

    if (proofsSectionEl) {
      proofsSectionEl.hidden = !hasGlobalAny;
    }
    syncDynamicSectionKickers(hasGlobalAny);
    syncProofCategoryTabsUI();

    const badgeTotal = Math.max(publicProofsDisplayTotal, publicProofsTotalItems);
    if (heroProofsPill) {
      heroProofsPill.hidden = !hasGlobalAny;
    }
    if (heroProofsCount && hasGlobalAny) {
      heroProofsCount.textContent = vndNumberFormatter.format(badgeTotal);
    }
    if (proofsTotalCountEl && hasGlobalAny) {
      proofsTotalCountEl.textContent = vndNumberFormatter.format(badgeTotal);
    }

    if (proofsZoneEmptyEl) {
      const showZoneEmpty = hasGlobalAny && !hasTabItems && activeProofCategory !== "all";
      proofsZoneEmptyEl.hidden = !showZoneEmpty;
      if (showZoneEmpty && proofsZoneEmptyText) {
        const meta = PROOF_BRAND_META[activeProofCategory];
        const name = meta ? meta.full : activeProofCategory;
        proofsZoneEmptyText.textContent = `Hiện mục ${name} chưa tách ảnh riêng — bạn có thể xem đầy đủ tại tab Tất cả.`;
      }
    }
    if (proofsTrackEl) {
      proofsTrackEl.hidden = !hasTabItems;
    }

    const activeTotal =
      activeProofCategory === "all" ? publicProofsTotalItems : publicProofsFilteredTotal;

    if (proofsFooterBar) {
      proofsFooterBar.hidden = !hasTabItems || (activeTotal <= 12 && !publicProofsHasMore);
    }
    if (proofsLoadedStatus) {
      const zoneTitle = PROOF_BRAND_META[activeProofCategory]
        ? ` (${PROOF_BRAND_META[activeProofCategory].full})`
        : "";
      proofsLoadedStatus.textContent = `Đang hiển thị ${vndNumberFormatter.format(publicProofItems.length)} / ${vndNumberFormatter.format(activeTotal)} ảnh${zoneTitle}`;
    }
    if (proofsLoadMoreBtn) {
      proofsLoadMoreBtn.hidden = !publicProofsHasMore;
      const remain = Math.max(0, activeTotal - publicProofItems.length);
      const labelSpan = proofsLoadMoreBtn.querySelector && proofsLoadMoreBtn.querySelector("span");
      if (labelSpan && remain > 0) {
        labelSpan.textContent = `Tải thêm giao dịch cũ hơn (+${vndNumberFormatter.format(remain)} ảnh)`;
      }
    }
  }

  async function loadPublicProofsPage(page, targetCategory) {
    if (typeof fetch !== "function") return;
    const cat = targetCategory !== undefined ? targetCategory : activeProofCategory;
    if (page > 1 && isPublicProofsLoading) return;

    const reqId = ++proofFetchRequestId;
    activeProofCategory = cat;
    isPublicProofsLoading = true;
    if (proofsLoadMoreBtn) proofsLoadMoreBtn.disabled = true;

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;

    try {
      const resp = await fetch(
        `/api/proofs?page=${page}&limit=12&category=${encodeURIComponent(cat)}`,
        {
          cache: "no-store",
          signal: controller ? controller.signal : undefined
        }
      );
      if (!resp.ok || reqId !== proofFetchRequestId) return;
      const json = await resp.json();
      if (!json || !json.ok || !Array.isArray(json.items) || reqId !== proofFetchRequestId) return;

      publicProofsPage = page;
      publicProofsTotalItems = Number(json.totalItems) || 0;
      publicProofsFilteredTotal =
        json.filteredTotal !== undefined
          ? Number(json.filteredTotal) || 0
          : publicProofsTotalItems;
      publicProofsDisplayTotal = Number(json.displayTotal) || publicProofsTotalItems;
      if (json.categoryCounts && typeof json.categoryCounts === "object") {
        publicProofCategoryCounts = json.categoryCounts;
      }
      publicProofsHasMore = Boolean(json.hasMore);

      if (page === 1 && proofsTrackEl) {
        proofsTrackEl.innerHTML = "";
        if (typeof proofsTrackEl.scrollTo === "function") {
          proofsTrackEl.scrollTo({ left: 0 });
        } else {
          proofsTrackEl.scrollLeft = 0;
        }
        publicProofItems = [];
      }

      const startIdx = publicProofItems.length;
      publicProofItems = publicProofItems.concat(json.items);
      appendPublicProofCards(json.items, startIdx);
      syncProofsCountersAndFooter();
      if (page === 1 && publicProofItems.length > 0 && proofsTrackEl) {
        triggerSmoothEnter(proofsTrackEl, 3);
      }
      if (isProofLightboxOpen) {
        renderProofLightboxView();
      }
    } catch (_) {
      // Giữ nguyên giao diện nếu chạy file tĩnh không có server
    } finally {
      if (timer) clearTimeout(timer);
      if (reqId === proofFetchRequestId) {
        if (proofsLoadMoreBtn) proofsLoadMoreBtn.disabled = false;
        isPublicProofsLoading = false;
      }
    }
  }

  function initProofsShowcaseEvents() {
    if (proofsCategoryTabsEl && typeof proofsCategoryTabsEl.querySelectorAll === "function") {
      const tabs = proofsCategoryTabsEl.querySelectorAll("[data-proof-cat]");
      if (tabs && typeof tabs.forEach === "function") {
        tabs.forEach((btn) => {
          if (!btn || typeof btn.addEventListener !== "function") return;
          btn.addEventListener("click", () => {
            const cat = (btn.getAttribute && btn.getAttribute("data-proof-cat")) || "all";
            if (cat === activeProofCategory) return;
            activeProofCategory = cat;
            syncProofCategoryTabsUI();
            loadPublicProofsPage(1, cat);
          });
        });
      }
    }

    if (proofsZoneBackAllBtn) {
      proofsZoneBackAllBtn.addEventListener("click", () => {
        activeProofCategory = "all";
        syncProofCategoryTabsUI();
        loadPublicProofsPage(1, "all");
      });
    }

    if (heroProofsPill) {
      heroProofsPill.addEventListener("click", (e) => {
        if (proofsSectionEl && !proofsSectionEl.hidden) {
          e.preventDefault();
          proofsSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }

    if (proofsPrevBtn && proofsTrackEl) {
      proofsPrevBtn.addEventListener("click", () => {
        if (typeof proofsTrackEl.scrollBy === "function") {
          proofsTrackEl.scrollBy({ left: -460, behavior: "smooth" });
        }
      });
    }
    if (proofsNextBtn && proofsTrackEl) {
      proofsNextBtn.addEventListener("click", () => {
        if (typeof proofsTrackEl.scrollBy === "function") {
          proofsTrackEl.scrollBy({ left: 460, behavior: "smooth" });
        }
      });
    }

    if (proofsTrackEl) {
      proofsTrackEl.addEventListener(
        "scroll",
        () => {
          if (isProofsGridMode || !publicProofsHasMore || isPublicProofsLoading) return;
          const remainRight =
            (proofsTrackEl.scrollWidth || 0) -
            (proofsTrackEl.scrollLeft || 0) -
            (proofsTrackEl.clientWidth || 0);
          if (remainRight < 260) {
            loadPublicProofsPage(publicProofsPage + 1);
          }
        },
        { passive: true }
      );
    }

    if (proofsToggleGridBtn && proofsTrackEl) {
      proofsToggleGridBtn.addEventListener("click", () => {
        isProofsGridMode = !isProofsGridMode;
        proofsTrackEl.classList.toggle("is-grid-mode", isProofsGridMode);
        if (proofsToggleGridLabel) {
          proofsToggleGridLabel.textContent = isProofsGridMode ? "Thu gọn trượt ngang" : "Mở dạng lưới";
        }
        if (proofsPrevBtn) proofsPrevBtn.hidden = isProofsGridMode;
        if (proofsNextBtn) proofsNextBtn.hidden = isProofsGridMode;
      });
    }

    if (proofsLoadMoreBtn) {
      proofsLoadMoreBtn.addEventListener("click", () => {
        if (publicProofsHasMore && !isPublicProofsLoading) {
          loadPublicProofsPage(publicProofsPage + 1);
        }
      });
    }

    if (proofLightboxClose) {
      proofLightboxClose.addEventListener("click", closeProofLightbox);
    }
    if (proofLightboxPrev) {
      proofLightboxPrev.addEventListener("click", () => stepProofLightbox(-1));
    }
    if (proofLightboxNext) {
      proofLightboxNext.addEventListener("click", () => stepProofLightbox(1));
    }
    if (proofLightboxStage) {
      proofLightboxStage.addEventListener("click", (e) => {
        if (e.target === proofLightboxStage) {
          closeProofLightbox();
        }
      });

      let lbTouchX = 0;
      let lbTouchY = 0;
      proofLightboxStage.addEventListener(
        "touchstart",
        (e) => {
          if (!e.touches || !e.touches.length) return;
          lbTouchX = e.touches[0].clientX;
          lbTouchY = e.touches[0].clientY;
        },
        { passive: true }
      );
      proofLightboxStage.addEventListener(
        "touchend",
        (e) => {
          if (!e.changedTouches || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - lbTouchX;
          const dy = e.changedTouches[0].clientY - lbTouchY;
          if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            stepProofLightbox(dx < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
    }

    document.addEventListener("keydown", (e) => {
      if (!isProofLightboxOpen || isModalBlocking) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeProofLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepProofLightbox(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepProofLightbox(1);
      }
    });
  }

  function initFaqAccordionEvents() {
    const faqListEl = document.getElementById("faq-list");
    if (!faqListEl || typeof faqListEl.querySelectorAll !== "function") return;
    const triggers = faqListEl.querySelectorAll(".faq-trigger");
    if (!triggers || typeof triggers.forEach !== "function") return;
    triggers.forEach((btn) => {
      if (!btn || typeof btn.addEventListener !== "function") return;
      btn.addEventListener("click", () => {
        const panelId = btn.getAttribute && btn.getAttribute("aria-controls");
        const panel = panelId ? document.getElementById(panelId) : null;
        if (!panel) return;
        const willOpen = Boolean(panel.hidden);
        panel.hidden = !willOpen;
        btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
        const item = btn.closest ? btn.closest(".faq-item") : btn.parentElement;
        if (item && item.classList) {
          item.classList.toggle("is-open", willOpen);
        }
        if (willOpen) {
          triggerSmoothEnter(panel, 3);
        }
      });
    });
  }

  function initOnboardingTourEvents() {
    if (!tourRoot) return;
    if (startTourBtn) {
      startTourBtn.addEventListener("click", () => {
        if (isModalBlocking) return;
        startOnboardingTour();
      });
    }
    if (tourSkipBtn) {
      tourSkipBtn.addEventListener("click", closeOnboardingTour);
    }
    if (tourBackdrop) {
      tourBackdrop.addEventListener("click", closeOnboardingTour);
    }
    if (tourPrevBtn) {
      tourPrevBtn.addEventListener("click", () => {
        if (activeTourStepIndex > 0) {
          renderTourStep(activeTourStepIndex - 1);
        }
      });
    }
    if (tourNextBtn) {
      tourNextBtn.addEventListener("click", () => {
        if (activeTourStepIndex < TOUR_STEPS.length - 1) {
          renderTourStep(activeTourStepIndex + 1);
        } else {
          closeOnboardingTour();
        }
      });
    }

    window.addEventListener("scroll", scheduleTourGeometrySync, { passive: true });
    window.addEventListener("resize", scheduleTourGeometrySync, { passive: true });

    document.addEventListener("keydown", (e) => {
      if (!isTourActive || isModalBlocking) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeOnboardingTour();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (activeTourStepIndex < TOUR_STEPS.length - 1) {
          renderTourStep(activeTourStepIndex + 1);
        } else {
          closeOnboardingTour();
        }
      } else if (e.key === "ArrowLeft" && activeTourStepIndex > 0) {
        e.preventDefault();
        renderTourStep(activeTourStepIndex - 1);
      }
    });
  }

  function initEntryPopupEvents() {
    if (!entryModal || !popupAgreeInput || !popupConfirmBtn) return;

    // Reset mỗi lần tải lại web để khách luôn đọc kỹ và tích xác nhận lại
    popupAgreeInput.checked = false;
    popupConfirmBtn.disabled = true;

    if (popupScrollArea) {
      popupScrollArea.addEventListener("scroll", checkPopupScrollRequirement, { passive: true });
    }
    window.addEventListener("resize", checkPopupScrollRequirement, { passive: true });

    popupAgreeInput.addEventListener("change", () => {
      popupConfirmBtn.disabled = !popupAgreeInput.checked;
    });

    // Bẫy tiêu điểm bàn phím (Focus Trap) bên trong Modal bắt buộc theo chuẩn WCAG
    document.addEventListener("keydown", (e) => {
      if (!isModalBlocking || e.key !== "Tab") return;
      const focusables = Array.from(
        entryModal.querySelectorAll('input:not(:disabled), button:not(:disabled), [tabindex="0"]')
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    popupConfirmBtn.addEventListener("click", () => {
      if (!popupAgreeInput.checked) return;
      hasDismissedPopupThisLoad = true;
      isModalBlocking = false;
      entryModal.classList.remove("active");
      document.body.classList.remove("modal-locked");
      preloadSimulationImages();
      requestAnimationFrame(() => {
        if (shouldAutoScrollToTool && rewardToolSectionEl) {
          shouldAutoScrollToTool = false;
          rewardToolSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
          const repoBtn = document.getElementById("tool-github-repo-btn");
          if (repoBtn && !isRewardToolLocked()) repoBtn.focus({ preventScroll: true });
        } else if (shouldAutoScrollToProofs && proofsSectionEl && !proofsSectionEl.hidden) {
          shouldAutoScrollToProofs = false;
          proofsSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (shouldAutoScrollToGuide && guideModalEl) {
          shouldAutoScrollToGuide = false;
          openGuideModal(activeCardIndex);
        } else if (!hasSeenOnboardingTour()) {
          setTimeout(() => {
            startOnboardingTour();
          }, 180);
        } else {
          const activeCardBtn = pricingGrid && pricingGrid.querySelector(".price-card.active");
          if (activeCardBtn) activeCardBtn.focus({ preventScroll: true });
        }
      });
    });
  }

  // Đồng bộ cấu hình mới nhất từ /api/config (có AbortController 4s, không reset tiến trình bước khách đang xem)
  async function syncLiveConfig() {
    if (isConfigSyncing) return;
    isConfigSyncing = true;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), 4000) : null;
    try {
      const resp = await fetch("/api/config", {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!resp.ok) return;
      const payload = await resp.json();
      if (payload && payload.ok && payload.data && payload.source !== "local-fallback") {
        if (JSON.stringify(payload.data) === JSON.stringify(config)) {
          return;
        }
        config = payload.data;
        window.SITE_CONFIG = config;
        const cards = Array.isArray(config.cards) ? config.cards : [];
        if (!hasUserManuallySwitchedCard && initialRequestedCardId) {
          const pinnedIdx = cards.findIndex((c) => normalizeCardSlug(c && c.id) === normalizeCardSlug(initialRequestedCardId));
          if (pinnedIdx >= 0) {
            activeCardIndex = pinnedIdx;
          }
        }
        initGlobalInfo(true);
        renderPricingCards();
        renderPayoutCalculator();
        const activeCard = cards[activeCardIndex] || cards[0];
        if (activeCard) {
          if (playerCurrentCardTitle) playerCurrentCardTitle.textContent = activeCard.name || "";
          renderGuideDetails(activeCard);
          syncActiveGuideShareMeta(false);
        }
        if (!hasDismissedPopupThisLoad) {
          renderPopupNoticeContent();
        }
      }
    } catch (_) {
      // Nếu chạy file tĩnh trực tiếp hoặc mạng chậm quá 4s thì giữ nguyên window.SITE_CONFIG
    } finally {
      if (abortTimer) clearTimeout(abortTimer);
      isConfigSyncing = false;
    }
  }

  // Khởi chạy: đọc link hướng dẫn riêng (VD: /roblox hoặc ?card=roblox) trước khi render
  const initialRoute = resolveRequestedCard(config.cards || []);
  activeCardIndex = initialRoute.index;
  isGuideRouteActive = initialRoute.matched;
  shouldAutoScrollToGuide = initialRoute.matched;
  shouldAutoScrollToTool = checkInitialToolRoute();
  shouldAutoScrollToProofs = checkInitialProofsRoute();
  initialRequestedCardId = initialRoute.matched ? initialRoute.cardId : "";
  if (
    initialRoute.hadUnknownSlug &&
    typeof window.history?.replaceState === "function" &&
    (window.location.protocol === "http:" || window.location.protocol === "https:")
  ) {
    window.history.replaceState(null, "", "/");
  }

  isModalBlocking = Boolean(config.popupNotice && config.popupNotice.enabled !== false);
  initEntryPopupEvents();
  renderPopupNoticeContent();
  initGlobalInfo(false);
  renderPricingCards();
  renderPayoutCalculator();
  initPayoutCalculatorEvents();
  initFormatCheckerEvents();
  initFaqAccordionEvents();
  initProofsShowcaseEvents();
  initOnboardingTourEvents();
  renderGuideDetails(config.cards?.[activeCardIndex]);
  syncActiveGuideShareMeta(false);
  sendCustomerMode.addEventListener("change", () => {
    syncCustomerModePill();
    const card = config.cards?.[activeCardIndex];
    if (card) renderSendChecklist(card, false);
    if (sendChecklistItems) triggerSmoothEnter(sendChecklistItems, 3);
  });
  renderPlayerState();
  initPlayerControls();
  startAutoLoop();
  if (!isModalBlocking) {
    preloadSimulationImages();
    if (shouldAutoScrollToTool && rewardToolSectionEl) {
      shouldAutoScrollToTool = false;
      requestAnimationFrame(() => {
        rewardToolSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else if (shouldAutoScrollToProofs && proofsSectionEl && !proofsSectionEl.hidden) {
      shouldAutoScrollToProofs = false;
      requestAnimationFrame(() => {
        proofsSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else if (shouldAutoScrollToGuide && guideModalEl) {
      shouldAutoScrollToGuide = false;
      requestAnimationFrame(() => {
        openGuideModal(activeCardIndex);
      });
    }
  }
  syncLiveConfig();
  loadPublicProofsPage(1);
})();
