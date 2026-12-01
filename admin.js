(function () {
  let adminPassword = "";
  let siteData = null;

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

  function showToast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("error", Boolean(isError));
    toastEl.classList.add("show");
    setTimeout(() => {
      toastEl.classList.remove("show");
    }, 3200);
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  async function loadLatestConfig() {
    try {
      const resp = await fetch("/api/config", { cache: "no-store" });
      const json = await resp.json();
      if (json && json.ok && json.data) {
        siteData = json.data;
        return;
      }
    } catch (_) {}
    siteData = JSON.parse(JSON.stringify(window.SITE_CONFIG));
  }

  function renderCardsEditor() {
    cardsEditorGrid.innerHTML = "";
    siteData.cards.forEach((card, cIdx) => {
      const box = document.createElement("div");
      box.className = "card-editor-box";

      const tiersHtml = (card.tiers || [])
        .map(
          (t, tIdx) => `
          <div class="tier-edit-row">
            <input type="text" class="text-input tier-label-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t.label)}" placeholder="Tên mệnh giá (VD: 840 Robux)" />
            <input type="text" class="text-input tier-price-in" data-card="${cIdx}" data-tier="${tIdx}" value="${escapeAttr(t.buyPrice)}" placeholder="Giá thu (VD: 185.000đ)" />
            ${
              card.tiers.length > 1
                ? `<button type="button" class="icon-del-btn" data-del-card="${cIdx}" data-del-tier="${tIdx}" title="Xóa mệnh giá này">✕</button>`
                : `<span style="width:34px;"></span>`
            }
          </div>
        `
        )
        .join("");

      box.innerHTML = `
        <div class="card-editor-head">
          <div class="card-editor-brand">
            <img src="${escapeAttr(card.image)}" alt="${escapeAttr(card.name)}" />
            <span>${escapeAttr(card.name)}</span>
          </div>
          <select class="select-input card-status-sel" data-card="${cIdx}" style="width:auto; padding:6px 10px; font-size:13px;">
            <option value="buying" ${card.status === "buying" ? "selected" : ""}>● ĐANG THU</option>
            <option value="paused" ${card.status !== "buying" ? "selected" : ""}>⏸ TẠM NGƯNG</option>
          </select>
        </div>

        <div>
          <label class="field-label">Dòng phụ đề / Điểm đổi MS Rewards</label>
          <input type="text" class="text-input card-badge-in" data-card="${cIdx}" value="${escapeAttr(card.badgeText)}" />
        </div>

        <div>
          <label class="field-label">Các mệnh giá & Giá thu hiện tại</label>
          <div>${tiersHtml}</div>
          <button type="button" class="add-tier-btn" data-add-card="${cIdx}">+ Thêm dòng mệnh giá</button>
        </div>
      `;

      cardsEditorGrid.appendChild(box);
    });

    // Sự kiện sửa dữ liệu trực tiếp trên state
    cardsEditorGrid.querySelectorAll(".card-status-sel").forEach((el) => {
      el.addEventListener("change", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        siteData.cards[cIdx].status = el.value;
      });
    });

    cardsEditorGrid.querySelectorAll(".card-badge-in").forEach((el) => {
      el.addEventListener("input", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        siteData.cards[cIdx].badgeText = el.value;
      });
    });

    cardsEditorGrid.querySelectorAll(".tier-label-in").forEach((el) => {
      el.addEventListener("input", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        const tIdx = Number(el.getAttribute("data-tier"));
        siteData.cards[cIdx].tiers[tIdx].label = el.value;
      });
    });

    cardsEditorGrid.querySelectorAll(".tier-price-in").forEach((el) => {
      el.addEventListener("input", () => {
        const cIdx = Number(el.getAttribute("data-card"));
        const tIdx = Number(el.getAttribute("data-tier"));
        siteData.cards[cIdx].tiers[tIdx].buyPrice = el.value;
      });
    });

    cardsEditorGrid.querySelectorAll("[data-add-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-add-card"));
        siteData.cards[cIdx].tiers.push({ label: "Mệnh giá mới", buyPrice: "0đ", note: "Thu nhanh" });
        renderCardsEditor();
      });
    });

    cardsEditorGrid.querySelectorAll("[data-del-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-del-card"));
        const tIdx = Number(btn.getAttribute("data-del-tier"));
        siteData.cards[cIdx].tiers.splice(tIdx, 1);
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
  }

  function collectFormIntoData() {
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

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.style.display = "none";
    loginSubmitBtn.disabled = true;
    const pwd = passwordInput.value;

    try {
      const resp = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", password: pwd })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        loginError.textContent = json.error || "Đăng nhập thất bại!";
        loginError.style.display = "block";
        loginSubmitBtn.disabled = false;
        return;
      }

      adminPassword = pwd;
      if (json.mode === "missing-github-token") {
        missingTokenWarning.style.display = "block";
      }

      await loadLatestConfig();
      populateFormFromData();
      loginScreen.style.display = "none";
      dashboard.style.display = "block";
    } catch (err) {
      loginError.textContent = "Không kết nối được API (/api/config). Hãy chạy qua server hoặc Vercel.";
      loginError.style.display = "block";
    } finally {
      loginSubmitBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener("click", () => {
    adminPassword = "";
    passwordInput.value = "";
    dashboard.style.display = "none";
    loginScreen.style.display = "flex";
  });

  saveAllBtn.addEventListener("click", async () => {
    collectFormIntoData();
    saveAllBtn.disabled = true;
    const originalHtml = saveAllBtn.innerHTML;
    saveAllBtn.textContent = "Đang lưu cập nhật...";

    try {
      const resp = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          password: adminPassword,
          data: siteData
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        showToast(json.error || "Lỗi khi lưu cấu hình!", true);
      } else {
        showToast(json.message || "Đã lưu thành công!", false);
      }
    } catch (err) {
      showToast("Lỗi kết nối khi lưu cấu hình!", true);
    } finally {
      saveAllBtn.disabled = false;
      saveAllBtn.innerHTML = originalHtml;
    }
  });
})();
