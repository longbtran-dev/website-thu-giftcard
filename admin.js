(function () {
  window.addEventListener(
    "keydown",
    (e) => {
      const key = String(e.key || "");
      const code = String(e.code || "");
      if (
        key === "F12" ||
        code === "F12" ||
        e.keyCode === 123 ||
        (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && /^(I|J|C|K)$/i.test(key)) ||
        (e.metaKey && e.altKey && /^(I|J|C|K|U)$/i.test(key)) ||
        ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^(U|S)$/i.test(key))
      ) {
        e.preventDefault();
        if (typeof e.stopPropagation === "function") e.stopPropagation();
      }
    },
    { capture: true }
  );

  document.addEventListener(
    "contextmenu",
    (e) => {
      const tag = e.target && e.target.tagName ? String(e.target.tagName).toUpperCase() : "";
      if (tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
      }
    },
    { capture: true }
  );

  let adminPassword = "";
  let adminSessionToken = "";
  let adminCurrentSessionId = "";
  let adminActiveSessions = [];
  let adminLoginHistory = [];
  let activeHistoryFilter = "all";
  let isSecurityBusy = false;
  let siteData = null;
  let configRevision = null;
  let saveDisabledReason = "";
  let isDirty = false;
  let editVersion = 0;
  let toastTimerId = null;
  const ADMIN_TOKEN_KEY = "giftcard_admin_token_v1";
  const ADMIN_SESSION_KEY = "giftcard_admin_session_pwd_v1";
  const adminVndFormatter = new Intl.NumberFormat("vi-VN");
  const adminVnTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false
  });
  const adminRateFormatter = new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function formatAdminVnd(amount) {
    return `${adminVndFormatter.format(Math.max(0, Math.round(amount || 0)))}đ`;
  }

  function parseAdminPoints(rawVal) {
    if (typeof rawVal === "number") {
      return Number.isFinite(rawVal) && rawVal > 0 ? Math.round(rawVal) : null;
    }
    const trimmed = String(rawVal ?? "").trim();
    if (!trimmed) return null;
    const kMatch = trimmed.match(/^(\d{1,5})(?:[.,](\d{1,3}))?\s*k(?:pts|điểm|diem)?$/i);
    if (kMatch) {
      const whole = Number(kMatch[1]);
      const fracStr = kMatch[2] || "";
      const frac = fracStr ? Number(fracStr) / Math.pow(10, fracStr.length) : 0;
      const total = Math.round((whole + frac) * 1000);
      return total > 0 ? total : null;
    }
    const digits = trimmed.replace(/[^\d]/g, "");
    if (!digits) return null;
    const num = Number(digits);
    return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
  }

  function formatAdminPointsInput(rawVal) {
    const pts = parseAdminPoints(rawVal);
    return pts ? adminVndFormatter.format(pts) : "";
  }

  function computeAdminRateInfo(buyPriceStr, rawPoints) {
    const vnd = parseAdminPriceToVnd(buyPriceStr);
    const pts = parseAdminPoints(rawPoints);
    if (!vnd || !pts) {
      return { hasRate: false, text: "Rate: —" };
    }
    return {
      hasRate: true,
      text: `Rate: ${adminRateFormatter.format(vnd / pts)}đ/điểm`
    };
  }

  function parseAdminPriceToVnd(rawStr) {
    const trimmed = String(rawStr ?? "").trim();
    if (!trimmed) return null;
    const kMatch = trimmed.match(/^(\d{1,5})(?:[.,](\d{1,2}))?\s*k(?:đ|d|vnd|vnđ|₫)?$/i);
    if (kMatch) {
      const whole = Number(kMatch[1]);
      const fracStr = kMatch[2] || "";
      const frac = fracStr ? Number(fracStr) / Math.pow(10, fracStr.length) : 0;
      const total = Math.round((whole + frac) * 1000);
      return total > 0 ? total : null;
    }
    if (/^[\d.,\s]+(?:đ|d|vnd|vnđ|₫)?$/i.test(trimmed)) {
      const digits = trimmed.replace(/[^\d]/g, "");
      if (!digits) return null;
      const num = Number(digits);
      if (!Number.isFinite(num) || num <= 0) return null;
      return num >= 1000 ? num : null;
    }
    return null;
  }

  function normalizeAdminVndPrice(rawStr) {
    const trimmed = String(rawStr ?? "").trim();
    if (!trimmed) return "";
    const parsed = parseAdminPriceToVnd(trimmed);
    return parsed !== null ? formatAdminVnd(parsed) : trimmed;
  }

  function getSavedPersistentToken() {
    try {
      return window.localStorage ? window.localStorage.getItem(ADMIN_TOKEN_KEY) || "" : "";
    } catch (_) {
      return "";
    }
  }

  function setSavedPersistentToken(token) {
    try {
      if (!window.localStorage) return;
      if (token) window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
      else window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch (_) {}
  }

  function getSavedSessionPassword() {
    try {
      return window.sessionStorage ? window.sessionStorage.getItem(ADMIN_SESSION_KEY) || "" : "";
    } catch (_) {
      return "";
    }
  }

  function setSavedSessionPassword(pwd) {
    try {
      if (!window.sessionStorage) return;
      if (pwd) window.sessionStorage.setItem(ADMIN_SESSION_KEY, pwd);
      else window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (_) {}
  }

  function isAdminAuthenticated() {
    return Boolean(adminSessionToken || adminPassword);
  }

  function buildAdminAuthFields() {
    if (adminSessionToken) {
      return { sessionToken: adminSessionToken };
    }
    return { password: adminPassword };
  }

  async function collectClientDeviceMeta() {
    const nav = (typeof navigator !== "undefined" && navigator) || window.navigator || {};
    const scr = (typeof screen !== "undefined" && screen) || window.screen || {};
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (_) {}

    const meta = {
      platform: String((nav.userAgentData && nav.userAgentData.platform) || nav.platform || ""),
      platformVersion: "",
      architecture: "",
      bitness: "",
      model: "",
      screen: scr.width && scr.height ? `${scr.width}x${scr.height}` : "",
      pixelRatio: Number(window.devicePixelRatio) || 1,
      cpuCores: Number(nav.hardwareConcurrency) || 0,
      memoryGb: Number(nav.deviceMemory) || 0,
      touchPoints: Number(nav.maxTouchPoints) || 0,
      timezone: tz,
      language: String(nav.language || "")
    };

    if (nav.userAgentData && typeof nav.userAgentData.getHighEntropyValues === "function") {
      try {
        const hi = await Promise.race([
          nav.userAgentData.getHighEntropyValues([
            "platform",
            "platformVersion",
            "architecture",
            "bitness",
            "model"
          ]),
          new Promise((resolve) => setTimeout(() => resolve(null), 350))
        ]);
        if (hi && typeof hi === "object") {
          if (hi.platform) meta.platform = String(hi.platform);
          if (hi.platformVersion) meta.platformVersion = String(hi.platformVersion);
          if (hi.architecture) meta.architecture = String(hi.architecture);
          if (hi.bitness) meta.bitness = String(hi.bitness);
          if (hi.model) meta.model = String(hi.model);
        }
      } catch (_) {}
    }

    return meta;
  }

  window.__adminPriceTools = {
    formatAdminVnd,
    parseAdminPriceToVnd,
    normalizeAdminVndPrice,
    parseAdminPoints,
    formatAdminPointsInput,
    computeAdminRateInfo,
    ADMIN_TOKEN_KEY,
    ADMIN_SESSION_KEY
  };

  const loginScreen = document.getElementById("login-screen");
  const loginForm = document.getElementById("login-form");
  const passwordInput = document.getElementById("admin-password-input");
  const loginError = document.getElementById("login-error");
  const loginSubmitBtn = document.getElementById("login-submit-btn");
  const localhostHint = document.getElementById("localhost-hint");

  const dashboard = document.getElementById("admin-dashboard");
  const missingTokenWarning = document.getElementById("missing-token-warning");
  const logoutBtn = document.getElementById("logout-btn");
  const saveAllBtn = document.getElementById("save-all-btn");
  const saveStatusHint = document.getElementById("save-status-hint");
  const toastEl = document.getElementById("admin-toast");

  // Form fields
  const shopBuyingToggle = document.getElementById("shop-buying-toggle");
  const shopOnlineText = document.getElementById("shop-online-text");
  const shopPausedText = document.getElementById("shop-paused-text");
  const cardsEditorGrid = document.getElementById("cards-editor-grid");

  const popupEnabledToggle = document.getElementById("popup-enabled-toggle");
  const popupBadgeInput = document.getElementById("popup-badge-input");
  const popupTitleInput = document.getElementById("popup-title-input");
  const popupForbiddenTextarea = document.getElementById("popup-forbidden-textarea");
  const popupItemsTextarea = document.getElementById("popup-items-textarea");
  const popupCheckboxInput = document.getElementById("popup-checkbox-input");
  const popupBtnInput = document.getElementById("popup-btn-input");

  const toolModeLockBtn = document.getElementById("tool-mode-lock-btn");
  const toolModeOpenBtn = document.getElementById("tool-mode-open-btn");
  const toolLockStatusPill = document.getElementById("tool-lock-status-pill");
  const toolLockedMsgInput = document.getElementById("tool-locked-msg-input");
  let adminToolIsLocked = true;

  // Security & Login History DOM
  const topSecurityBadge = document.getElementById("top-security-badge");
  const securityFailedAlert = document.getElementById("security-failed-alert");
  const securityFailedAlertText = document.getElementById("security-failed-alert-text");
  const securityFilterFailedJumpBtn = document.getElementById("security-filter-failed-jump-btn");
  const activeSessionsCountPill = document.getElementById("active-sessions-count-pill");
  const refreshSecurityBtn = document.getElementById("refresh-security-btn");
  const revokeOtherSessionsBtn = document.getElementById("revoke-other-sessions-btn");
  const activeSessionsList = document.getElementById("active-sessions-list");
  const loginHistorySub = document.getElementById("login-history-sub");
  const loginHistoryFilters = document.getElementById("login-history-filters");
  const clearLoginHistoryBtn = document.getElementById("clear-login-history-btn");
  const loginHistoryList = document.getElementById("login-history-list");

  function syncAdminToolLockUI() {
    if (toolModeLockBtn && toolModeLockBtn.classList) {
      toolModeLockBtn.classList.toggle("active", adminToolIsLocked);
    }
    if (toolModeOpenBtn && toolModeOpenBtn.classList) {
      toolModeOpenBtn.classList.toggle("active", !adminToolIsLocked);
    }
    if (toolLockStatusPill) {
      toolLockStatusPill.textContent = adminToolIsLocked
        ? "ĐANG KHÓA CÁC NÚT TOOL"
        : "ĐANG MỞ CÔNG KHAI MÃ NGUỒN";
      if (toolLockStatusPill.classList) {
        toolLockStatusPill.classList.toggle("is-locked", adminToolIsLocked);
        toolLockStatusPill.classList.toggle("is-unlocked", !adminToolIsLocked);
      }
    }
  }

  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    localhostHint.style.display = "block";
  }

  function setSaveHint(message, color) {
    if (!saveStatusHint) return;
    if (saveStatusHint.textContent !== message) saveStatusHint.textContent = message;
    saveStatusHint.style.color = color;
  }

  function setDirtyState(dirty) {
    isDirty = Boolean(dirty);
    if (isDirty) editVersion++;
    if (saveDisabledReason) {
      setSaveHint(saveDisabledReason, "#facc15");
    } else if (isDirty) {
      setSaveHint("Bạn có thay đổi chưa lưu.", "#facc15");
    } else {
      setSaveHint("Mọi thay đổi hiện tại đã được lưu đồng bộ.", "#cbd5e1");
    }
  }

  function showToast(msg, isError) {
    if (toastTimerId) clearTimeout(toastTimerId);
    toastEl.textContent = msg;
    toastEl.classList.toggle("error", Boolean(isError));
    toastEl.classList.add("show");
    toastTimerId = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 3200);
  }

  function escapeAttr(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  async function loadLatestConfig() {
    configRevision = null;
    try {
      const resp = await fetch("/api/config", { cache: "no-store" });
      if (resp.ok) {
        const json = await resp.json();
        if (json && json.ok && json.data) {
          siteData = json.data;
          if (typeof json.revision === "string" && json.source !== "local-fallback") {
            configRevision = json.revision;
          }
          return;
        }
      }
    } catch (_) {}
    siteData = JSON.parse(JSON.stringify(window.SITE_CONFIG || { cards: [] }));
  }

  function renderCardsEditor() {
    cardsEditorGrid.innerHTML = "";
    const cards = Array.isArray(siteData && siteData.cards) ? siteData.cards : [];

    cards.forEach((card, cIdx) => {
      if (!Array.isArray(card.tiers)) {
        card.tiers = [];
      }
      const safeTiers = card.tiers;
      const box = document.createElement("div");
      box.className = "card-editor-box";

      const tiersHtml = safeTiers
        .map((t, tIdx) => {
          const rateInfo = computeAdminRateInfo(t && t.buyPrice, t && t.points);
          return `
          <div class="tier-edit-item">
            <div class="tier-edit-row">
              <input type="text" class="text-input tier-label-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t && t.label)}" placeholder="Tên mệnh giá (VD: 840 Robux)" aria-label="Tên mệnh giá" />
              <input type="text" class="text-input tier-price-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t && t.buyPrice)}" placeholder="Giá thu (VD: 72.000đ)" aria-label="Giá thu" />
              <input type="text" class="text-input tier-points-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(formatAdminPointsInput(t && t.points))}" placeholder="Điểm đổi (VD: 5.460)" aria-label="Số điểm Microsoft Rewards cần đổi" title="Số điểm Microsoft Rewards để đổi mệnh giá này" />
              ${
                safeTiers.length > 1
                  ? `<button type="button" class="icon-del-btn" data-del-card="${cIdx}" data-del-tier="${tIdx}" title="Xóa mệnh giá này" aria-label="Xóa mệnh giá này">✕</button>`
                  : `<span style="width:34px;"></span>`
              }
            </div>
            <div class="tier-quick-adjust" role="group" aria-label="Chỉnh nhanh giá">
              <span class="tier-live-rate ${rateInfo.hasRate ? "has-rate" : ""}" data-rate-card="${cIdx}" data-rate-tier="${tIdx}">${escapeAttr(rateInfo.text)}</span>
              <span class="tier-quick-label">Chỉnh nhanh:</span>
              <button type="button" class="quick-delta-btn is-minus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="-5000">−5k</button>
              <button type="button" class="quick-delta-btn is-minus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="-1000">−1k</button>
              <button type="button" class="quick-delta-btn is-plus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="1000">+1k</button>
              <button type="button" class="quick-delta-btn is-plus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="5000">+5k</button>
            </div>
          </div>
        `;
        })
        .join("");

      box.innerHTML = `
        <div class="card-editor-head">
          <div class="card-editor-brand">
            <img src="${escapeAttr(card.image)}" data-card="${escapeAttr(card.id)}" alt="${escapeAttr(card.name)}" width="38" height="38" decoding="async" />
            <span>${escapeAttr(card.name)}</span>
          </div>
          <div class="card-editor-actions">
            <button type="button" class="copy-guide-admin-btn" data-copy-guide="${escapeAttr(card.id)}" data-copy-name="${escapeAttr(card.name)}" title="Sao chép link mở thẳng hướng dẫn ${escapeAttr(card.name)}">
              <svg class="ui-icon" style="width:14px;height:14px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>/${escapeAttr(card.id)}</span>
            </button>
            <select class="select-input card-status-sel" data-card="${cIdx}" aria-label="Trạng thái thu ${escapeAttr(card.name)}" style="width:auto; padding:6px 10px; font-size:13px;">
              <option value="buying" ${card.status === "buying" ? "selected" : ""}>● ĐANG THU</option>
              <option value="paused" ${card.status !== "buying" ? "selected" : ""}>⏸ TẠM NGƯNG</option>
            </select>
          </div>
        </div>

        <div>
          <label class="field-label">Các mệnh giá, Giá thu & Số điểm đổi (Tự tính Rate đ/điểm)</label>
          <div>${tiersHtml}</div>
          <button type="button" class="add-tier-btn" data-add-card="${cIdx}">+ Thêm dòng mệnh giá</button>
        </div>
      `;

      if (typeof cardsEditorGrid.appendChild === "function") {
        cardsEditorGrid.appendChild(box);
      }
    });

    cardsEditorGrid.querySelectorAll(".card-status-sel").forEach((el) => {
      el.addEventListener("change", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        if (siteData.cards[cIdx]) {
          siteData.cards[cIdx].status = el.value;
          setDirtyState(true);
        }
      });
    });

    cardsEditorGrid.querySelectorAll(".tier-label-in").forEach((el) => {
      el.addEventListener("input", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        const tIdx = Number(el.getAttribute("data-tier"));
        if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
          siteData.cards[cIdx].tiers[tIdx].label = el.value;
          setDirtyState(true);
        }
      });
    });

    function refreshAdminRateBadge(cIdx, tIdx) {
      const tier = siteData.cards[cIdx] && siteData.cards[cIdx].tiers && siteData.cards[cIdx].tiers[tIdx];
      const badge = cardsEditorGrid.querySelector(`[data-rate-card="${cIdx}"][data-rate-tier="${tIdx}"]`);
      if (!tier || !badge) return;
      const info = computeAdminRateInfo(tier.buyPrice, tier.points);
      badge.textContent = info.text;
      if (badge.classList) {
        badge.classList.toggle("has-rate", info.hasRate);
      }
    }

    cardsEditorGrid.querySelectorAll(".tier-price-in").forEach((el) => {
      const cIdx = Number(el.getAttribute("data-card"));
      const tIdx = Number(el.getAttribute("data-tier"));
      const applyNormalized = () => {
        const formatted = normalizeAdminVndPrice(el.value);
        if (formatted && formatted !== el.value) {
          el.value = formatted;
          if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
            siteData.cards[cIdx].tiers[tIdx].buyPrice = formatted;
          }
          setDirtyState(true);
        }
        refreshAdminRateBadge(cIdx, tIdx);
      };
      el.addEventListener("input", () => {
        if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
          siteData.cards[cIdx].tiers[tIdx].buyPrice = el.value;
          setDirtyState(true);
          refreshAdminRateBadge(cIdx, tIdx);
        }
      });
      el.addEventListener("blur", applyNormalized);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          applyNormalized();
          el.blur();
        }
      });
    });

    cardsEditorGrid.querySelectorAll(".tier-points-in").forEach((el) => {
      const cIdx = Number(el.getAttribute("data-card"));
      const tIdx = Number(el.getAttribute("data-tier"));
      const applyPointsNormalized = () => {
        const parsed = parseAdminPoints(el.value);
        const formatted = parsed ? adminVndFormatter.format(parsed) : "";
        if (el.value !== formatted) {
          el.value = formatted;
        }
        if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
          if (parsed) siteData.cards[cIdx].tiers[tIdx].points = parsed;
          else delete siteData.cards[cIdx].tiers[tIdx].points;
        }
        refreshAdminRateBadge(cIdx, tIdx);
      };
      el.addEventListener("input", () => {
        if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
          const parsed = parseAdminPoints(el.value);
          if (parsed) siteData.cards[cIdx].tiers[tIdx].points = parsed;
          else delete siteData.cards[cIdx].tiers[tIdx].points;
          setDirtyState(true);
          refreshAdminRateBadge(cIdx, tIdx);
        }
      });
      el.addEventListener("blur", applyPointsNormalized);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          applyPointsNormalized();
          el.blur();
        }
      });
    });

    cardsEditorGrid.querySelectorAll("[data-delta-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-delta-card"));
        const tIdx = Number(btn.getAttribute("data-delta-tier"));
        const delta = Number(btn.getAttribute("data-delta") || 0);
        const tier = siteData.cards[cIdx] && siteData.cards[cIdx].tiers && siteData.cards[cIdx].tiers[tIdx];
        if (!tier || !delta) return;
        const priceInput = cardsEditorGrid.querySelector(
          `.tier-price-in[data-card="${cIdx}"][data-tier="${tIdx}"]`
        );
        const rawCurrent = priceInput ? priceInput.value : tier.buyPrice;
        const baseVnd = parseAdminPriceToVnd(rawCurrent) ?? 0;
        const nextVnd = Math.max(1000, baseVnd + delta);
        const formatted = formatAdminVnd(nextVnd);
        tier.buyPrice = formatted;
        if (priceInput) {
          priceInput.value = formatted;
        }
        refreshAdminRateBadge(cIdx, tIdx);
        setDirtyState(true);
      });
    });

    cardsEditorGrid.querySelectorAll("[data-add-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-add-card"));
        if (!siteData.cards[cIdx]) return;
        if (!Array.isArray(siteData.cards[cIdx].tiers)) siteData.cards[cIdx].tiers = [];
        siteData.cards[cIdx].tiers.push({ label: "Mệnh giá mới", points: 10000, buyPrice: "100.000đ", note: "Thu nhanh" });
        setDirtyState(true);
        renderCardsEditor();
      });
    });

    cardsEditorGrid.querySelectorAll("[data-copy-guide]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cardId = btn.getAttribute("data-copy-guide") || "";
        const cardName = btn.getAttribute("data-copy-name") || cardId;
        if (!cardId) return;
        const shareUrl = `${window.location.origin}/${encodeURIComponent(cardId)}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => {
            showToast(`Đã sao chép link ${cardName}: ${shareUrl}`);
          });
        } else {
          const ta = document.createElement("textarea");
          ta.value = shareUrl;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          showToast(`Đã sao chép link ${cardName}: ${shareUrl}`);
        }
      });
    });

    cardsEditorGrid.querySelectorAll("[data-del-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-del-card"));
        const tIdx = Number(btn.getAttribute("data-del-tier"));
        if (!siteData.cards[cIdx] || !Array.isArray(siteData.cards[cIdx].tiers)) return;
        if (siteData.cards[cIdx].tiers.length <= 1) return;
        siteData.cards[cIdx].tiers.splice(tIdx, 1);
        setDirtyState(true);
        renderCardsEditor();
      });
    });
  }

  function populateFormFromData() {
    if (!siteData) return;

    shopBuyingToggle.checked = Boolean(siteData.shopStatus && siteData.shopStatus.isBuying);
    shopOnlineText.value = (siteData.shopStatus && siteData.shopStatus.onlineText) || "";
    shopPausedText.value = (siteData.shopStatus && siteData.shopStatus.pausedText) || "";

    renderCardsEditor();

    const p = siteData.popupNotice || {};
    popupEnabledToggle.checked = p.enabled !== false;
    popupBadgeInput.value = p.badge || "";
    popupTitleInput.value = p.title || "";
    popupForbiddenTextarea.value = Array.isArray(p.forbiddenQuestions) ? p.forbiddenQuestions.join("\n") : "";
    popupItemsTextarea.value = Array.isArray(p.items) ? p.items.join("\n") : "";
    popupCheckboxInput.value = p.checkboxLabel || "";
    popupBtnInput.value = p.confirmButtonText || "";

    const rt = siteData.rewardTool || {};
    adminToolIsLocked = Boolean(rt.isLocked);
    if (toolLockedMsgInput) {
      toolLockedMsgInput.value =
        rt.lockedMessage ||
        "Mã nguồn & liên kết tải tiện ích hiện đang tạm khóa. Vui lòng quay lại sau khi shop mở lại.";
    }
    syncAdminToolLockUI();
    setDirtyState(false);
  }

  function collectFormIntoData() {
    if (Array.isArray(siteData.cards)) {
      siteData.cards.forEach((card, cIdx) => {
        if (!Array.isArray(card.tiers)) return;
        card.tiers.forEach((tier, tIdx) => {
          if (!tier) return;
          const normalized = normalizeAdminVndPrice(tier.buyPrice);
          tier.buyPrice = normalized;
          const inputEl =
            cardsEditorGrid &&
            cardsEditorGrid.querySelector(`.tier-price-in[data-card="${cIdx}"][data-tier="${tIdx}"]`);
          if (inputEl && inputEl.value !== normalized) {
            inputEl.value = normalized;
          }
          const parsedPts = parseAdminPoints(tier.points);
          if (parsedPts) {
            tier.points = parsedPts;
          } else {
            delete tier.points;
          }
        });
      });
    }

    siteData.shopStatus = {
      isBuying: shopBuyingToggle.checked,
      onlineText: shopOnlineText.value.trim(),
      pausedText: shopPausedText.value.trim()
    };

    siteData.rewardTool = {
      isLocked: Boolean(adminToolIsLocked),
      lockedMessage:
        (toolLockedMsgInput && toolLockedMsgInput.value.trim()) ||
        "Mã nguồn & liên kết tải tiện ích hiện đang tạm khóa. Vui lòng quay lại sau khi shop mở lại."
    };

    siteData.popupNotice = {
      enabled: popupEnabledToggle.checked,
      badge: popupBadgeInput.value.trim(),
      title: popupTitleInput.value.trim(),
      forbiddenQuestions: popupForbiddenTextarea.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      items: popupItemsTextarea.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      checkboxLabel: popupCheckboxInput.value.trim(),
      confirmButtonText: popupBtnInput.value.trim()
    };
  }

  function validateClientData() {
    if (!siteData.shopStatus.onlineText || !siteData.shopStatus.pausedText) {
      return "Vui lòng không để trống dòng thông báo trạng thái thu chung ở Mục 1.";
    }
    for (const card of siteData.cards || []) {
      if (!Array.isArray(card.tiers) || card.tiers.length === 0) {
        return `Thẻ "${card.name}" cần có ít nhất 1 dòng mệnh giá.`;
      }
      for (const tier of card.tiers) {
        if (!String(tier.label || "").trim() || !String(tier.buyPrice || "").trim()) {
          return `Vui lòng nhập đầy đủ Tên mệnh giá và Giá thu cho thẻ "${card.name}".`;
        }
      }
    }
    if (!siteData.popupNotice.title || !siteData.popupNotice.checkboxLabel || !siteData.popupNotice.confirmButtonText) {
      return "Vui lòng điền đầy đủ Tiêu đề, Nhãn tích chọn và Chữ trên nút xác nhận của Pop-up ở Mục 3.";
    }
    return null;
  }

  // Nút chọn nhanh mẫu thông báo 1 chạm
  document.querySelectorAll("[data-preset-buying]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const wantBuying = btn.getAttribute("data-preset-buying") === "true";
      const onlinePreset = btn.getAttribute("data-preset-online");
      const pausedPreset = btn.getAttribute("data-preset-paused");
      shopBuyingToggle.checked = wantBuying;
      if (wantBuying && onlinePreset) {
        shopOnlineText.value = onlinePreset;
      } else if (!wantBuying && pausedPreset && !shopPausedText.value.trim()) {
        shopPausedText.value = pausedPreset;
      }
      setDirtyState(true);
      showToast("Đã chọn mẫu thông báo — nhấn Lưu ở dưới cùng để áp dụng lên web!");
    });
  });

  if (toolModeLockBtn) {
    toolModeLockBtn.addEventListener("click", () => {
      if (!adminToolIsLocked) {
        adminToolIsLocked = true;
        syncAdminToolLockUI();
        setDirtyState(true);
        showToast("Đã chọn KHÓA các nút mã nguồn Tool — bấm Lưu ở dưới cùng để áp dụng lên web!");
      }
    });
  }

  if (toolModeOpenBtn) {
    toolModeOpenBtn.addEventListener("click", () => {
      if (adminToolIsLocked) {
        adminToolIsLocked = false;
        syncAdminToolLockUI();
        setDirtyState(true);
        showToast("Đã chọn MỞ CÔNG KHAI mã nguồn Tool — bấm Lưu ở dưới cùng để áp dụng lên web!");
      }
    });
  }

  // Đánh dấu thay đổi trên các trường tĩnh của dashboard
  [
    shopBuyingToggle,
    shopOnlineText,
    shopPausedText,
    toolLockedMsgInput,
    popupEnabledToggle,
    popupBadgeInput,
    popupTitleInput,
    popupForbiddenTextarea,
    popupItemsTextarea,
    popupCheckboxInput,
    popupBtnInput
  ].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => setDirtyState(true));
    el.addEventListener("change", () => setDirtyState(true));
  });

  // Cảnh báo trước khi đóng/tải lại tab nếu có thay đổi chưa lưu
  window.addEventListener("beforeunload", (e) => {
    if (!isDirty) return;
    e.preventDefault();
    e.returnValue = "";
  });

  function formatVnDateTime(isoStr) {
    if (!isoStr) return "—";
    const ts = Date.parse(isoStr);
    if (!Number.isFinite(ts)) return String(isoStr);
    return adminVnTimeFormatter.format(new Date(ts));
  }

  function getDeviceSvgIcon(deviceType) {
    const dt = String(deviceType || "");
    if (dt === "Điện thoại") {
      return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>';
    }
    if (dt === "Máy tính bảng") {
      return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/></svg>';
    }
    return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>';
  }

  function applySecuritySnapshot(json) {
    if (!json || typeof json !== "object") return;
    if (typeof json.currentSessionId === "string") {
      adminCurrentSessionId = json.currentSessionId;
    }
    if (Array.isArray(json.sessions)) {
      adminActiveSessions = json.sessions;
    }
    if (Array.isArray(json.history)) {
      adminLoginHistory = json.history;
    }
    renderSecuritySection();
  }

  function renderSecuritySection() {
    const sessions = Array.isArray(adminActiveSessions) ? adminActiveSessions : [];
    const history = Array.isArray(adminLoginHistory) ? adminLoginHistory : [];
    const otherSessions = sessions.filter(
      (s) => !s.isCurrent && (!adminCurrentSessionId || s.id !== adminCurrentSessionId)
    );
    const failedLogs = history.filter((h) => h.status === "failed");

    if (topSecurityBadge) {
      if (failedLogs.length > 0) {
        topSecurityBadge.style.display = "inline-flex";
        topSecurityBadge.style.background = "rgba(239,68,68,0.22)";
        topSecurityBadge.style.color = "#fca5a5";
        topSecurityBadge.textContent = `${failedLogs.length} sai MK`;
      } else if (sessions.length > 0) {
        topSecurityBadge.style.display = "inline-flex";
        topSecurityBadge.style.background = "rgba(255,255,255,0.08)";
        topSecurityBadge.style.color = "#e2e8f0";
        topSecurityBadge.textContent = `${sessions.length} máy`;
      } else {
        topSecurityBadge.style.display = "none";
      }
    }

    if (securityFailedAlert && securityFailedAlertText) {
      if (failedLogs.length > 0) {
        const latestFail = failedLogs[0];
        securityFailedAlert.style.display = "flex";
        securityFailedAlertText.innerHTML = `<strong>Cảnh báo bảo mật:</strong> Có <strong>${failedLogs.length}</strong> lượt nhập sai mật khẩu Admin trong nhật ký (gần nhất từ IP <strong>${escapeAttr(latestFail.ip)}</strong> • ${escapeAttr(latestFail.deviceSummary || latestFail.os)} lúc ${escapeAttr(formatVnDateTime(latestFail.createdAt))}).`;
      } else {
        securityFailedAlert.style.display = "none";
      }
    }

    if (activeSessionsCountPill) {
      activeSessionsCountPill.textContent = `${sessions.length} thiết bị`;
    }

    if (revokeOtherSessionsBtn) {
      if (otherSessions.length > 0) {
        revokeOtherSessionsBtn.disabled = isSecurityBusy;
        revokeOtherSessionsBtn.textContent = `Đăng xuất khỏi ${otherSessions.length} thiết bị khác (trừ máy này)`;
      } else {
        revokeOtherSessionsBtn.disabled = true;
        revokeOtherSessionsBtn.textContent = "Không có thiết bị khác đang đăng nhập";
      }
    }

    if (activeSessionsList) {
      if (sessions.length === 0) {
        activeSessionsList.innerHTML =
          '<div style="font-size:13px; color:var(--muted); padding:8px 4px;">Chưa ghi nhận phiên cố định nào.</div>';
      } else {
        activeSessionsList.innerHTML = sessions
          .map((s) => {
            const isCurrent = Boolean(s.isCurrent || (adminCurrentSessionId && s.id === adminCurrentSessionId));
            const titleText = s.deviceSummary || `${s.os || "Thiết bị"} • ${s.browser || "Trình duyệt"}`;
            const specsText = s.specs ? ` • ${escapeAttr(s.specs)}` : "";
            return `
              <div class="sec-session-card ${isCurrent ? "is-current-device" : ""}">
                <div class="sec-device-main">
                  <div class="sec-device-icon">${getDeviceSvgIcon(s.deviceType)}</div>
                  <div class="sec-device-body">
                    <div class="sec-device-title-row">
                      <span class="sec-device-name">${escapeAttr(titleText)}</span>
                      <span class="sec-pill">${escapeAttr(s.deviceType || "Thiết bị")}</span>
                      ${
                        isCurrent
                          ? '<span class="sec-pill is-current">● Thiết bị đang sử dụng</span>'
                          : '<span class="sec-pill is-active">Đang giữ phiên đăng nhập</span>'
                      }
                    </div>
                    <div class="sec-meta-line">
                      <span class="sec-ip-chip" title="Địa chỉ IP đăng nhập">IP: ${escapeAttr(s.ip || "Không rõ")}</span>
                      <span>${specsText}</span>
                    </div>
                    <div class="sec-time-line">
                      Đăng nhập lúc: ${escapeAttr(formatVnDateTime(s.createdAt))} • Hoạt động gần nhất: ${escapeAttr(formatVnDateTime(s.lastSeenAt))}
                    </div>
                  </div>
                </div>
                <div>
                  ${
                    isCurrent
                      ? '<span style="font-size:12px; color:#86efac; font-weight:700;">Máy hiện tại</span>'
                      : `<button type="button" class="btn btn-danger-soft" data-revoke-session="${escapeAttr(s.id)}" style="padding:6px 11px; font-size:12px;">Đá đăng xuất</button>`
                  }
                </div>
              </div>
            `;
          })
          .join("");

        activeSessionsList.querySelectorAll("[data-revoke-session]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const targetId = btn.getAttribute("data-revoke-session");
            if (!targetId || isSecurityBusy) return;
            if (!window.confirm("Đăng xuất thiết bị này từ xa? Thiết bị đó sẽ phải nhập lại mật khẩu nếu muốn vào Admin.")) {
              return;
            }
            revokeSingleSessionById(targetId);
          });
        });
      }
    }

    if (loginHistoryFilters && typeof loginHistoryFilters.querySelectorAll === "function") {
      loginHistoryFilters.querySelectorAll("[data-hist-filter]").forEach((btn) => {
        const key = btn.getAttribute("data-hist-filter") || "all";
        btn.classList.toggle("active", key === activeHistoryFilter);
      });
    }

    const filteredHistory = history.filter((h) => {
      if (activeHistoryFilter === "success") return h.status === "success";
      if (activeHistoryFilter === "failed") return h.status === "failed";
      return true;
    });

    if (loginHistorySub) {
      loginHistorySub.textContent =
        history.length === 0
          ? "Chưa có bản ghi lịch sử đăng nhập nào."
          : `Đang hiển thị ${filteredHistory.length} / ${history.length} lượt truy cập gần nhất (${failedLogs.length} lượt nhập sai mật khẩu).`;
    }

    if (loginHistoryList) {
      if (filteredHistory.length === 0) {
        loginHistoryList.innerHTML =
          '<div style="font-size:13px; color:var(--muted); padding:8px 4px;">Không có bản ghi nào trong bộ lọc này.</div>';
      } else {
        loginHistoryList.innerHTML = filteredHistory
          .map((h) => {
            const isFailed = h.status === "failed";
            const titleText = h.deviceSummary || `${h.os || "Thiết bị"} • ${h.browser || "Trình duyệt"}`;
            let sessionStateBadge = "";
            if (!isFailed) {
              if (h.isCurrentSession) {
                sessionStateBadge = '<span class="sec-pill is-current">Thiết bị này</span>';
              } else if (h.isActiveSession) {
                sessionStateBadge = '<span class="sec-pill is-active">Phiên đang mở</span>';
              } else if (h.revokeReason === "kicked" || h.revokeReason === "kicked_others") {
                sessionStateBadge = '<span class="sec-pill is-ended">Đã đá đăng xuất</span>';
              } else if (h.revokeReason === "self_logout") {
                sessionStateBadge = '<span class="sec-pill is-ended">Đã tự đăng xuất</span>';
              } else {
                sessionStateBadge = '<span class="sec-pill is-ended">Phiên đã đóng</span>';
              }
            }
            return `
              <div class="sec-history-row ${isFailed ? "is-failed" : ""}">
                <div style="min-width:0; flex:1 1 320px;">
                  <div class="sec-device-title-row">
                    ${
                      isFailed
                        ? '<span class="sec-pill is-failed">✕ Nhập sai mật khẩu</span>'
                        : '<span class="sec-pill is-current">✓ Đăng nhập thành công</span>'
                    }
                    ${sessionStateBadge}
                    <span class="sec-ip-chip">IP: ${escapeAttr(h.ip || "Không rõ")}</span>
                    <span class="sec-pill">${escapeAttr(h.deviceType || "Thiết bị")}</span>
                  </div>
                  <div class="sec-meta-line" style="margin-top:4px;">
                    <strong style="color:#f1f5f9;">${escapeAttr(titleText)}</strong>
                    ${h.specs ? `<span>• ${escapeAttr(h.specs)}</span>` : ""}
                  </div>
                </div>
                <div class="sec-time-line" style="text-align:right; white-space:nowrap;">
                  <div>${escapeAttr(formatVnDateTime(h.createdAt))}</div>
                  ${
                    h.revokedAt
                      ? `<div style="margin-top:2px; color:#94a3b8;">Thoát: ${escapeAttr(formatVnDateTime(h.revokedAt))}</div>`
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("");
      }
    }
  }

  function handleSessionUnauthorized(errorMsg) {
    adminSessionToken = "";
    adminPassword = "";
    adminCurrentSessionId = "";
    setSavedPersistentToken("");
    setSavedSessionPassword("");
    if (!isDirty) {
      dashboard.style.display = "none";
      loginScreen.style.display = "flex";
      loginError.textContent =
        errorMsg || "Phiên đăng nhập trên thiết bị này đã hết hiệu lực hoặc được đăng xuất từ thiết bị khác.";
      loginError.style.display = "block";
    } else {
      showToast(
        errorMsg || "Phiên đăng nhập đã hết hiệu lực. Hãy sao chép nội dung đang sửa rồi đăng nhập lại.",
        true
      );
    }
  }

  async function refreshSecuritySessions(silent) {
    if (!isAdminAuthenticated() || isSecurityBusy) return;
    isSecurityBusy = true;
    try {
      const clientMeta = await collectClientDeviceMeta();
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "session",
          ...buildAdminAuthFields(),
          clientMeta
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else if (!silent) showToast((json && json.error) || "Không tải được danh sách phiên.", true);
        return;
      }
      applySecuritySnapshot(json);
      if (!silent) showToast("Đã cập nhật danh sách phiên & lịch sử đăng nhập!");
    } catch (_) {
      if (!silent) showToast("Lỗi kết nối khi tải lịch sử đăng nhập.", true);
    } finally {
      isSecurityBusy = false;
      renderSecuritySection();
    }
  }

  async function revokeSingleSessionById(targetSessionId) {
    if (!targetSessionId || isSecurityBusy) return;
    isSecurityBusy = true;
    renderSecuritySection();
    try {
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke_session",
          ...buildAdminAuthFields(),
          targetSessionId
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else showToast((json && json.error) || "Không đá được phiên đăng nhập này.", true);
        return;
      }
      applySecuritySnapshot(json);
      showToast("Đã đá đăng xuất thiết bị đó khỏi trang quản trị!");
    } catch (_) {
      showToast("Lỗi kết nối khi thu hồi phiên thiết bị.", true);
    } finally {
      isSecurityBusy = false;
      renderSecuritySection();
    }
  }

  async function revokeAllOtherSessions() {
    if (isSecurityBusy) return;
    isSecurityBusy = true;
    if (revokeOtherSessionsBtn) revokeOtherSessionsBtn.disabled = true;
    try {
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke_others",
          ...buildAdminAuthFields()
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else showToast((json && json.error) || "Không đăng xuất được các thiết bị khác.", true);
        return;
      }
      applySecuritySnapshot(json);
      showToast(
        `Đã đăng xuất ${json.revokedCount || 0} phiên/thiết bị khác — chỉ giữ lại thiết bị đang sử dụng!`
      );
    } catch (_) {
      showToast("Lỗi kết nối khi đăng xuất các thiết bị khác.", true);
    } finally {
      isSecurityBusy = false;
      renderSecuritySection();
    }
  }

  async function clearOldLoginHistory() {
    if (isSecurityBusy) return;
    if (!window.confirm("Xóa các dòng nhật ký lịch sử cũ & lượt nhập sai mật khẩu (vẫn giữ lại phiên đang đăng nhập)?")) {
      return;
    }
    isSecurityBusy = true;
    try {
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "clear_history",
          ...buildAdminAuthFields()
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else showToast((json && json.error) || "Không xóa được nhật ký cũ.", true);
        return;
      }
      applySecuritySnapshot(json);
      showToast(`Đã dọn ${json.clearedCount || 0} bản ghi lịch sử cũ.`);
    } catch (_) {
      showToast("Lỗi kết nối khi dọn lịch sử đăng nhập.", true);
    } finally {
      isSecurityBusy = false;
      renderSecuritySection();
    }
  }

  if (refreshSecurityBtn) {
    refreshSecurityBtn.addEventListener("click", () => refreshSecuritySessions(false));
  }
  if (revokeOtherSessionsBtn) {
    revokeOtherSessionsBtn.addEventListener("click", () => {
      if (isSecurityBusy) return;
      if (!window.confirm("Đăng xuất khỏi tất cả các phiên và thiết bị khác (chỉ giữ lại thiết bị đang sử dụng)?")) {
        return;
      }
      revokeAllOtherSessions();
    });
  }
  if (clearLoginHistoryBtn) {
    clearLoginHistoryBtn.addEventListener("click", clearOldLoginHistory);
  }
  if (loginHistoryFilters && typeof loginHistoryFilters.querySelectorAll === "function") {
    loginHistoryFilters.querySelectorAll("[data-hist-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeHistoryFilter = btn.getAttribute("data-hist-filter") || "all";
        renderSecuritySection();
      });
    });
  }
  if (securityFilterFailedJumpBtn) {
    securityFilterFailedJumpBtn.addEventListener("click", () => {
      activeHistoryFilter = "failed";
      renderSecuritySection();
      if (loginHistoryList && typeof loginHistoryList.scrollIntoView === "function") {
        loginHistoryList.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  async function enterDashboardAfterAuth(json) {
    loginScreen.style.display = "none";
    dashboard.style.display = "block";
    applySecuritySnapshot(json);
    cardsEditorGrid.innerHTML = Array.from({ length: 4 })
      .map(
        () => `
          <div class="card-editor-box" aria-hidden="true">
            <div class="admin-sk-line" style="width:55%; height:18px;"></div>
            <div class="admin-sk-line" style="width:80%;"></div>
            <div class="admin-sk-line" style="width:100%; height:38px;"></div>
          </div>
        `
      )
      .join("");

    await loadLatestConfig();
    const missingToken = json && json.mode === "missing-github-token";
    missingTokenWarning.style.display = missingToken ? "block" : "none";
    saveDisabledReason = missingToken
      ? "Cần cấu hình GITHUB_TOKEN trên Vercel để lưu."
      : configRevision
        ? ""
        : "Chưa tải được cấu hình mới nhất. Hãy tải lại trang quản trị trước khi sửa.";
    saveAllBtn.disabled = Boolean(saveDisabledReason);
    populateFormFromData();
    loadAdminPublishedProofs(true);
  }

  async function restorePersistentAdminSession(token) {
    const submitLabelEl = loginSubmitBtn && loginSubmitBtn.querySelector("span");
    const defaultBtnLabel = "Đăng nhập Quản trị";

    loginError.style.display = "none";
    loginSubmitBtn.disabled = true;
    if (submitLabelEl) {
      submitLabelEl.textContent = "Đang tự mở phiên quản trị đã lưu...";
    }

    try {
      const clientMeta = await collectClientDeviceMeta();
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "session", sessionToken: token, clientMeta })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setSavedPersistentToken("");
        setSavedSessionPassword("");
        return false;
      }
      adminSessionToken = token;
      await enterDashboardAfterAuth(json);
      return true;
    } catch (_) {
      return false;
    } finally {
      loginSubmitBtn.disabled = false;
      if (submitLabelEl) {
        submitLabelEl.textContent = defaultBtnLabel;
      }
    }
  }

  async function authenticateAndOpenDashboard(pwd, options) {
    const silentOnFail = Boolean(options && options.silentOnFail);
    const submitLabelEl = loginSubmitBtn && loginSubmitBtn.querySelector("span");
    const defaultBtnLabel = "Đăng nhập Quản trị";

    loginError.style.display = "none";
    loginSubmitBtn.disabled = true;
    if (submitLabelEl) {
      submitLabelEl.textContent = silentOnFail ? "Đang khôi phục phiên đăng nhập..." : "Đang xác thực...";
    }

    try {
      const clientMeta = await collectClientDeviceMeta();
      const resp = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", password: pwd, clientMeta })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setSavedPersistentToken("");
        setSavedSessionPassword("");
        if (!silentOnFail) {
          loginError.textContent = (json && json.error) || "Đăng nhập thất bại!";
          loginError.style.display = "block";
        }
        return false;
      }

      if (json.sessionToken) {
        adminSessionToken = json.sessionToken;
        setSavedPersistentToken(json.sessionToken);
        if (window.localStorage) {
          adminPassword = "";
          setSavedSessionPassword("");
        } else {
          adminPassword = pwd;
          setSavedSessionPassword(pwd);
        }
      } else {
        adminPassword = pwd;
        setSavedSessionPassword(pwd);
      }

      await enterDashboardAfterAuth(json);
      return true;
    } catch (_) {
      if (!silentOnFail) {
        loginError.textContent = "Không kết nối được API (/api/admin-auth). Hãy chạy qua server hoặc Vercel.";
        loginError.style.display = "block";
      }
      return false;
    } finally {
      loginSubmitBtn.disabled = false;
      if (submitLabelEl) {
        submitLabelEl.textContent = defaultBtnLabel;
      }
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await authenticateAndOpenDashboard(passwordInput.value, { silentOnFail: false });
  });

  logoutBtn.addEventListener("click", () => {
    if (isDirty && !window.confirm("Bạn đang có thay đổi chưa lưu. Bạn có chắc muốn đăng xuất không?")) {
      return;
    }
    const logoutAuthFields = buildAdminAuthFields();
    if (adminSessionToken) {
      fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout", ...logoutAuthFields })
      }).catch(() => {});
    }
    setDirtyState(false);
    adminPassword = "";
    adminSessionToken = "";
    adminCurrentSessionId = "";
    adminActiveSessions = [];
    adminLoginHistory = [];
    setSavedPersistentToken("");
    setSavedSessionPassword("");
    passwordInput.value = "";
    dashboard.style.display = "none";
    loginScreen.style.display = "flex";
  });

  saveAllBtn.addEventListener("click", async () => {
    if (saveDisabledReason) return;
    collectFormIntoData();
    const clientErr = validateClientData();
    if (clientErr) {
      showToast(clientErr, true);
      return;
    }

    saveAllBtn.disabled = true;
    logoutBtn.disabled = true;
    const savedEditVersion = editVersion;
    const originalHtml = saveAllBtn.innerHTML;
    saveAllBtn.textContent = "Đang lưu cập nhật...";

    try {
      const resp = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          ...buildAdminAuthFields(),
          revision: configRevision,
          data: siteData
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        const message = json.error || "Lỗi khi lưu cấu hình!";
        if (resp.status === 401) {
          handleSessionUnauthorized(message);
        }
        setSaveHint(message, "#fca5a5");
        showToast(message, true);
      } else {
        configRevision = json.revision;
        if (json.lastUpdatedAt) siteData.lastUpdatedAt = json.lastUpdatedAt;
        else delete siteData.lastUpdatedAt;
        if (editVersion === savedEditVersion) setDirtyState(false);
        showToast(json.message || "Đã lưu thành công!", false);
      }
    } catch (_) {
      setSaveHint("Lỗi kết nối khi lưu cấu hình. Các chỉnh sửa vẫn ở trên trang.", "#fca5a5");
      showToast("Lỗi kết nối khi lưu cấu hình!", true);
    } finally {
      saveAllBtn.disabled = false;
      logoutBtn.disabled = false;
      saveAllBtn.innerHTML = originalHtml;
    }
  });

  // ============================================================================
  // SMART AUTO-BLUR ENGINE & KHO ẢNH BẰNG CHỨNG GIAO DỊCH (1.000+ WEBP)
  // ============================================================================
  function computeLumaBuffer(rgba, W, H) {
    const total = W * H;
    const gray = new Uint8Array(total);
    for (let i = 0, p = 0; i < total; i++, p += 4) {
      gray[i] = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2]) >> 8;
    }
    return gray;
  }

  function extractGridComponents(mask, gw, gh, closeRadius, step, maxW, maxH) {
    let activeMask = mask;
    if (closeRadius > 0) {
      const dilated = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++) {
        const y0 = Math.max(0, y - closeRadius);
        const y1 = Math.min(gh - 1, y + closeRadius);
        for (let x = 0; x < gw; x++) {
          const x0 = Math.max(0, x - closeRadius);
          const x1 = Math.min(gw - 1, x + closeRadius);
          let hit = 0;
          for (let yy = y0; yy <= y1 && !hit; yy++) {
            const rowOff = yy * gw;
            for (let xx = x0; xx <= x1; xx++) {
              if (mask[rowOff + xx]) {
                hit = 1;
                break;
              }
            }
          }
          dilated[y * gw + x] = hit;
        }
      }
      const closed = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++) {
        const y0 = Math.max(0, y - closeRadius);
        const y1 = Math.min(gh - 1, y + closeRadius);
        for (let x = 0; x < gw; x++) {
          const x0 = Math.max(0, x - closeRadius);
          const x1 = Math.min(gw - 1, x + closeRadius);
          let all = 1;
          for (let yy = y0; yy <= y1 && all; yy++) {
            const rowOff = yy * gw;
            for (let xx = x0; xx <= x1; xx++) {
              if (!dilated[rowOff + xx]) {
                all = 0;
                break;
              }
            }
          }
          closed[y * gw + x] = all;
        }
      }
      activeMask = closed;
    }

    const visited = new Uint8Array(gw * gh);
    const queue = new Int32Array(gw * gh);
    const boxes = [];

    for (let idx = 0; idx < gw * gh; idx++) {
      if (!activeMask[idx] || visited[idx]) continue;
      visited[idx] = 1;
      let head = 0;
      let tail = 0;
      queue[tail++] = idx;

      let minX = gw;
      let maxX = 0;
      let minY = gh;
      let maxY = 0;
      let cells = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cy = (cur / gw) | 0;
        const cx = cur - cy * gw;
        cells++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cx > 0) {
          const n = cur - 1;
          if (activeMask[n] && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx + 1 < gw) {
          const n = cur + 1;
          if (activeMask[n] && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - gw;
          if (activeMask[n] && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy + 1 < gh) {
          const n = cur + gw;
          if (activeMask[n] && !visited[n]) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      const bx = minX * step;
      const by = minY * step;
      const bw = Math.min(maxW - bx, (maxX - minX + 1) * step);
      const bh = Math.min(maxH - by, (maxY - minY + 1) * step);
      boxes.push({ bx, by, bw, bh, cells });
    }
    return boxes;
  }

  function findReceiptRecipientBlurRect(rgba, W, H, bx, by, bw, bh) {
    const ryStart = Math.max(0, Math.floor(bh * 0.11));
    const ryEnd = Math.min(bh, Math.floor(bh * 0.54));
    const rxStart = Math.max(0, Math.floor(bw * 0.04));
    const rxEnd = Math.min(bw, Math.floor(bw * 0.84));
    const minBlueRowHits = Math.max(4, Math.floor(bw * 0.024));

    let lastBlueRy = -1;
    for (let ry = ryStart; ry < ryEnd; ry++) {
      const y = by + ry;
      if (y < 0 || y >= H) continue;
      let hits = 0;
      for (let rx = rxStart; rx < rxEnd; rx++) {
        const x = bx + rx;
        if (x < 0 || x >= W) continue;
        const p = (y * W + x) * 4;
        const r = rgba[p];
        const b = rgba[p + 2];
        if (b - r > 55 && b > 135 && r < 115) {
          hits++;
        }
      }
      if (hits >= minBlueRowHits) {
        lastBlueRy = ry;
      }
    }

    const blurStartRy =
      lastBlueRy > 0
        ? lastBlueRy + Math.max(5, Math.round(bh * 0.015))
        : Math.round(bh * 0.36);

    let blurEndRy = Math.max(blurStartRy + 16, bh - 6);
    const promoScanStart = Math.min(bh - 8, blurStartRy + Math.round(bh * 0.12));
    const promoScanEnd = Math.min(bh - 4, Math.round(bh * 0.96));
    const pxLeft = bx + Math.floor(bw * 0.08);
    const pxRight = bx + Math.floor(bw * 0.92);
    const spanW = Math.max(1, pxRight - pxLeft);

    for (let ry = promoScanStart; ry < promoScanEnd; ry++) {
      const y = by + ry;
      if (y < 0 || y >= H) continue;
      let satSum = 0;
      let valSum = 0;
      for (let x = pxLeft; x < pxRight; x++) {
        const p = (y * W + x) * 4;
        const r = rgba[p];
        const g = rgba[p + 1];
        const b = rgba[p + 2];
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
        const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
        valSum += mx;
        satSum += mx > 0 ? (((mx - mn) * 255) / mx) | 0 : 0;
      }
      const meanSat = satSum / spanW;
      const meanVal = valSum / spanW;
      if (meanSat > 68 && meanVal < 238) {
        blurEndRy = Math.max(blurStartRy + 18, ry - 6);
        break;
      }
    }

    return {
      x: bx + 4,
      y: by + blurStartRy,
      w: Math.max(12, bw - 8),
      h: Math.max(16, blurEndRy - blurStartRy)
    };
  }

  function detectSmartAutoBlurRects(rgba, W, H) {
    if (!rgba || W < 60 || H < 60) return [];
    const gray = computeLumaBuffer(rgba, W, H);
    const total = W * H;

    let brightCount = 0;
    let darkCount = 0;
    for (let i = 0; i < total; i++) {
      if (gray[i] > 205) brightCount++;
      else if (gray[i] < 45) darkCount++;
    }
    const brightRatio = brightCount / total;
    const darkRatio = darkCount / total;

    // Kiểm tra trường hợp ảnh chỉ cắt riêng tờ Bill chuyển khoản (không phải ảnh chụp nguyên đoạn chat)
    let topSum = 0;
    let topCount = 0;
    let topBlueBar = 0;
    const ty0 = Math.floor(H * 0.02);
    const ty1 = Math.max(ty0 + 1, Math.floor(H * 0.1));
    const tx0 = Math.floor(W * 0.08);
    const tx1 = Math.max(tx0 + 1, Math.floor(W * 0.92));
    for (let y = ty0; y < ty1; y++) {
      for (let x = tx0; x < tx1; x++) {
        const idx = y * W + x;
        topSum += gray[idx];
        topCount++;
        const p = idx * 4;
        if (rgba[p + 2] - rgba[p] > 50 && rgba[p + 2] > 150) topBlueBar++;
      }
    }
    const topMean = topCount ? topSum / topCount : 0;
    const isStandaloneReceipt =
      brightRatio > 0.72 && topMean > 212 && topBlueBar < topCount * 0.14;

    if (isStandaloneReceipt) {
      return [findReceiptRecipientBlurRect(rgba, W, H, 0, 0, W, H)];
    }

    const rects = [];
    const isDarkChat = darkRatio > 0.25;

    // 1. Thanh tiêu đề đoạn chat (Tên + Avatar khách trên đầu) + Thanh ghim ảnh/QR (nếu có)
    const hx1 = Math.round(W * 0.095);
    const hx2 = Math.round(W * 0.745);
    const hy1 = Math.round(H * 0.038);
    let hy2 = Math.round(H * 0.108);

    if (isDarkChat) {
      const sy0 = Math.round(H * 0.108);
      const sy1 = Math.round(H * 0.158);
      const sx0 = Math.round(W * 0.25);
      const sx1 = Math.round(W * 0.95);
      let sSum = 0;
      let sSq = 0;
      let sCnt = 0;
      for (let y = sy0; y < sy1; y++) {
        for (let x = sx0; x < sx1; x++) {
          const v = gray[y * W + x];
          sSum += v;
          sSq += v * v;
          sCnt++;
        }
      }
      if (sCnt > 0) {
        const sMean = sSum / sCnt;
        const sStd = Math.sqrt(Math.max(0, sSq / sCnt - sMean * sMean));
        if (sMean > 33 && sMean < 115 && sStd < 24) {
          hy2 = Math.round(H * 0.162);
          rects.push({
            x: 0,
            y: Math.round(H * 0.094),
            w: Math.round(W * 0.285),
            h: Math.round(H * 0.164) - Math.round(H * 0.094)
          });
        }
      }
    }
    rects.push({ x: hx1, y: hy1, w: hx2 - hx1, h: hy2 - hy1 });

    // 2. Cột Avatar tròn của khách nằm dọc lề trái (x = 1.8%..12.2%, y = 10%..90%)
    const avY0 = Math.round(H * 0.1);
    const avY1 = Math.round(H * 0.9);
    const avX0 = Math.round(W * 0.018);
    const avX1 = Math.round(W * 0.122);

    if (isDarkChat) {
      let runStart = -1;
      for (let y = avY0; y <= avY1; y++) {
        let rowMax = 0;
        if (y < avY1) {
          const rOff = y * W;
          for (let x = avX0; x < avX1; x++) {
            if (gray[rOff + x] > rowMax) rowMax = gray[rOff + x];
          }
        }
        if (rowMax > 28) {
          if (runStart < 0) runStart = y;
        } else if (runStart >= 0) {
          const runLen = y - runStart;
          if (runLen >= 8 && runLen <= Math.round(H * 0.15)) {
            rects.push({
              x: Math.round(W * 0.012),
              y: Math.max(0, runStart - 3),
              w: Math.round(W * 0.114),
              h: runLen + 6
            });
          }
          runStart = -1;
        }
      }
    } else {
      // Chế độ nền sáng (Light Mode / Zalo): so độ lệch so với lề nền trái
      let bgSum = 0;
      let bgCnt = 0;
      const gx0 = Math.max(0, Math.round(W * 0.006));
      const gx1 = Math.max(gx0 + 1, Math.round(W * 0.02));
      for (let y = Math.round(H * 0.15); y < Math.round(H * 0.85); y += 2) {
        for (let x = gx0; x < gx1; x++) {
          bgSum += gray[y * W + x];
          bgCnt++;
        }
      }
      const gutterBg = bgCnt ? bgSum / bgCnt : 242;
      let runStart = -1;
      for (let y = avY0; y <= avY1; y++) {
        let diffPixels = 0;
        if (y < avY1) {
          const rOff = y * W;
          for (let x = avX0; x < avX1; x++) {
            if (Math.abs(gray[rOff + x] - gutterBg) > 22) diffPixels++;
          }
        }
        if (diffPixels >= Math.max(3, Math.floor((avX1 - avX0) * 0.18))) {
          if (runStart < 0) runStart = y;
        } else if (runStart >= 0) {
          const runLen = y - runStart;
          if (runLen >= Math.round(H * 0.024) && runLen <= Math.round(H * 0.095)) {
            rects.push({
              x: Math.round(W * 0.012),
              y: Math.max(0, runStart - 3),
              w: Math.round(W * 0.112),
              h: runLen + 6
            });
          }
          runStart = -1;
        }
      }
    }

    // 3. Thanh nhắc sự kiện/sinh nhật Messenger ngay phía trên khung nhập chat (VD: "Còn 3 ngày nữa đến sinh nhật...")
    if (isDarkChat) {
      const divY0 = Math.round(H * 0.74);
      const divY1 = Math.round(H * 0.86);
      const dx0 = Math.round(W * 0.04);
      const dx1 = Math.round(W * 0.55);
      const dSpan = Math.max(1, dx1 - dx0);

      for (let y = divY0; y < divY1; y++) {
        let rSum = 0;
        let rSq = 0;
        const rOff = y * W;
        for (let x = dx0; x < dx1; x++) {
          const v = gray[rOff + x];
          rSum += v;
          rSq += v * v;
        }
        const rMean = rSum / dSpan;
        const rStd = Math.sqrt(Math.max(0, rSq / dSpan - rMean * rMean));
        if (rMean >= 24 && rMean <= 95 && rStd < 14) {
          let abSum = 0;
          let abCnt = 0;
          const ax0 = Math.round(W * 0.12);
          for (let ay = Math.max(0, y - 12); ay < Math.max(0, y - 3); ay++) {
            const aOff = ay * W;
            for (let ax = ax0; ax < dx1; ax++) {
              abSum += gray[aOff + ax];
              abCnt++;
            }
          }
          if (abCnt > 0 && abSum / abCnt < 13) {
            const endBannerY = Math.round(H * 0.848);
            if (endBannerY > y + 8) {
              rects.push({
                x: Math.round(W * 0.02),
                y: y + 2,
                w: Math.round(W * 0.89),
                h: endBannerY - (y + 2)
              });
            }
            break;
          }
        }
      }
    }

    // 4. Nhận diện các thẻ ảnh sáng màu trong đoạn chat (Trái = QR Bank của khách, Phải = Bill chuyển khoản của Shop)
    const step = 2;
    const gw = Math.ceil(W / step);
    const gh = Math.ceil(H / step);
    const brightGrid = new Uint8Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      const py = Math.min(H - 1, gy * step);
      const rOff = py * W;
      for (let gx = 0; gx < gw; gx++) {
        const px = Math.min(W - 1, gx * step);
        if (gray[rOff + px] > 165) {
          brightGrid[gy * gw + gx] = 1;
        }
      }
    }
    const brightBoxes = extractGridComponents(brightGrid, gw, gh, 2, step, W, H);
    for (const box of brightBoxes) {
      const { bx, by, bw, bh } = box;
      if (bw < W * 0.2 || bh < H * 0.08 || by < H * 0.06) continue;
      // Bỏ qua nếu là toàn bộ nền trắng của giao diện Light Mode
      if (!isDarkChat && bw > W * 0.88 && bh > H * 0.58) continue;

      const centerX = bx + bw * 0.5;
      if (centerX < W * 0.54) {
        // Thẻ bên trái -> Ảnh mã QR Ngân hàng / thông tin TK khách gửi -> Che toàn bộ lòng thẻ
        rects.push({
          x: bx + 3,
          y: by + 3,
          w: Math.max(10, bw - 6),
          h: Math.max(10, bh - 6)
        });
      } else {
        // Thẻ bên phải -> Bill ZaloPay/Bank của Shop -> Giữ nguyên con số tiền, che khu vực Người nhận bên dưới
        rects.push(findReceiptRecipientBlurRect(rgba, W, H, bx, by, bw, bh));
      }
    }

    // 5. Bong bóng tin nhắn SĐT / STK có gạch chân ở cột bên trái
    if (isDarkChat) {
      const bubbleGrid = new Uint8Array(gw * gh);
      const gyStart = Math.floor((H * 0.08) / step);
      const gyEnd = Math.min(gh, Math.ceil((H * 0.9) / step));
      const gxStart = Math.floor((W * 0.105) / step);
      const gxEnd = Math.min(gw, Math.ceil((W * 0.64) / step));
      for (let gy = gyStart; gy < gyEnd; gy++) {
        const py = Math.min(H - 1, gy * step);
        const rOff = py * W;
        for (let gx = gxStart; gx < gxEnd; gx++) {
          const px = Math.min(W - 1, gx * step);
          const v = gray[rOff + px];
          if (v >= 28 && v <= 82) {
            bubbleGrid[gy * gw + gx] = 1;
          }
        }
      }
      const bubbleBoxes = extractGridComponents(bubbleGrid, gw, gh, 0, step, W, H);
      for (const box of bubbleBoxes) {
        const { bx, by, bw, bh } = box;
        if (
          bx < W * 0.105 ||
          bx > W * 0.21 ||
          bw < W * 0.17 ||
          bw > W * 0.48 ||
          bh < H * 0.025 ||
          bh > H * 0.066
        ) {
          continue;
        }
        const uy0 = by + Math.floor(bh * 0.62);
        const uy1 = Math.min(H, by + Math.ceil(bh * 0.88));
        const ux0 = bx + Math.floor(bw * 0.08);
        const ux1 = Math.min(W, bx + Math.ceil(bw * 0.92));
        const totalCols = Math.max(1, ux1 - ux0);
        let brightCols = 0;
        for (let x = ux0; x < ux1; x++) {
          let cMax = 0;
          for (let y = uy0; y < uy1; y++) {
            if (gray[y * W + x] > cMax) cMax = gray[y * W + x];
          }
          if (cMax > 148) brightCols++;
        }
        if (brightCols / totalCols > 0.55) {
          rects.push({
            x: bx + 3,
            y: by + 3,
            w: Math.max(8, bw - 6),
            h: Math.max(8, bh - 6)
          });
        }
      }
    }

    return rects;
  }

  function blurSingleRectInPlace(rgba, W, H, rawRect) {
    const x0 = Math.max(0, Math.floor(rawRect.x));
    const y0 = Math.max(0, Math.floor(rawRect.y));
    const x1 = Math.min(W, Math.ceil(rawRect.x + rawRect.w));
    const y1 = Math.min(H, Math.ceil(rawRect.y + rawRect.h));
    const rw = x1 - x0;
    const rh = y1 - y0;
    if (rw < 3 || rh < 3) return;

    // Bước 1: Pixelate phá hủy hoàn toàn chi tiết chữ & ma trận QR (không thể khôi phục ngược)
    const tile = Math.max(8, Math.round(Math.min(W, H) * 0.02));
    for (let ty = y0; ty < y1; ty += tile) {
      const tyEnd = Math.min(y1, ty + tile);
      for (let tx = x0; tx < x1; tx += tile) {
        const txEnd = Math.min(x1, tx + tile);
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;
        for (let y = ty; y < tyEnd; y++) {
          let p = (y * W + tx) * 4;
          for (let x = tx; x < txEnd; x++, p += 4) {
            rSum += rgba[p];
            gSum += rgba[p + 1];
            bSum += rgba[p + 2];
            cnt++;
          }
        }
        const rAvg = (rSum / cnt) | 0;
        const gAvg = (gSum / cnt) | 0;
        const bAvg = (bSum / cnt) | 0;
        for (let y = ty; y < tyEnd; y++) {
          let p = (y * W + tx) * 4;
          for (let x = tx; x < txEnd; x++, p += 4) {
            rgba[p] = rAvg;
            rgba[p + 1] = gAvg;
            rgba[p + 2] = bAvg;
          }
        }
      }
    }

    // Bước 2: 2 lượt Box Blur ngang + dọc tạo hiệu ứng mờ sương mịn tự nhiên như Gaussian
    const rad = Math.max(5, Math.min(14, Math.round(Math.min(rw, rh, Math.min(W, H) * 0.036) * 0.5)));
    if (rad < 2) return;
    const subLen = rw * rh * 3;
    const bufA = new Uint8Array(subLen);
    const bufB = new Uint8Array(subLen);

    for (let y = 0; y < rh; y++) {
      let srcP = ((y0 + y) * W + x0) * 4;
      let dstP = y * rw * 3;
      for (let x = 0; x < rw; x++, srcP += 4, dstP += 3) {
        bufA[dstP] = rgba[srcP];
        bufA[dstP + 1] = rgba[srcP + 1];
        bufA[dstP + 2] = rgba[srcP + 2];
      }
    }

    const passes = 2;
    const win = rad * 2 + 1;
    for (let pass = 0; pass < passes; pass++) {
      // Ngang O(1) running sum
      for (let y = 0; y < rh; y++) {
        const rowOff = y * rw * 3;
        let rs = bufA[rowOff] * (rad + 1);
        let gs = bufA[rowOff + 1] * (rad + 1);
        let bs = bufA[rowOff + 2] * (rad + 1);
        for (let k = 1; k <= rad; k++) {
          const cx = k < rw ? k : rw - 1;
          const idx = rowOff + cx * 3;
          rs += bufA[idx];
          gs += bufA[idx + 1];
          bs += bufA[idx + 2];
        }
        for (let x = 0; x < rw; x++) {
          const outIdx = rowOff + x * 3;
          bufB[outIdx] = (rs / win) | 0;
          bufB[outIdx + 1] = (gs / win) | 0;
          bufB[outIdx + 2] = (bs / win) | 0;

          const leftX = x - rad > 0 ? x - rad : 0;
          const rightX = x + rad + 1 < rw ? x + rad + 1 : rw - 1;
          const lIdx = rowOff + leftX * 3;
          const rIdx = rowOff + rightX * 3;
          rs += bufA[rIdx] - bufA[lIdx];
          gs += bufA[rIdx + 1] - bufA[lIdx + 1];
          bs += bufA[rIdx + 2] - bufA[lIdx + 2];
        }
      }
      // Dọc O(1) running sum
      const stride = rw * 3;
      for (let x = 0; x < rw; x++) {
        const colOff = x * 3;
        let rs = bufB[colOff] * (rad + 1);
        let gs = bufB[colOff + 1] * (rad + 1);
        let bs = bufB[colOff + 2] * (rad + 1);
        for (let k = 1; k <= rad; k++) {
          const cy = k < rh ? k : rh - 1;
          const idx = cy * stride + colOff;
          rs += bufB[idx];
          gs += bufB[idx + 1];
          bs += bufB[idx + 2];
        }
        for (let y = 0; y < rh; y++) {
          const outIdx = y * stride + colOff;
          bufA[outIdx] = (rs / win) | 0;
          bufA[outIdx + 1] = (gs / win) | 0;
          bufA[outIdx + 2] = (bs / win) | 0;

          const topY = y - rad > 0 ? y - rad : 0;
          const botY = y + rad + 1 < rh ? y + rad + 1 : rh - 1;
          const tIdx = topY * stride + colOff;
          const bIdx = botY * stride + colOff;
          rs += bufB[bIdx] - bufB[tIdx];
          gs += bufB[bIdx + 1] - bufB[tIdx + 1];
          bs += bufB[bIdx + 2] - bufB[tIdx + 2];
        }
      }
    }

    for (let y = 0; y < rh; y++) {
      let dstP = ((y0 + y) * W + x0) * 4;
      let srcP = y * rw * 3;
      for (let x = 0; x < rw; x++, dstP += 4, srcP += 3) {
        rgba[dstP] = bufA[srcP];
        rgba[dstP + 1] = bufA[srcP + 1];
        rgba[dstP + 2] = bufA[srcP + 2];
      }
    }
  }

  function applyRedactionRectsToRgba(rgba, W, H, rects) {
    if (!rgba || !Array.isArray(rects)) return rgba;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r && r.w > 0 && r.h > 0) {
        blurSingleRectInPlace(rgba, W, H, r);
      }
    }
    return rgba;
  }

  window.__adminProofBlurTools = {
    detectSmartAutoBlurRects,
    applyRedactionRectsToRgba
  };

  // DOM Elements cho Kho Ảnh Bằng Chứng Giao Dịch
  const adminProofsUploadedCount = document.getElementById("admin-proofs-uploaded-count");
  const adminProofsDisplayPill = document.getElementById("admin-proofs-display-pill");
  const adminProofsBaseInput = document.getElementById("admin-proofs-base-input");
  const adminProofsSaveBaseBtn = document.getElementById("admin-proofs-save-base-btn");
  const proofsAutoBlurToggle = document.getElementById("proofs-autoblur-toggle");
  const proofsUploadZonePills = document.getElementById("proofs-upload-zone-pills");
  const proofsDropzoneHeading = document.getElementById("proofs-dropzone-heading");
  const proofsDropzone = document.getElementById("proofs-dropzone");
  const proofsFileInput = document.getElementById("proofs-file-input");
  const proofsProgressWrap = document.getElementById("proofs-progress-wrap");
  const proofsProgressLabel = document.getElementById("proofs-progress-label");
  const proofsProgressPct = document.getElementById("proofs-progress-pct");
  const proofsProgressFill = document.getElementById("proofs-progress-fill");

  const proofsStagingWrap = document.getElementById("proofs-staging-wrap");
  const proofsStagingTitle = document.getElementById("proofs-staging-title");
  const proofsStagingGrid = document.getElementById("proofs-staging-grid");
  const proofsQueueBulkCat = document.getElementById("proofs-queue-bulk-cat");
  const proofsClearQueueBtn = document.getElementById("proofs-clear-queue-btn");
  const proofsUploadAllBtn = document.getElementById("proofs-upload-all-btn");
  const proofsUploadBtnLabel = document.getElementById("proofs-upload-btn-label");

  const proofsPublishedSub = document.getElementById("proofs-published-sub");
  const proofsPublishedFilterPills = document.getElementById("proofs-published-filter-pills");
  const proofsPublishedGrid = document.getElementById("proofs-published-grid");
  const proofsSelectPageBtn = document.getElementById("proofs-select-page-btn");
  const proofsMoveSelectedCat = document.getElementById("proofs-move-selected-cat");
  const proofsDeleteSelectedBtn = document.getElementById("proofs-delete-selected-btn");
  const proofsAdminLoadMoreBtn = document.getElementById("proofs-admin-load-more-btn");
  const proofsBulkActionBar = document.getElementById("proofs-bulk-action-bar");
  const proofsBulkCountLabel = document.getElementById("proofs-bulk-count-label");
  const proofsBulkClearSelBtn = document.getElementById("proofs-bulk-clear-sel-btn");

  const brushModal = document.getElementById("proof-brush-modal");
  const brushModalTitle = document.getElementById("brush-modal-title");
  const brushReplaceFileInput = document.getElementById("brush-replace-file-input");
  const brushReplaceFileBtn = document.getElementById("brush-replace-file-btn");
  const brushCategorySelect = document.getElementById("brush-category-select");
  const brushAutoblurWrap = document.getElementById("brush-autoblur-wrap");
  const brushCloseBtn = document.getElementById("brush-close-btn");
  const brushItemAutoBlur = document.getElementById("brush-item-autoblur");
  const brushSizeSelect = document.getElementById("brush-size-select");
  const brushUndoBtn = document.getElementById("brush-undo-btn");
  const brushResetManualBtn = document.getElementById("brush-reset-manual-btn");
  const brushCanvas = document.getElementById("proof-brush-canvas");
  const brushApplyBtn = document.getElementById("brush-apply-btn");

  const PROOF_ZONE_LABELS = {
    jollibee: "Voucher Jollibee",
    grabmart: "Voucher GrabMart",
    overwatch: "Overwatch Coins",
    roblox: "Giftcard Roblox",
    general: "Chung"
  };
  const PROOF_ZONE_SHORT = {
    jollibee: "Jollibee",
    grabmart: "GrabMart",
    overwatch: "Overwatch",
    roblox: "Roblox",
    general: "Chung"
  };

  let currentUploadZone = "jollibee";
  let activeAdminPubFilter = "all";
  let adminCategoryCounts = { all: 0, jollibee: 0, grabmart: 0, overwatch: 0, roblox: 0, general: 0 };
  let stagingQueue = [];
  let publishedProofs = [];
  let selectedPublishedIds = new Set();
  let adminProofsPage = 1;
  let adminProofsHasMore = false;
  let adminProofsFilteredTotal = 0;
  let adminProofsTotalItems = 0;
  let adminProofsBaseCount = 0;
  let isProofsBusy = false;

  // Trạng thái cho Modal Phóng To, Đổi Khu, Thay Ảnh & Bút Quẹt Thủ Công (dùng chung cho Hàng đợi & Ảnh đã đăng)
  let editingQueueItem = null;
  let editingPublishedItem = null;
  let editingOriginalImageData = null;
  let editingAutoRects = [];
  let editingCanToggleAutoBlur = true;
  let editingReplacedFile = null;
  let publishedImageDirty = false;
  let editingManualStrokes = [];
  let activeBrushStroke = null;

  function setProofsProgress(visible, labelText, pct) {
    if (!proofsProgressWrap) return;
    proofsProgressWrap.style.display = visible ? "block" : "none";
    if (visible) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
      if (proofsProgressLabel) proofsProgressLabel.textContent = labelText || "";
      if (proofsProgressPct) proofsProgressPct.textContent = `${clamped}%`;
      if (proofsProgressFill) proofsProgressFill.style.width = `${clamped}%`;
    }
  }

  function decodeFileToImage(file) {
    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error("Không đọc được tệp hình ảnh."));
      };
      img.src = objUrl;
    });
  }

  function decodeUrlToImage(srcUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Không tải được ảnh đã đăng từ máy chủ."));
      img.src = srcUrl;
    });
  }

  function encodeCanvasToWebpOrJpeg(canvas) {
    let dataUrl = canvas.toDataURL("image/webp", 0.8);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    }
    const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);
    return { dataUrl, approxBytes };
  }

  async function processSingleProofFile(file, useAutoBlur) {
    const img = await decodeFileToImage(file);
    const maxDim = 1280;
    let w = img.naturalWidth || img.width || 473;
    let h = img.naturalHeight || img.height || 1024;
    if (h > maxDim || w > maxDim) {
      const scale = Math.min(maxDim / w, maxDim / h);
      w = Math.max(80, Math.round(w * scale));
      h = Math.max(80, Math.round(h * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const autoRects = detectSmartAutoBlurRects(imgData.data, w, h);
    if (useAutoBlur && autoRects.length > 0) {
      applyRedactionRectsToRgba(imgData.data, w, h, autoRects);
      ctx.putImageData(imgData, 0, 0);
    }

    const encoded = encodeCanvasToWebpOrJpeg(canvas);
    return {
      tempId: `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      category: currentUploadZone,
      width: w,
      height: h,
      autoBlurEnabled: Boolean(useAutoBlur),
      autoRects,
      manualStrokes: [],
      dataUrl: encoded.dataUrl,
      approxBytes: encoded.approxBytes
    };
  }

  function renderCategorySelectOptions(selectedCat) {
    const cur = PROOF_ZONE_SHORT[selectedCat] ? selectedCat : "general";
    return Object.keys(PROOF_ZONE_SHORT)
      .map(
        (key) =>
          `<option value="${key}" ${key === cur ? "selected" : ""}>Khu: ${PROOF_ZONE_SHORT[key]}</option>`
      )
      .join("");
  }

  function renderStagingQueue() {
    if (!proofsStagingWrap || !proofsStagingGrid) return;
    if (stagingQueue.length === 0) {
      proofsStagingWrap.style.display = "none";
      proofsStagingGrid.innerHTML = "";
      return;
    }
    proofsStagingWrap.style.display = "block";
    const totalKb = Math.round(
      stagingQueue.reduce((acc, it) => acc + (it.approxBytes || 0), 0) / 1024
    );
    if (proofsStagingTitle) {
      proofsStagingTitle.textContent = `Hàng đợi chuẩn bị đăng: ${adminVndFormatter.format(stagingQueue.length)} ảnh (~${adminVndFormatter.format(totalKb)} KB)`;
    }
    if (proofsUploadBtnLabel) {
      proofsUploadBtnLabel.textContent = `Đăng tất cả (${adminVndFormatter.format(stagingQueue.length)} ảnh) lên Web`;
    }

    proofsStagingGrid.innerHTML = stagingQueue
      .map((item) => {
        const kb = Math.max(1, Math.round((item.approxBytes || 0) / 1024));
        const regionsCount =
          (item.autoBlurEnabled ? item.autoRects.length : 0) + item.manualStrokes.length;
        const badgeText = regionsCount > 0 ? `Đã che ${regionsCount} vùng • ${kb}KB` : `Gốc • ${kb}KB`;
        return `
          <div class="proof-admin-item" data-queue-id="${escapeAttr(item.tempId)}">
            <div class="proof-admin-thumb-wrap">
              <img src="${item.dataUrl}" alt="Xem trước ảnh giao dịch" loading="lazy" decoding="async" />
              <span class="proof-admin-badge">${escapeAttr(badgeText)}</span>
              <button type="button" class="proof-admin-remove-x" data-remove-queue="${escapeAttr(item.tempId)}" title="Bỏ ảnh này khỏi hàng đợi">✕</button>
            </div>
            <div class="proof-admin-foot" style="flex-direction:column; gap:5px;">
              <select class="proof-item-cat-sel" data-cat-queue="${escapeAttr(item.tempId)}" aria-label="Chọn khu vực cho ảnh này">
                ${renderCategorySelectOptions(item.category)}
              </select>
              <button type="button" class="proof-mini-btn" data-edit-queue="${escapeAttr(item.tempId)}">Quẹt che thêm / Sửa</button>
            </div>
          </div>
        `;
      })
      .join("");

    proofsStagingGrid.querySelectorAll("[data-cat-queue]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const qId = sel.getAttribute("data-cat-queue");
        const found = stagingQueue.find((it) => it.tempId === qId);
        if (found) {
          found.category = sel.value;
        }
      });
    });

    proofsStagingGrid.querySelectorAll("[data-remove-queue]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isProofsBusy) return;
        const qId = btn.getAttribute("data-remove-queue");
        stagingQueue = stagingQueue.filter((it) => it.tempId !== qId);
        renderStagingQueue();
      });
    });

    proofsStagingGrid.querySelectorAll("[data-edit-queue]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isProofsBusy) return;
        const qId = btn.getAttribute("data-edit-queue");
        const found = stagingQueue.find((it) => it.tempId === qId);
        if (found) openBrushModalForQueueItem(found);
      });
    });
  }

  async function enqueueProofFiles(fileList) {
    if (isProofsBusy) return;
    const files = Array.from(fileList || []).filter(
      (f) => f && typeof f.type === "string" && f.type.startsWith("image/")
    );
    if (files.length === 0) {
      showToast("Vui lòng chọn tệp hình ảnh hợp lệ (.jpg, .png, .webp).", true);
      return;
    }

    isProofsBusy = true;
    const useAuto = !proofsAutoBlurToggle || proofsAutoBlurToggle.checked;
    let done = 0;
    let skipped = 0;
    setProofsProgress(true, `Đang tự động che mờ & nén WebP: 0 / ${files.length} ảnh...`, 0);

    try {
      for (let i = 0; i < files.length; i++) {
        try {
          const processed = await processSingleProofFile(files[i], useAuto);
          stagingQueue.push(processed);
        } catch (_) {
          skipped++;
        }
        done++;
        if (done % 3 === 0 || done === files.length) {
          setProofsProgress(
            true,
            `Đang tự động che mờ & nén WebP: ${done} / ${files.length} ảnh...`,
            (done / files.length) * 100
          );
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      renderStagingQueue();
      showToast(
        skipped > 0
          ? `Đã xử lý ${done - skipped} ảnh (bỏ qua ${skipped} tệp lỗi). Kiểm tra rồi bấm Đăng tất cả!`
          : `Đã tự động che mờ & nén nhẹ ${done} ảnh! Bấm "Đăng tất cả" để đưa lên web.`
      );
    } finally {
      setProofsProgress(false, "", 0);
      isProofsBusy = false;
      if (proofsFileInput) proofsFileInput.value = "";
    }
  }

  function isBrushEditingActive() {
    return Boolean(editingQueueItem || editingPublishedItem);
  }

  function redrawBrushCanvas() {
    if (!brushCanvas || !editingOriginalImageData || !isBrushEditingActive()) return;
    const ctx = brushCanvas.getContext("2d", { willReadFrequently: true });
    const w = brushCanvas.width;
    const h = brushCanvas.height;
    const working = new ImageData(
      new Uint8ClampedArray(editingOriginalImageData.data),
      w,
      h
    );

    const rects = [];
    if (editingCanToggleAutoBlur && brushItemAutoBlur && brushItemAutoBlur.checked) {
      for (const r of editingAutoRects) rects.push(r);
    }
    for (const stroke of editingManualStrokes) {
      for (const dab of stroke) rects.push(dab);
    }
    if (activeBrushStroke) {
      for (const dab of activeBrushStroke) rects.push(dab);
    }

    if (rects.length > 0) {
      applyRedactionRectsToRgba(working.data, w, h, rects);
    }
    ctx.putImageData(working, 0, 0);
  }

  async function openBrushModalForQueueItem(item) {
    if (!brushModal || !brushCanvas) return;
    try {
      const img = await decodeFileToImage(item.file);
      brushCanvas.width = item.width;
      brushCanvas.height = item.height;
      const ctx = brushCanvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, item.width, item.height);
      editingOriginalImageData = ctx.getImageData(0, 0, item.width, item.height);
      editingQueueItem = item;
      editingPublishedItem = null;
      editingAutoRects = Array.isArray(item.autoRects) ? item.autoRects.slice() : [];
      editingCanToggleAutoBlur = true;
      editingReplacedFile = null;
      publishedImageDirty = false;
      editingManualStrokes = item.manualStrokes.map((s) => s.slice());
      activeBrushStroke = null;
      if (brushModalTitle) {
        brushModalTitle.textContent = "Kiểm tra, Đổi khu & Quẹt làm mờ bổ sung (Hàng đợi)";
      }
      if (brushCategorySelect) {
        brushCategorySelect.value = PROOF_ZONE_SHORT[item.category] ? item.category : "general";
      }
      if (brushAutoblurWrap) brushAutoblurWrap.style.display = "inline-flex";
      if (brushItemAutoBlur) brushItemAutoBlur.checked = Boolean(item.autoBlurEnabled);
      if (brushApplyBtn) brushApplyBtn.textContent = "Áp dụng cho ảnh này";
      redrawBrushCanvas();
      brushModal.classList.add("active");
    } catch (_) {
      showToast("Không mở được ảnh gốc để chỉnh sửa.", true);
    }
  }

  async function openBrushModalForPublishedItem(pubItem) {
    if (!brushModal || !brushCanvas || !pubItem) return;
    try {
      const img = await decodeUrlToImage(pubItem.url);
      const w = img.naturalWidth || img.width || pubItem.width || 473;
      const h = img.naturalHeight || img.height || pubItem.height || 1024;
      brushCanvas.width = w;
      brushCanvas.height = h;
      const ctx = brushCanvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      editingOriginalImageData = ctx.getImageData(0, 0, w, h);
      editingPublishedItem = pubItem;
      editingQueueItem = null;
      editingAutoRects = [];
      editingCanToggleAutoBlur = false;
      editingReplacedFile = null;
      publishedImageDirty = false;
      editingManualStrokes = [];
      activeBrushStroke = null;
      if (brushModalTitle) {
        brushModalTitle.textContent = "Phóng to Kiểm tra, Đổi khu & Sửa Bill đã đăng";
      }
      if (brushCategorySelect) {
        brushCategorySelect.value = PROOF_ZONE_SHORT[pubItem.category] ? pubItem.category : "general";
      }
      if (brushAutoblurWrap) brushAutoblurWrap.style.display = "none";
      if (brushApplyBtn) brushApplyBtn.textContent = "Lưu cập nhật lên Website";
      redrawBrushCanvas();
      brushModal.classList.add("active");
    } catch (_) {
      showToast("Không tải được ảnh giao dịch đã đăng để chỉnh sửa.", true);
    }
  }

  async function loadReplacementFileIntoBrushModal(file) {
    if (!file || !brushCanvas || !isBrushEditingActive()) return;
    try {
      const img = await decodeFileToImage(file);
      const maxDim = 1280;
      let w = img.naturalWidth || img.width || 473;
      let h = img.naturalHeight || img.height || 1024;
      if (h > maxDim || w > maxDim) {
        const scale = Math.min(maxDim / w, maxDim / h);
        w = Math.max(80, Math.round(w * scale));
        h = Math.max(80, Math.round(h * scale));
      }
      brushCanvas.width = w;
      brushCanvas.height = h;
      const ctx = brushCanvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      editingOriginalImageData = ctx.getImageData(0, 0, w, h);
      editingAutoRects = detectSmartAutoBlurRects(editingOriginalImageData.data, w, h);
      editingCanToggleAutoBlur = true;
      editingReplacedFile = file;
      publishedImageDirty = true;
      editingManualStrokes = [];
      activeBrushStroke = null;
      if (brushAutoblurWrap) brushAutoblurWrap.style.display = "inline-flex";
      if (brushItemAutoBlur) {
        brushItemAutoBlur.checked = !proofsAutoBlurToggle || proofsAutoBlurToggle.checked;
      }
      redrawBrushCanvas();
      showToast("Đã nạp ảnh mới & tự động che mờ thông tin khách — kiểm tra rồi bấm Lưu!");
    } catch (_) {
      showToast("Không đọc được tệp ảnh thay thế.", true);
    } finally {
      if (brushReplaceFileInput) brushReplaceFileInput.value = "";
    }
  }

  function closeBrushModal() {
    if (!brushModal) return;
    brushModal.classList.remove("active");
    editingQueueItem = null;
    editingPublishedItem = null;
    editingOriginalImageData = null;
    editingAutoRects = [];
    editingReplacedFile = null;
    publishedImageDirty = false;
    editingManualStrokes = [];
    activeBrushStroke = null;
  }

  function getCanvasCoordsFromPointer(e) {
    if (!brushCanvas) return { x: 0, y: 0 };
    const rect = brushCanvas.getBoundingClientRect();
    const scaleX = brushCanvas.width / Math.max(1, rect.width);
    const scaleY = brushCanvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function addBrushDabAt(pt) {
    if (!activeBrushStroke) return;
    const size = Math.max(16, Number(brushSizeSelect && brushSizeSelect.value) || 38);
    const last = activeBrushStroke[activeBrushStroke.length - 1];
    if (last) {
      const lx = last.x + last.w * 0.5;
      const ly = last.y + last.h * 0.5;
      const dist = Math.hypot(pt.x - lx, pt.y - ly);
      if (dist < size * 0.28) return;
      const steps = Math.min(12, Math.ceil(dist / (size * 0.35)));
      for (let s = 1; s <= steps; s++) {
        const ix = lx + ((pt.x - lx) * s) / steps;
        const iy = ly + ((pt.y - ly) * s) / steps;
        activeBrushStroke.push({ x: ix - size * 0.5, y: iy - size * 0.5, w: size, h: size });
      }
    } else {
      activeBrushStroke.push({ x: pt.x - size * 0.5, y: pt.y - size * 0.5, w: size, h: size });
    }
    redrawBrushCanvas();
  }

  if (brushCanvas && typeof brushCanvas.addEventListener === "function") {
    brushCanvas.addEventListener("pointerdown", (e) => {
      if (!isBrushEditingActive()) return;
      e.preventDefault();
      if (typeof brushCanvas.setPointerCapture === "function") {
        try {
          brushCanvas.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      activeBrushStroke = [];
      addBrushDabAt(getCanvasCoordsFromPointer(e));
    });
    brushCanvas.addEventListener("pointermove", (e) => {
      if (!activeBrushStroke || !isBrushEditingActive()) return;
      e.preventDefault();
      addBrushDabAt(getCanvasCoordsFromPointer(e));
    });
    const finishStroke = () => {
      if (!activeBrushStroke) return;
      if (activeBrushStroke.length > 0) {
        editingManualStrokes.push(activeBrushStroke);
      }
      activeBrushStroke = null;
      redrawBrushCanvas();
    };
    brushCanvas.addEventListener("pointerup", finishStroke);
    brushCanvas.addEventListener("pointercancel", finishStroke);
  }

  if (brushReplaceFileBtn && brushReplaceFileInput) {
    brushReplaceFileBtn.addEventListener("click", () => {
      if (!isProofsBusy && isBrushEditingActive()) {
        brushReplaceFileInput.click();
      }
    });
    brushReplaceFileInput.addEventListener("change", () => {
      const f = brushReplaceFileInput.files && brushReplaceFileInput.files[0];
      if (f) {
        loadReplacementFileIntoBrushModal(f);
      }
    });
  }

  if (brushItemAutoBlur) {
    brushItemAutoBlur.addEventListener("change", () => {
      if (editingPublishedItem) publishedImageDirty = true;
      redrawBrushCanvas();
    });
  }
  if (brushUndoBtn) {
    brushUndoBtn.addEventListener("click", () => {
      if (editingManualStrokes.length > 0) {
        editingManualStrokes.pop();
        redrawBrushCanvas();
      }
    });
  }
  if (brushResetManualBtn) {
    brushResetManualBtn.addEventListener("click", () => {
      editingManualStrokes = [];
      redrawBrushCanvas();
    });
  }
  if (brushCloseBtn) {
    brushCloseBtn.addEventListener("click", closeBrushModal);
  }
  if (brushModal && typeof brushModal.addEventListener === "function") {
    brushModal.addEventListener("click", (e) => {
      if (e.target === brushModal && !isProofsBusy) {
        closeBrushModal();
      }
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isBrushEditingActive() && !isProofsBusy) {
      e.preventDefault();
      closeBrushModal();
    }
  });
  if (brushApplyBtn) {
    brushApplyBtn.addEventListener("click", async () => {
      if (!brushCanvas || isProofsBusy) return;

      if (editingQueueItem) {
        if (editingReplacedFile) {
          editingQueueItem.file = editingReplacedFile;
          editingQueueItem.width = brushCanvas.width;
          editingQueueItem.height = brushCanvas.height;
          editingQueueItem.autoRects = editingAutoRects.slice();
        }
        if (brushCategorySelect && brushCategorySelect.value) {
          editingQueueItem.category = brushCategorySelect.value;
        }
        editingQueueItem.autoBlurEnabled = Boolean(brushItemAutoBlur && brushItemAutoBlur.checked);
        editingQueueItem.manualStrokes = editingManualStrokes.map((s) => s.slice());
        redrawBrushCanvas();
        const encoded = encodeCanvasToWebpOrJpeg(brushCanvas);
        editingQueueItem.dataUrl = encoded.dataUrl;
        editingQueueItem.approxBytes = encoded.approxBytes;
        closeBrushModal();
        renderStagingQueue();
        showToast("Đã cập nhật khu vực & vùng làm mờ cho ảnh trong hàng đợi!");
        return;
      }

      if (editingPublishedItem) {
        const targetId = editingPublishedItem.id;
        const nextCat =
          (brushCategorySelect && brushCategorySelect.value) || editingPublishedItem.category || "general";
        const hasPixelChanges = publishedImageDirty || editingManualStrokes.length > 0;
        const payload = {
          action: "update_item",
          ...buildAdminAuthFields(),
          id: targetId,
          category: nextCat
        };
        if (hasPixelChanges) {
          redrawBrushCanvas();
          const encoded = encodeCanvasToWebpOrJpeg(brushCanvas);
          payload.dataUrl = encoded.dataUrl;
          payload.width = brushCanvas.width;
          payload.height = brushCanvas.height;
        }

        isProofsBusy = true;
        brushApplyBtn.disabled = true;
        try {
          const resp = await fetch("/api/proofs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          const json = await resp.json();
          if (!resp.ok || !json.ok) {
            if (resp.status === 401) {
              closeBrushModal();
              handleSessionUnauthorized(json && json.error);
            } else {
              showToast((json && json.error) || "Không lưu được chỉnh sửa ảnh giao dịch.", true);
            }
            return;
          }
          if (json.categoryCounts && typeof json.categoryCounts === "object") {
            adminCategoryCounts = json.categoryCounts;
          }
          closeBrushModal();
          await loadAdminPublishedProofs(true);
          showToast(
            hasPixelChanges
              ? `Đã cập nhật ảnh mới & khu ${PROOF_ZONE_LABELS[nextCat] || nextCat}!`
              : `Đã chuyển ảnh sang khu ${PROOF_ZONE_LABELS[nextCat] || nextCat}!`
          );
        } catch (_) {
          showToast("Lỗi kết nối khi lưu chỉnh sửa ảnh giao dịch.", true);
        } finally {
          isProofsBusy = false;
          brushApplyBtn.disabled = false;
        }
      }
    });
  }

  function syncAdminProofsStatsUI() {
    if (adminProofsUploadedCount) {
      adminProofsUploadedCount.textContent = adminVndFormatter.format(adminProofsTotalItems);
    }
    const displayTotal = adminProofsBaseCount + adminProofsTotalItems;
    if (adminProofsDisplayPill) {
      adminProofsDisplayPill.textContent =
        adminProofsBaseCount > 0
          ? `(Huy hiệu tổng hiển thị: ${adminVndFormatter.format(displayTotal)} giao dịch)`
          : "";
    }
    if (adminProofsBaseInput && document.activeElement !== adminProofsBaseInput) {
      adminProofsBaseInput.value = String(adminProofsBaseCount);
    }
    if (proofsPublishedFilterPills && typeof proofsPublishedFilterPills.querySelectorAll === "function") {
      proofsPublishedFilterPills.querySelectorAll("[data-pub-count]").forEach((badge) => {
        const key = badge.getAttribute("data-pub-count") || "all";
        const val = key === "all" ? adminProofsTotalItems : Number(adminCategoryCounts[key]) || 0;
        badge.textContent = adminVndFormatter.format(val);
      });
      proofsPublishedFilterPills.querySelectorAll("[data-pub-filter]").forEach((btn) => {
        const key = btn.getAttribute("data-pub-filter") || "all";
        btn.classList.toggle("active", key === activeAdminPubFilter);
      });
    }
  }

  function syncSelectedPublishedButtons() {
    const cnt = selectedPublishedIds.size;
    if (proofsDeleteSelectedBtn) {
      proofsDeleteSelectedBtn.style.display = cnt > 0 ? "inline-flex" : "none";
      proofsDeleteSelectedBtn.textContent = `Xóa mục đã chọn (${cnt})`;
    }
    if (proofsMoveSelectedCat) {
      proofsMoveSelectedCat.style.display = cnt > 0 ? "inline-flex" : "none";
    }
    if (proofsBulkActionBar) {
      proofsBulkActionBar.style.display = cnt > 0 ? "flex" : "none";
    }
    if (proofsBulkCountLabel) {
      proofsBulkCountLabel.textContent = `Đang chọn ${cnt} ảnh:`;
    }
    if (proofsSelectPageBtn) {
      proofsSelectPageBtn.style.display = publishedProofs.length > 0 ? "inline-flex" : "none";
      const allSelected =
        publishedProofs.length > 0 && publishedProofs.every((p) => selectedPublishedIds.has(p.id));
      proofsSelectPageBtn.textContent = allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả đang hiện";
    }
  }

  function renderAdminPublishedProofs() {
    if (!proofsPublishedGrid) return;
    syncAdminProofsStatsUI();

    if (proofsPublishedSub) {
      if (adminProofsTotalItems === 0) {
        proofsPublishedSub.textContent =
          "Chưa có ảnh giao dịch nào được đăng. Chọn khu vực rồi kéo thả ảnh vào khung phía trên để bắt đầu!";
      } else if (activeAdminPubFilter === "all") {
        proofsPublishedSub.textContent = `Đang hiển thị ${publishedProofs.length} / ${adminVndFormatter.format(adminProofsTotalItems)} ảnh trên tất cả khu vực. Lỡ đăng nhầm khu có thể đổi trực tiếp ở ô Khu ngay dưới từng ảnh.`;
      } else {
        const zoneName = PROOF_ZONE_LABELS[activeAdminPubFilter] || activeAdminPubFilter;
        proofsPublishedSub.textContent = `Khu ${zoneName}: đang hiển thị ${publishedProofs.length} / ${adminVndFormatter.format(adminProofsFilteredTotal)} ảnh. Đổi khu ngay dưới từng ảnh nếu thả nhầm.`;
      }
    }
    if (proofsAdminLoadMoreBtn) {
      proofsAdminLoadMoreBtn.style.display = adminProofsHasMore ? "inline-flex" : "none";
    }

    proofsPublishedGrid.innerHTML = publishedProofs
      .map((item) => {
        const checked = selectedPublishedIds.has(item.id);
        const catLabel = PROOF_ZONE_SHORT[item.category] || "Chung";
        return `
          <div class="proof-admin-item ${checked ? "is-selected" : ""}" data-pub-id="${escapeAttr(item.id)}">
            <div class="proof-admin-thumb-wrap is-clickable-thumb" data-open-pub="${escapeAttr(item.id)}" title="Bấm vào ảnh để phóng to kiểm tra rõ chữ, đổi khu hoặc quẹt che thêm">
              <input type="checkbox" class="proof-admin-select-chk" data-chk-proof="${escapeAttr(item.id)}" ${checked ? "checked" : ""} aria-label="Chọn ảnh" />
              <span class="proof-cat-chip">${escapeAttr(catLabel)}</span>
              <img src="${escapeAttr(item.url)}" alt="Ảnh bằng chứng đã đăng" loading="lazy" decoding="async" />
              <span class="proof-thumb-zoom-hint">Phóng to / Sửa</span>
            </div>
            <div class="proof-admin-foot" style="flex-direction:column; gap:5px;">
              <select class="proof-item-cat-sel" data-pub-cat-sel="${escapeAttr(item.id)}" aria-label="Đổi khu vực loại thẻ cho ảnh đã đăng này">
                ${renderCategorySelectOptions(item.category)}
              </select>
              <div style="display:flex; gap:5px; width:100%;">
                <button type="button" class="proof-mini-btn" data-edit-pub="${escapeAttr(item.id)}">Sửa / Che thêm</button>
                <button type="button" class="proof-mini-btn is-del" data-del-proof="${escapeAttr(item.id)}" title="Xóa ảnh này">Xóa</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    proofsPublishedGrid.querySelectorAll("[data-chk-proof]").forEach((chk) => {
      chk.addEventListener("click", (e) => {
        e.stopPropagation();
      });
      chk.addEventListener("change", () => {
        const id = chk.getAttribute("data-chk-proof");
        if (!id) return;
        if (chk.checked) selectedPublishedIds.add(id);
        else selectedPublishedIds.delete(id);
        const card = chk.closest ? chk.closest(".proof-admin-item") : null;
        if (card && card.classList) card.classList.toggle("is-selected", chk.checked);
        syncSelectedPublishedButtons();
      });
    });

    proofsPublishedGrid.querySelectorAll("[data-pub-cat-sel]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const id = sel.getAttribute("data-pub-cat-sel");
        const nextCat = sel.value;
        const found = publishedProofs.find((it) => it.id === id);
        if (!id || !nextCat || !found) return;
        if (isProofsBusy) {
          sel.value = found.category || "general";
          return;
        }
        const prevCat = found.category || "general";
        if (nextCat === prevCat) return;
        sel.disabled = true;
        const ok = await movePublishedProofIdsToCategory([id], nextCat, { singleInPlace: true });
        if (!ok) {
          sel.value = prevCat;
        }
        sel.disabled = false;
      });
    });

    const handleOpenPublishedEditor = (id) => {
      if (!id || isProofsBusy) return;
      const found = publishedProofs.find((it) => it.id === id);
      if (found) openBrushModalForPublishedItem(found);
    };

    proofsPublishedGrid.querySelectorAll("[data-open-pub]").forEach((thumb) => {
      thumb.addEventListener("click", (e) => {
        if (e.target && e.target.matches && e.target.matches("[data-chk-proof]")) return;
        handleOpenPublishedEditor(thumb.getAttribute("data-open-pub"));
      });
    });

    proofsPublishedGrid.querySelectorAll("[data-edit-pub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        handleOpenPublishedEditor(btn.getAttribute("data-edit-pub"));
      });
    });

    proofsPublishedGrid.querySelectorAll("[data-del-proof]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-proof");
        if (!id || isProofsBusy) return;
        if (!window.confirm("Xóa tấm ảnh giao dịch này khỏi website?")) return;
        deletePublishedProofIds([id]);
      });
    });

    syncSelectedPublishedButtons();
  }

  async function loadAdminPublishedProofs(reset) {
    if (!proofsPublishedGrid) return;
    const nextPage = reset ? 1 : adminProofsPage + 1;
    const catParam = encodeURIComponent(activeAdminPubFilter || "all");
    try {
      const resp = await fetch(`/api/proofs?page=${nextPage}&limit=24&category=${catParam}`, {
        cache: "no-store"
      });
      if (!resp.ok) return;
      const json = await resp.json();
      if (!json || !json.ok || !Array.isArray(json.items)) return;

      adminProofsPage = nextPage;
      adminProofsTotalItems = Number(json.totalItems) || 0;
      adminProofsFilteredTotal =
        json.filteredTotal !== undefined ? Number(json.filteredTotal) || 0 : adminProofsTotalItems;
      adminProofsBaseCount = Number(json.baseCount) || 0;
      if (json.categoryCounts && typeof json.categoryCounts === "object") {
        adminCategoryCounts = json.categoryCounts;
      }
      adminProofsHasMore = Boolean(json.hasMore);
      if (reset) {
        publishedProofs = json.items;
        selectedPublishedIds.clear();
      } else {
        publishedProofs = publishedProofs.concat(json.items);
      }
      renderAdminPublishedProofs();
    } catch (_) {}
  }

  async function movePublishedProofIdsToCategory(ids, nextCat, options) {
    if (!ids.length || !nextCat || isProofsBusy) return false;
    const opts = options || {};
    isProofsBusy = true;
    try {
      const resp = await fetch("/api/proofs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_category",
          ...buildAdminAuthFields(),
          ids,
          category: nextCat
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else showToast((json && json.error) || "Không chuyển được khu vực.", true);
        return false;
      }
      if (json.categoryCounts && typeof json.categoryCounts === "object") {
        adminCategoryCounts = json.categoryCounts;
      }
      if (opts.singleInPlace && ids.length === 1 && activeAdminPubFilter === "all") {
        const item = publishedProofs.find((it) => it.id === ids[0]);
        if (item) {
          item.category = nextCat;
        }
        const cardEl = proofsPublishedGrid && proofsPublishedGrid.querySelector(`[data-pub-id="${ids[0]}"]`);
        const chipEl = cardEl && cardEl.querySelector(".proof-cat-chip");
        if (chipEl) {
          chipEl.textContent = PROOF_ZONE_SHORT[nextCat] || "Chung";
        }
        syncAdminProofsStatsUI();
      } else {
        selectedPublishedIds.clear();
        await loadAdminPublishedProofs(true);
      }
      showToast(
        ids.length === 1
          ? `Đã chuyển ảnh sang khu ${PROOF_ZONE_LABELS[nextCat] || nextCat}!`
          : `Đã chuyển ${json.updatedCount || ids.length} ảnh sang khu ${PROOF_ZONE_LABELS[nextCat] || nextCat}!`
      );
      return true;
    } catch (_) {
      showToast("Lỗi kết nối khi đổi khu vực ảnh.", true);
      return false;
    } finally {
      isProofsBusy = false;
      if (proofsMoveSelectedCat) proofsMoveSelectedCat.value = "";
    }
  }

  async function deletePublishedProofIds(ids) {
    if (!ids.length || isProofsBusy) return;
    isProofsBusy = true;
    try {
      const resp = await fetch("/api/proofs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          ...buildAdminAuthFields(),
          ids
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) handleSessionUnauthorized(json && json.error);
        else showToast((json && json.error) || "Không xóa được ảnh.", true);
        return;
      }
      const removedSet = new Set(ids);
      publishedProofs = publishedProofs.filter((it) => !removedSet.has(it.id));
      ids.forEach((id) => selectedPublishedIds.delete(id));
      adminProofsTotalItems = Number(json.totalItems) || 0;
      adminProofsBaseCount = Number(json.baseCount) || 0;
      if (json.categoryCounts && typeof json.categoryCounts === "object") {
        adminCategoryCounts = json.categoryCounts;
      }
      adminProofsFilteredTotal = Math.max(0, adminProofsFilteredTotal - (json.deletedCount || ids.length));
      renderAdminPublishedProofs();
      showToast(`Đã xóa ${json.deletedCount || ids.length} ảnh khỏi website.`);
    } catch (_) {
      showToast("Lỗi kết nối khi xóa ảnh.", true);
    } finally {
      isProofsBusy = false;
    }
  }

  if (proofsUploadZonePills && typeof proofsUploadZonePills.querySelectorAll === "function") {
    proofsUploadZonePills.querySelectorAll("[data-upload-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const z = btn.getAttribute("data-upload-zone") || "general";
        currentUploadZone = z;
        proofsUploadZonePills.querySelectorAll("[data-upload-zone]").forEach((el) => {
          el.classList.toggle("active", el === btn);
        });
        if (proofsDropzoneHeading) {
          proofsDropzoneHeading.textContent = `Thả ảnh vào khu: ${PROOF_ZONE_LABELS[z] || z} (hoặc bấm để chọn tệp)`;
        }
      });
    });
  }

  if (proofsQueueBulkCat) {
    proofsQueueBulkCat.addEventListener("change", () => {
      const targetCat = proofsQueueBulkCat.value;
      if (!targetCat || stagingQueue.length === 0) {
        proofsQueueBulkCat.value = "";
        return;
      }
      stagingQueue.forEach((it) => {
        it.category = targetCat;
      });
      proofsQueueBulkCat.value = "";
      renderStagingQueue();
      showToast(`Đã đổi toàn bộ hàng đợi sang khu ${PROOF_ZONE_LABELS[targetCat] || targetCat}.`);
    });
  }

  if (proofsPublishedFilterPills && typeof proofsPublishedFilterPills.querySelectorAll === "function") {
    proofsPublishedFilterPills.querySelectorAll("[data-pub-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isProofsBusy) return;
        const nextFilter = btn.getAttribute("data-pub-filter") || "all";
        if (nextFilter === activeAdminPubFilter) return;
        activeAdminPubFilter = nextFilter;
        loadAdminPublishedProofs(true);
      });
    });
  }

  if (proofsMoveSelectedCat) {
    proofsMoveSelectedCat.addEventListener("change", () => {
      const nextCat = proofsMoveSelectedCat.value;
      const ids = Array.from(selectedPublishedIds);
      if (!nextCat || !ids.length || isProofsBusy) {
        proofsMoveSelectedCat.value = "";
        return;
      }
      movePublishedProofIdsToCategory(ids, nextCat);
    });
  }

  if (proofsBulkActionBar && typeof proofsBulkActionBar.querySelectorAll === "function") {
    proofsBulkActionBar.querySelectorAll("[data-bulk-move-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextCat = btn.getAttribute("data-bulk-move-zone");
        const ids = Array.from(selectedPublishedIds);
        if (!nextCat || !ids.length || isProofsBusy) return;
        movePublishedProofIdsToCategory(ids, nextCat);
      });
    });
  }

  if (proofsBulkClearSelBtn) {
    proofsBulkClearSelBtn.addEventListener("click", () => {
      selectedPublishedIds.clear();
      renderAdminPublishedProofs();
    });
  }

  if (proofsDropzone && proofsFileInput) {
    proofsDropzone.addEventListener("click", () => {
      if (!isProofsBusy) proofsFileInput.click();
    });
    proofsDropzone.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !isProofsBusy) {
        e.preventDefault();
        proofsFileInput.click();
      }
    });
    proofsFileInput.addEventListener("change", () => {
      if (proofsFileInput.files && proofsFileInput.files.length > 0) {
        enqueueProofFiles(proofsFileInput.files);
      }
    });
    proofsDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      proofsDropzone.classList.add("is-dragover");
    });
    proofsDropzone.addEventListener("dragleave", () => {
      proofsDropzone.classList.remove("is-dragover");
    });
    proofsDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      proofsDropzone.classList.remove("is-dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        enqueueProofFiles(e.dataTransfer.files);
      }
    });
  }

  // Hỗ trợ Ctrl + V dán trực tiếp ảnh vừa chụp vào trang Admin
  document.addEventListener("paste", (e) => {
    if (!isAdminAuthenticated() || isProofsBusy) return;
    const tag = e.target && e.target.tagName ? String(e.target.tagName).toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
    const pastedFiles = items
      .filter((it) => it.kind === "file" && String(it.type || "").startsWith("image/"))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (pastedFiles.length > 0) {
      e.preventDefault();
      enqueueProofFiles(pastedFiles);
    }
  });

  if (proofsClearQueueBtn) {
    proofsClearQueueBtn.addEventListener("click", () => {
      if (isProofsBusy || stagingQueue.length === 0) return;
      stagingQueue = [];
      renderStagingQueue();
    });
  }

  if (proofsUploadAllBtn) {
    proofsUploadAllBtn.addEventListener("click", async () => {
      if (isProofsBusy || stagingQueue.length === 0) return;
      isProofsBusy = true;
      proofsUploadAllBtn.disabled = true;
      if (proofsClearQueueBtn) proofsClearQueueBtn.disabled = true;

      const totalToUpload = stagingQueue.length;
      const BATCH_SIZE = 8;
      let uploadedCount = 0;

      setProofsProgress(true, `Đang đẩy ảnh lên website: 0 / ${totalToUpload}...`, 2);

      try {
        while (stagingQueue.length > 0) {
          const chunk = stagingQueue.slice(0, BATCH_SIZE);
          const resp = await fetch("/api/proofs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "upload",
              ...buildAdminAuthFields(),
              items: chunk.map((it) => ({
                dataUrl: it.dataUrl,
                category: it.category || currentUploadZone,
                width: it.width,
                height: it.height
              }))
            })
          });
          const json = await resp.json();
          if (!resp.ok || !json.ok) {
            if (resp.status === 401) {
              handleSessionUnauthorized(json && json.error);
            }
            throw new Error((json && json.error) || "Lỗi khi tải lô ảnh lên máy chủ.");
          }
          stagingQueue.splice(0, chunk.length);
          uploadedCount += chunk.length;
          adminProofsTotalItems = Number(json.totalItems) || adminProofsTotalItems;
          adminProofsBaseCount = Number(json.baseCount) || adminProofsBaseCount;
          setProofsProgress(
            true,
            `Đang đẩy ảnh lên website: ${uploadedCount} / ${totalToUpload} ảnh...`,
            (uploadedCount / totalToUpload) * 100
          );
        }

        renderStagingQueue();
        await loadAdminPublishedProofs(true);
        showToast(`Đã đăng thành công ${adminVndFormatter.format(uploadedCount)} ảnh giao dịch lên website!`);
      } catch (err) {
        renderStagingQueue();
        await loadAdminPublishedProofs(true);
        showToast(err.message || "Tải ảnh bị gián đoạn — các ảnh chưa đăng vẫn còn nguyên trong hàng đợi.", true);
      } finally {
        setProofsProgress(false, "", 0);
        proofsUploadAllBtn.disabled = false;
        if (proofsClearQueueBtn) proofsClearQueueBtn.disabled = false;
        isProofsBusy = false;
      }
    });
  }

  if (proofsAdminLoadMoreBtn) {
    proofsAdminLoadMoreBtn.addEventListener("click", () => {
      if (!isProofsBusy && adminProofsHasMore) {
        loadAdminPublishedProofs(false);
      }
    });
  }

  if (proofsSelectPageBtn) {
    proofsSelectPageBtn.addEventListener("click", () => {
      const allSelected =
        publishedProofs.length > 0 && publishedProofs.every((p) => selectedPublishedIds.has(p.id));
      if (allSelected) {
        publishedProofs.forEach((p) => selectedPublishedIds.delete(p.id));
      } else {
        publishedProofs.forEach((p) => selectedPublishedIds.add(p.id));
      }
      renderAdminPublishedProofs();
    });
  }

  if (proofsDeleteSelectedBtn) {
    proofsDeleteSelectedBtn.addEventListener("click", () => {
      const ids = Array.from(selectedPublishedIds);
      if (!ids.length || isProofsBusy) return;
      if (!window.confirm(`Bạn có chắc muốn xóa ${ids.length} ảnh đã chọn khỏi website không?`)) return;
      deletePublishedProofIds(ids);
    });
  }

  if (adminProofsSaveBaseBtn) {
    adminProofsSaveBaseBtn.addEventListener("click", async () => {
      if (isProofsBusy || !adminProofsBaseInput) return;
      const val = Math.max(0, Math.floor(Number(adminProofsBaseInput.value) || 0));
      isProofsBusy = true;
      adminProofsSaveBaseBtn.disabled = true;
      try {
        const resp = await fetch("/api/proofs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "settings",
            ...buildAdminAuthFields(),
            baseCount: val
          })
        });
        const json = await resp.json();
        if (!resp.ok || !json.ok) {
          if (resp.status === 401) handleSessionUnauthorized(json && json.error);
          else showToast((json && json.error) || "Không lưu được bộ đếm.", true);
          return;
        }
        adminProofsTotalItems = Number(json.totalItems) || 0;
        adminProofsBaseCount = Number(json.baseCount) || 0;
        syncAdminProofsStatsUI();
        showToast("Đã lưu bộ đếm tổng giao dịch hiển thị!");
      } catch (_) {
        showToast("Lỗi kết nối khi lưu bộ đếm.", true);
      } finally {
        adminProofsSaveBaseBtn.disabled = false;
        isProofsBusy = false;
      }
    });
  }

  const savedPersistentToken = getSavedPersistentToken();
  const savedSessionPwd = getSavedSessionPassword();
  if (savedPersistentToken) {
    restorePersistentAdminSession(savedPersistentToken);
  } else if (savedSessionPwd) {
    authenticateAndOpenDashboard(savedSessionPwd, { silentOnFail: true });
  }
})();
