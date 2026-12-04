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
  let siteData = null;
  let configRevision = null;
  let saveDisabledReason = "";
  let isDirty = false;
  let editVersion = 0;
  let toastTimerId = null;
  const ADMIN_SESSION_KEY = "giftcard_admin_session_pwd_v1";
  const adminVndFormatter = new Intl.NumberFormat("vi-VN");

  function formatAdminVnd(amount) {
    return `${adminVndFormatter.format(Math.max(0, Math.round(amount || 0)))}đ`;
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

  window.__adminPriceTools = {
    formatAdminVnd,
    parseAdminPriceToVnd,
    normalizeAdminVndPrice,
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
        .map(
          (t, tIdx) => `
          <div class="tier-edit-item">
            <div class="tier-edit-row">
              <input type="text" class="text-input tier-label-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t && t.label)}" placeholder="Tên mệnh giá (VD: 840 Robux)" aria-label="Tên mệnh giá" />
              <input type="text" class="text-input tier-price-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t && t.buyPrice)}" placeholder="VD: 72000 hoặc 72.000đ" aria-label="Giá thu" />
              ${
                safeTiers.length > 1
                  ? `<button type="button" class="icon-del-btn" data-del-card="${cIdx}" data-del-tier="${tIdx}" title="Xóa mệnh giá này" aria-label="Xóa mệnh giá này">✕</button>`
                  : `<span style="width:34px;"></span>`
              }
            </div>
            <div class="tier-quick-adjust" role="group" aria-label="Chỉnh nhanh giá">
              <span class="tier-quick-label">Chỉnh nhanh:</span>
              <button type="button" class="quick-delta-btn is-minus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="-5000">−5k</button>
              <button type="button" class="quick-delta-btn is-minus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="-1000">−1k</button>
              <button type="button" class="quick-delta-btn is-plus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="1000">+1k</button>
              <button type="button" class="quick-delta-btn is-plus" data-delta-card="${cIdx}" data-delta-tier="${tIdx}" data-delta="5000">+5k</button>
            </div>
          </div>
        `
        )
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
          <label class="field-label">Các mệnh giá & Giá thu hiện tại</label>
          <div>${tiersHtml}</div>
          <button type="button" class="add-tier-btn" data-add-card="${cIdx}">+ Thêm dòng mệnh giá</button>
        </div>
      `;

      cardsEditorGrid.appendChild(box);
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
      };
      el.addEventListener("input", () => {
        if (siteData.cards[cIdx] && siteData.cards[cIdx].tiers[tIdx]) {
          siteData.cards[cIdx].tiers[tIdx].buyPrice = el.value;
          setDirtyState(true);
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
        setDirtyState(true);
      });
    });

    cardsEditorGrid.querySelectorAll("[data-add-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-add-card"));
        if (!siteData.cards[cIdx]) return;
        if (!Array.isArray(siteData.cards[cIdx].tiers)) siteData.cards[cIdx].tiers = [];
        siteData.cards[cIdx].tiers.push({ label: "Mệnh giá mới", buyPrice: "100.000đ", note: "Thu nhanh" });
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
        });
      });
    }

    siteData.shopStatus = {
      isBuying: shopBuyingToggle.checked,
      onlineText: shopOnlineText.value.trim(),
      pausedText: shopPausedText.value.trim()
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

  // Đánh dấu thay đổi trên các trường tĩnh của dashboard
  [
    shopBuyingToggle,
    shopOnlineText,
    shopPausedText,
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
      const resp = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", password: pwd })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setSavedSessionPassword("");
        if (!silentOnFail) {
          loginError.textContent = json.error || "Đăng nhập thất bại!";
          loginError.style.display = "block";
        }
        return false;
      }

      adminPassword = pwd;
      setSavedSessionPassword(pwd);
      loginScreen.style.display = "none";
      dashboard.style.display = "block";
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
      const missingToken = json.mode === "missing-github-token";
      missingTokenWarning.style.display = missingToken ? "block" : "none";
      saveDisabledReason = missingToken
        ? "Cần cấu hình GITHUB_TOKEN trên Vercel để lưu."
        : configRevision ? "" : "Chưa tải được cấu hình mới nhất. Hãy tải lại trang quản trị trước khi sửa.";
      saveAllBtn.disabled = Boolean(saveDisabledReason);
      populateFormFromData();
      return true;
    } catch (_) {
      if (!silentOnFail) {
        loginError.textContent = "Không kết nối được API (/api/config). Hãy chạy qua server hoặc Vercel.";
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
    setDirtyState(false);
    adminPassword = "";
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
          password: adminPassword,
          revision: configRevision,
          data: siteData
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (resp.status === 401) {
          setSavedSessionPassword("");
        }
        const message = json.error || "Lỗi khi lưu cấu hình!";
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

  const savedSessionPwd = getSavedSessionPassword();
  if (savedSessionPwd) {
    authenticateAndOpenDashboard(savedSessionPwd, { silentOnFail: true });
  }
})();
