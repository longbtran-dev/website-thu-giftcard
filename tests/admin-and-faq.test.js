const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const rootDir = path.resolve(__dirname, "..");

function createStorageMock(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    _store: store
  };
}

function loadAdminSandbox({ initialSessionPwd = "", verifyOk = true } = {}) {
  const configSrc = fs.readFileSync(path.join(rootDir, "config.js"), "utf8");
  const adminSrc = fs.readFileSync(path.join(rootDir, "admin.js"), "utf8");

  const noop = () => {};
  const elements = new Map();
  const makeEl = (id = "") => {
    const listeners = new Map();
    const el = {
      id,
      value: "",
      checked: false,
      disabled: false,
      textContent: "",
      innerHTML: "",
      style: { display: "" },
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      addEventListener: (evt, fn) => {
        if (!listeners.has(evt)) listeners.set(evt, []);
        listeners.get(evt).push(fn);
      },
      querySelector: () => makeEl(),
      querySelectorAll: () => [],
      appendChild: noop,
      getAttribute: () => "",
      blur: noop,
      _listeners: listeners
    };
    return el;
  };

  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  };

  const sessionStorage = createStorageMock(
    initialSessionPwd ? { giftcard_admin_session_pwd_v1: initialSessionPwd } : {}
  );

  const fetchCalls = [];
  const sandbox = {
    location: { hostname: "localhost", origin: "http://localhost:3000" },
    window: {
      location: { hostname: "localhost", origin: "http://localhost:3000" },
      sessionStorage,
      addEventListener: noop,
      confirm: () => true
    },
    document: {
      getElementById: getEl,
      querySelectorAll: () => [],
      createElement: () => makeEl(),
      addEventListener: noop,
      body: { appendChild: noop, removeChild: noop },
      execCommand: noop
    },
    Intl,
    setTimeout: () => 1,
    clearTimeout: noop,
    fetch: async (url, opts = {}) => {
      fetchCalls.push({ url, opts });
      if (opts.method === "POST") {
        return {
          ok: verifyOk,
          status: verifyOk ? 200 : 401,
          json: async () => (verifyOk ? { ok: true, mode: "local" } : { ok: false, error: "Sai mật khẩu" })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          source: "local-disk",
          revision: "rev-test-1",
          data: JSON.parse(JSON.stringify(sandbox.window.SITE_CONFIG))
        })
      };
    }
  };
  sandbox.window.window = sandbox.window;
  sandbox.window.document = sandbox.document;

  vm.runInNewContext(configSrc, sandbox);
  vm.runInNewContext(adminSrc, sandbox);

  return { sandbox, elements, sessionStorage, fetchCalls };
}

test("admin price tools normalize raw digits and k-shorthands to standard VNĐ format", () => {
  const { sandbox } = loadAdminSandbox();
  const tools = sandbox.window.__adminPriceTools;
  assert.ok(tools);

  assert.equal(tools.normalizeAdminVndPrice("72000"), "72.000đ");
  assert.equal(tools.normalizeAdminVndPrice("144000"), "144.000đ");
  assert.equal(tools.normalizeAdminVndPrice("185.000"), "185.000đ");
  assert.equal(tools.normalizeAdminVndPrice("230,000d"), "230.000đ");
  assert.equal(tools.normalizeAdminVndPrice("72k"), "72.000đ");
  assert.equal(tools.normalizeAdminVndPrice("72.5k"), "72.500đ");
  assert.equal(tools.normalizeAdminVndPrice("185K"), "185.000đ");
  assert.equal(tools.normalizeAdminVndPrice("72.000đ"), "72.000đ");

  // Stepper math (+1k / -1k / +5k / -5k)
  assert.equal(tools.formatAdminVnd(tools.parseAdminPriceToVnd("72.000đ") + 1000), "73.000đ");
  assert.equal(tools.formatAdminVnd(tools.parseAdminPriceToVnd("72000") - 1000), "71.000đ");
  assert.equal(tools.formatAdminVnd(tools.parseAdminPriceToVnd("185.000đ") + 5000), "190.000đ");
  assert.equal(tools.formatAdminVnd(tools.parseAdminPriceToVnd("185.000đ") - 5000), "180.000đ");
});

test("admin sessionStorage auto-restores login on F5 reload and clears on logout or invalid password", async () => {
  // 1. Valid saved password auto-logs in on page load (F5)
  const restored = loadAdminSandbox({ initialSessionPwd: "admin123", verifyOk: true });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(restored.elements.get("login-screen").style.display, "none");
  assert.equal(restored.elements.get("admin-dashboard").style.display, "block");
  assert.equal(restored.sessionStorage.getItem("giftcard_admin_session_pwd_v1"), "admin123");

  // Logout clears sessionStorage and returns to login screen
  const logoutListeners = restored.elements.get("logout-btn")._listeners.get("click") || [];
  assert.equal(logoutListeners.length, 1);
  logoutListeners[0]();
  assert.equal(restored.sessionStorage.getItem("giftcard_admin_session_pwd_v1"), null);
  assert.equal(restored.elements.get("login-screen").style.display, "flex");

  // 2. Stale/invalid saved password clears sessionStorage silently without unlocking dashboard
  const rejected = loadAdminSandbox({ initialSessionPwd: "old-wrong-pwd", verifyOk: false });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(rejected.sessionStorage.getItem("giftcard_admin_session_pwd_v1"), null);
  assert.notEqual(rejected.elements.get("admin-dashboard").style.display, "block");
});

