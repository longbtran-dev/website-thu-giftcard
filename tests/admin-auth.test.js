const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const rootDir = path.resolve(__dirname, "..");

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    getHeader(k) {
      return this.headers[k];
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

test("logs failed login attempts with anti-spoof client IP and detailed machine specs", async () => {
  const adminAuthHandler = require("../api/admin-auth");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "thuvoucher-auth-test-1-"));
  const prevAuthDir = process.env.ADMIN_DATA_DIR;
  const prevPwd = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_DATA_DIR = tmpDir;
  process.env.ADMIN_PASSWORD = "correct-horse-battery";

  try {
    // Attacker behind reverse proxy spoofs X-Forwarded-For: 8.8.8.8, Caddy appends real IP 113.161.42.99
    let res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        socket: { remoteAddress: "::ffff:172.18.0.2" },
        headers: {
          "x-forwarded-for": "8.8.8.8, 113.161.42.99",
          "user-agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
        },
        body: {
          action: "login",
          password: "wrong-password-123",
          clientMeta: {
            screen: "393x852",
            pixelRatio: 3,
            timezone: "Asia/Ho_Chi_Minh",
            language: "vi-VN"
          }
        }
      },
      res
    );

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.sessionToken, undefined);

    // Owner logs in from Windows 11 PC
    res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        socket: { remoteAddress: "127.0.0.1" },
        headers: {
          "x-forwarded-for": "14.169.88.12",
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        },
        body: {
          action: "login",
          password: "correct-horse-battery",
          clientMeta: {
            platform: "Windows",
            platformVersion: "15.0.0",
            bitness: "64",
            architecture: "x86",
            screen: "1920x1080",
            pixelRatio: 1.25,
            cpuCores: 12,
            memoryGb: 16,
            timezone: "Asia/Ho_Chi_Minh",
            language: "vi-VN"
          }
        }
      },
      res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.match(res.body.sessionToken, /^adm_[a-f0-9]{64}$/);
    assert.equal(res.body.history.length, 2);

    const successEntry = res.body.history[0];
    const failedEntry = res.body.history[1];

    assert.equal(successEntry.status, "success");
    assert.equal(successEntry.ip, "14.169.88.12");
    assert.match(successEntry.os, /Windows 11/);
    assert.match(successEntry.browser, /Chrome 131/);
    assert.equal(successEntry.deviceType, "Máy tính");
    assert.match(successEntry.specs, /1920×1080/);
    assert.match(successEntry.specs, /12 luồng CPU/);
    assert.match(successEntry.specs, /16GB RAM/);

    assert.equal(failedEntry.status, "failed");
    assert.equal(failedEntry.ip, "113.161.42.99");
    assert.match(failedEntry.os, /iOS 18\.1/);
    assert.match(failedEntry.browser, /Safari 18\.1/);
    assert.equal(failedEntry.deviceType, "Điện thoại");
    assert.match(failedEntry.specs, /393×852/);
  } finally {
    if (prevAuthDir === undefined) delete process.env.ADMIN_DATA_DIR;
    else process.env.ADMIN_DATA_DIR = prevAuthDir;
    if (prevPwd === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("1-time persistent session token hashes secret on disk and authorizes /api/config and /api/proofs without password", async () => {
  const adminAuthHandler = require("../api/admin-auth");
  const configHandler = require("../api/config");
  const proofsHandler = require("../api/proofs");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "thuvoucher-auth-test-2-"));
  const prevAuthDir = process.env.ADMIN_DATA_DIR;
  const prevProofsDir = process.env.PROOFS_DIR;
  const prevPwd = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_DATA_DIR = tmpDir;
  process.env.PROOFS_DIR = tmpDir;
  process.env.ADMIN_PASSWORD = "persistent-secret-2026";

  try {
    let res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        socket: { remoteAddress: "14.169.10.20" },
        headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Edg/131.0.0.0" },
        body: { action: "login", password: "persistent-secret-2026" }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    const token = res.body.sessionToken;
    assert.ok(token);

    // Ensure raw token and raw password are NEVER written to admin-auth.json on disk
    const diskRaw = fs.readFileSync(path.join(tmpDir, "admin-auth.json"), "utf8");
    assert.ok(!diskRaw.includes(token), "raw session token must never be saved on disk");
    assert.ok(!diskRaw.includes("persistent-secret-2026"), "raw admin password must never be saved on disk");

    // Subsequent visit restores session via token alone (zero password prompt)
    res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        socket: { remoteAddress: "14.169.10.20" },
        headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Edg/131.0.0.0" },
        body: { action: "session", sessionToken: token }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.sessions.length, 1);

    // Token authorizes /api/config without password
    res = createMockRes();
    await configHandler(
      {
        method: "POST",
        url: "/api/config",
        headers: {},
        body: { action: "verify", sessionToken: token }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);

    // Token authorizes /api/proofs without password
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        headers: {},
        body: { action: "settings", sessionToken: token, baseCount: 1500 }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.baseCount, 1500);
  } finally {
    if (prevAuthDir === undefined) delete process.env.ADMIN_DATA_DIR;
    else process.env.ADMIN_DATA_DIR = prevAuthDir;
    if (prevProofsDir === undefined) delete process.env.PROOFS_DIR;
    else process.env.PROOFS_DIR = prevProofsDir;
    if (prevPwd === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("revoke_others logs out all other sessions except current device, and changing ADMIN_PASSWORD invalidates all old sessions", async () => {
  const adminAuthHandler = require("../api/admin-auth");
  const proofsHandler = require("../api/proofs");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "thuvoucher-auth-test-3-"));
  const prevAuthDir = process.env.ADMIN_DATA_DIR;
  const prevProofsDir = process.env.PROOFS_DIR;
  const prevPwd = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_DATA_DIR = tmpDir;
  process.env.PROOFS_DIR = tmpDir;
  process.env.ADMIN_PASSWORD = "shop-owner-pwd-1";

  try {
    const loginDevice = async (ip, ua) => {
      const res = createMockRes();
      await adminAuthHandler(
        {
          method: "POST",
          url: "/api/admin-auth",
          socket: { remoteAddress: ip },
          headers: { "user-agent": ua },
          body: { action: "login", password: "shop-owner-pwd-1" }
        },
        res
      );
      assert.equal(res.statusCode, 200);
      return { token: res.body.sessionToken, sessionId: res.body.currentSessionId };
    };

    const devA = await loginDevice("14.169.1.1", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0");
    const devB = await loginDevice("27.68.2.2", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1");
    const devC = await loginDevice("113.190.3.3", "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0.0.0 Mobile");

    // 1. Kick single device B from device A
    let res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        body: { action: "revoke_session", sessionToken: devA.token, targetSessionId: devB.sessionId }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.sessions.length, 2);

    // Device B is immediately locked out of /api/proofs
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: { action: "settings", sessionToken: devB.token, baseCount: 999 }
      },
      res
    );
    assert.equal(res.statusCode, 401);

    // Add device D, then run revoke_others from device A
    const devD = await loginDevice("171.224.4.4", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0");
    res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        body: { action: "revoke_others", sessionToken: devA.token }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.revokedCount, 2);
    assert.equal(res.body.sessions.length, 1);
    assert.equal(res.body.sessions[0].id, devA.sessionId);

    // Device C and Device D are now rejected (401)
    for (const kicked of [devC, devD]) {
      const checkRes = createMockRes();
      await adminAuthHandler(
        {
          method: "POST",
          url: "/api/admin-auth",
          body: { action: "session", sessionToken: kicked.token }
        },
        checkRes
      );
      assert.equal(checkRes.statusCode, 401);
    }

    // Device A (current device) remains active!
    res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        body: { action: "session", sessionToken: devA.token }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.currentSessionId, devA.sessionId);

    // Rotating ADMIN_PASSWORD invalidates even Device A automatically
    process.env.ADMIN_PASSWORD = "shop-owner-new-pwd-2";
    res = createMockRes();
    await adminAuthHandler(
      {
        method: "POST",
        url: "/api/admin-auth",
        body: { action: "session", sessionToken: devA.token }
      },
      res
    );
    assert.equal(res.statusCode, 401);
  } finally {
    if (prevAuthDir === undefined) delete process.env.ADMIN_DATA_DIR;
    else process.env.ADMIN_DATA_DIR = prevAuthDir;
    if (prevProofsDir === undefined) delete process.env.PROOFS_DIR;
    else process.env.PROOFS_DIR = prevProofsDir;
    if (prevPwd === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("admin.js auto-logs in across browser restarts via localStorage token and wires revoke-others + login history UI", async () => {
  const adminHtml = fs.readFileSync(path.join(rootDir, "admin.html"), "utf8");
  const configSrc = fs.readFileSync(path.join(rootDir, "config.js"), "utf8");
  const adminSrc = fs.readFileSync(path.join(rootDir, "admin.js"), "utf8");

  assert.match(adminHtml, /id="security-admin-section"/);
  assert.match(adminHtml, /id="revoke-other-sessions-btn"/);
  assert.match(adminHtml, /id="active-sessions-list"/);
  assert.match(adminHtml, /id="login-history-list"/);

  const noop = () => {};
  const elements = new Map();
  const makeEl = (id = "") => {
    const listeners = new Map();
    return {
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
  };
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  };
  const makeStore = (init = {}) => {
    const m = new Map(Object.entries(init));
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k)
    };
  };

  const savedToken = "adm_" + "a".repeat(64);
  // localStorage holds token across browser restarts; sessionStorage is completely empty!
  const localStorage = makeStore({ giftcard_admin_token_v1: savedToken });
  const sessionStorage = makeStore({});
  const postCalls = [];

  const sandbox = {
    location: { hostname: "thuvoucher.vn", origin: "https://thuvoucher.vn" },
    navigator: {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0",
      language: "vi-VN",
      hardwareConcurrency: 8,
      deviceMemory: 8
    },
    screen: { width: 1920, height: 1080 },
    window: {
      location: { hostname: "thuvoucher.vn", origin: "https://thuvoucher.vn" },
      localStorage,
      sessionStorage,
      devicePixelRatio: 1,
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
      if (opts.method === "POST") {
        const parsed = JSON.parse(opts.body || "{}");
        postCalls.push({ url, body: parsed });
        if (url === "/api/admin-auth") {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ok: true,
              mode: "local-disk",
              currentSessionId: "ses_current",
              sessions: [
                {
                  id: "ses_current",
                  ip: "14.169.1.1",
                  os: "Windows 11",
                  browser: "Chrome 131",
                  deviceType: "Máy tính",
                  specs: "Màn hình 1920×1080",
                  createdAt: "2026-12-11T15:00:00.000Z",
                  lastSeenAt: "2026-12-11T15:05:00.000Z"
                },
                {
                  id: "ses_other",
                  ip: "27.68.2.2",
                  os: "iOS 18.1",
                  browser: "Safari 18.1",
                  deviceType: "Điện thoại",
                  specs: "Màn hình 393×852",
                  createdAt: "2026-12-11T14:00:00.000Z",
                  lastSeenAt: "2026-12-11T14:30:00.000Z"
                }
              ],
              history: [
                {
                  id: "log_1",
                  status: "success",
                  sessionId: "ses_current",
                  ip: "14.169.1.1",
                  os: "Windows 11",
                  browser: "Chrome 131",
                  deviceType: "Máy tính",
                  specs: "Màn hình 1920×1080",
                  createdAt: "2026-12-11T15:00:00.000Z"
                }
              ]
            })
          };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true, mode: "local" }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          source: "local-disk",
          revision: "rev-test-1",
          items: [],
          totalItems: 0,
          baseCount: 0,
          data: JSON.parse(JSON.stringify(sandbox.window.SITE_CONFIG))
        })
      };
    }
  };
  sandbox.window.window = sandbox.window;
  sandbox.window.document = sandbox.document;
  sandbox.window.navigator = sandbox.navigator;
  sandbox.window.screen = sandbox.screen;

  vm.runInNewContext(configSrc, sandbox);
  vm.runInNewContext(adminSrc, sandbox);

  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  // Auto-entered dashboard via localStorage token without needing sessionStorage or password prompt!
  assert.equal(elements.get("login-screen").style.display, "none");
  assert.equal(elements.get("admin-dashboard").style.display, "block");
  assert.ok(postCalls.some((c) => c.url === "/api/admin-auth" && c.body.action === "session" && c.body.sessionToken === savedToken));

  // Trigger "Đăng xuất khỏi các thiết bị khác" button
  const revokeOthersListeners = elements.get("revoke-other-sessions-btn")._listeners.get("click") || [];
  assert.equal(revokeOthersListeners.length, 1);
  await revokeOthersListeners[0]();
  assert.ok(postCalls.some((c) => c.url === "/api/admin-auth" && c.body.action === "revoke_others"));
});