test("index.html includes collapsible 4-question FAQ section with accessible controls", () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.match(indexHtml, /id="faq-section"/);
  for (let i = 1; i <= 4; i++) {
    assert.match(indexHtml, new RegExp(`id="faq-btn-${i}"`));
    assert.match(indexHtml, new RegExp(`id="faq-ans-${i}"[^>]*hidden`));
  }
  assert.match(indexHtml, /2 – 8 tiếng/);
  assert.match(indexHtml, /2 ảnh xác thực/);
  assert.match(indexHtml, /phòng tránh các trường hợp gian lận \(scam\)/);
});

test("mobile layout places simulation stage directly below step tabs and before send-checklist", () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(rootDir, "styles.css"), "utf8");

  const stagePos = indexHtml.indexOf('id="stage-container-box"');
  const checklistPos = indexHtml.indexOf('id="send-checklist"');
  assert.ok(stagePos > 0 && checklistPos > stagePos, "stage-container-box must precede send-checklist in DOM");

  assert.match(
    stylesCss,
    /@media\s*\(max-width:\s*1024px\)[\s\S]*?grid-template-areas:\s*"stage"\s*"checklist"\s*"cautions"/
  );
});

test("Jollibee chat bubble bolds UrBox link and prevents mid-word breaks on mobile", () => {
  const appJs = fs.readFileSync(path.join(rootDir, "app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(rootDir, "styles.css"), "utf8");

  assert.match(appJs, /<strong class="chat-ub-link">https:\/\/urbox\.vn\/nhan-qua\/2845\.\.\.html<\/strong>/);
  assert.match(appJs, /<span class="chat-nowrap">đều được<\/span>/);
  assert.match(stylesCss, /\.chat-bubble\s*\{[\s\S]*?word-break:\s*normal;/);
});

test("index.html and app.js expose Bing Auto Search open-source tool showcase and /tool shortcut", () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(rootDir, "app.js"), "utf8");

  assert.match(indexHtml, /id="top-tool-jump-btn"/);
  assert.match(indexHtml, /id="reward-tool-section"/);
  assert.match(indexHtml, /https:\/\/github\.com\/longbtran-dev\/bing-auto-search/);
  assert.match(indexHtml, /https:\/\/github\.com\/longbtran-dev\/bing-auto-search\/releases\/latest/);
  assert.match(indexHtml, /id="copy-tool-github-btn"/);
  assert.match(appJs, /slug === "tool" \|\| slug === "bing-auto-search"/);
});

test("server.js enforces public static file allowlist and exposes /healthz", () => {
  const serverJs = fs.readFileSync(path.join(rootDir, "server.js"), "utf8");
  assert.match(serverJs, /PUBLIC_ROOT_FILES/);
  assert.match(serverJs, /cleanUrl === "\/healthz"/);
  assert.doesNotMatch(serverJs, /PUBLIC_ROOT_FILES[\s\S]*?server\.js/);
});

test("reward tool source buttons default to locked and can be toggled on/off from /admin", async () => {
  const dataJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data.json"), "utf8"));
  assert.equal(dataJson.rewardTool.isLocked, true);

  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.match(indexHtml, /id="tool-locked-banner"/);
  assert.match(indexHtml, /id="tool-github-repo-btn"[^>]*is-tool-locked/);
  assert.doesNotMatch(indexHtml, /id="tool-github-repo-btn"\s+href=/);

  const { elements, fetchCalls } = loadAdminSandbox({ initialSessionPwd: "admin123", verifyOk: true });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  assert.equal(elements.get("tool-lock-status-pill").textContent, "ĐANG KHÓA CÁC NÚT TOOL");

  // Toggle to OPEN mode in /admin and click Save
  const openListeners = elements.get("tool-mode-open-btn")._listeners.get("click") || [];
  assert.equal(openListeners.length, 1);
  openListeners[0]();
  assert.equal(elements.get("tool-lock-status-pill").textContent, "ĐANG MỞ CÔNG KHAI MÃ NGUỒN");

  const saveListeners = elements.get("save-all-btn")._listeners.get("click") || [];
  assert.equal(saveListeners.length, 1);
  await saveListeners[0]();

  const saveCall = fetchCalls.filter((c) => c.opts.method === "POST").pop();
  const savedPayload = JSON.parse(saveCall.opts.body);
  assert.equal(savedPayload.action, "save");
  assert.equal(savedPayload.data.rewardTool.isLocked, false);
});

test("all 6 card tiers define exact Microsoft Rewards points and compute accurate VNĐ/point rates", () => {
  const dataJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data.json"), "utf8"));
  const { sandbox } = loadAdminSandbox();
  const tools = sandbox.window.__adminPriceTools;

  assert.equal(tools.parseAdminPoints("10000"), 10000);
  assert.equal(tools.parseAdminPoints("10.000"), 10000);
  assert.equal(tools.parseAdminPoints("16.75k"), 16750);
  assert.equal(tools.parseAdminPoints("5,460"), 5460);

  const byId = Object.fromEntries(dataJson.cards.map((c) => [c.id, c]));

  // Jollibee: 100k = 5460 pts (13,19đ/điểm), 200k = 10920 pts (13,19đ/điểm)
  assert.equal(byId.jollibee.tiers[0].points, 5460);
  assert.equal(tools.computeAdminRateInfo(byId.jollibee.tiers[0].buyPrice, byId.jollibee.tiers[0].points).text, "Rate: 13,19đ/điểm");
  assert.equal(byId.jollibee.tiers[1].points, 10920);
  assert.equal(tools.computeAdminRateInfo(byId.jollibee.tiers[1].buyPrice, byId.jollibee.tiers[1].points).text, "Rate: 13,19đ/điểm");

  // GrabMart: 100k = 5460 pts (12,82đ/điểm)
  assert.equal(byId.grabmart.tiers[0].points, 5460);
  assert.equal(tools.computeAdminRateInfo(byId.grabmart.tiers[0].buyPrice, byId.grabmart.tiers[0].points).text, "Rate: 12,82đ/điểm");

  // Overwatch: 1000 Coins = 10000 pts (13,70đ/điểm)
  assert.equal(byId.overwatch.tiers[0].points, 10000);
  assert.equal(tools.computeAdminRateInfo(byId.overwatch.tiers[0].buyPrice, byId.overwatch.tiers[0].points).text, "Rate: 13,70đ/điểm");

  // Roblox: 840 = 13400 pts (13,81đ/điểm), 1050 = 16750 pts (13,97đ/điểm)
  assert.equal(byId.roblox.tiers[0].points, 13400);
  assert.equal(tools.computeAdminRateInfo(byId.roblox.tiers[0].buyPrice, byId.roblox.tiers[0].points).text, "Rate: 13,81đ/điểm");
  assert.equal(byId.roblox.tiers[1].points, 16750);
  assert.equal(tools.computeAdminRateInfo(byId.roblox.tiers[1].buyPrice, byId.roblox.tiers[1].points).text, "Rate: 13,97đ/điểm");
});

test("simulation guide lives inside dedicated hidden #guide-modal and homepage stays streamlined", () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(rootDir, "app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(rootDir, "styles.css"), "utf8");

  assert.match(indexHtml, /id="guide-modal"[^>]*hidden/);
  assert.match(indexHtml, /id="guide-modal-close-btn"/);
  assert.match(indexHtml, /class="compact-trust-strip"/);
  assert.match(indexHtml, /id="reward-tool-section"\s+class="reward-tool-block is-compact-locked"/);
  assert.doesNotMatch(indexHtml, /class="why-grid"/);

  assert.match(appJs, /function openGuideModal\(/);
  assert.match(appJs, /function closeGuideModal\(/);
  assert.match(appJs, /Xem hướng dẫn & Kiểm tra mã/);
  assert.match(stylesCss, /\.guide-modal-overlay\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
});

test("admin exposes 1-click zone switcher, bulk move bar, and zoom/re-blur/replace modal for published bills", async () => {
  const adminHtml = fs.readFileSync(path.join(rootDir, "admin.html"), "utf8");
  const adminJs = fs.readFileSync(path.join(rootDir, "admin.js"), "utf8");

  assert.match(adminHtml, /id="proofs-bulk-action-bar"/);
  assert.match(adminHtml, /data-bulk-move-zone="overwatch"/);
  assert.match(adminHtml, /id="brush-category-select"/);
  assert.match(adminHtml, /id="brush-replace-file-btn"/);
  assert.match(adminHtml, /id="brush-replace-file-input"/);

  assert.match(adminJs, /data-pub-cat-sel=/);
  assert.match(adminJs, /data-edit-pub=/);
  assert.match(adminJs, /data-open-pub=/);
  assert.match(adminJs, /function openBrushModalForPublishedItem\(/);
  assert.match(adminJs, /function loadReplacementFileIntoBrushModal\(/);
  assert.match(adminJs, /action:\s*"update_item"/);

  // Ensure admin.js initializes cleanly in sandbox with all new published-proof editor bindings
  const { elements } = loadAdminSandbox({ initialSessionPwd: "admin123", verifyOk: true });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(elements.get("admin-dashboard").style.display, "block");
  assert.ok((elements.get("brush-apply-btn")._listeners.get("click") || []).length === 1);
  assert.ok((elements.get("brush-replace-file-btn")._listeners.get("click") || []).length === 1);
});
