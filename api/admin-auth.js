const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const AUTH_FILE_NAME = "admin-auth.json";
const COOKIE_NAME = "thuvoucher_admin_token";
const TOKEN_RE = /^adm_[a-f0-9]{64}$/;
const MAX_ACTIVE_SESSIONS = 30;
const MAX_HISTORY_ITEMS = 200;
const LAST_SEEN_WRITE_THROTTLE_MS = 60 * 1000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeComparePassword(input, expected) {
  if (typeof input !== "string" || typeof expected !== "string" || !expected) {
    return false;
  }
  const bufA = Buffer.from(input, "utf8");
  const bufB = Buffer.from(expected, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function computePwdFingerprint(adminPassword) {
  return crypto
    .createHash("sha256")
    .update("thuvoucher-admin-pwd-v1:" + String(adminPassword || ""))
    .digest("hex");
}

function hashSessionToken(rawToken) {
  return crypto
    .createHash("sha256")
    .update("thuvoucher-admin-ses-v1:" + String(rawToken || ""))
    .digest("hex");
}

function safeEqualHex(hexA, hexB) {
  if (typeof hexA !== "string" || typeof hexB !== "string") return false;
  if (hexA.length !== 64 || hexB.length !== 64) return false;
  if (!/^[a-f0-9]{64}$/.test(hexA) || !/^[a-f0-9]{64}$/.test(hexB)) return false;
  return crypto.timingSafeEqual(Buffer.from(hexA, "hex"), Buffer.from(hexB, "hex"));
}

function getAdminAuthDir() {
  if (process.env.ADMIN_DATA_DIR) {
    return path.resolve(process.env.ADMIN_DATA_DIR);
  }
  if (process.env.PROOFS_DIR) {
    return path.resolve(process.env.PROOFS_DIR);
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "thuvoucher-admin-auth");
  }
  return path.resolve(__dirname, "..", "proofs-data");
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function normalizeStore(rawObj, currentPwdFingerprint) {
  const obj = rawObj && typeof rawObj === "object" ? rawObj : {};
  const storedFp = typeof obj.pwdFingerprint === "string" ? obj.pwdFingerprint : "";
  const passwordChanged = Boolean(storedFp && currentPwdFingerprint && storedFp !== currentPwdFingerprint);

  const rawSessions = passwordChanged || !Array.isArray(obj.sessions) ? [] : obj.sessions;
  const sessions = [];
  for (const s of rawSessions) {
    if (!s || typeof s !== "object") continue;
    const id = String(s.id || "").trim();
    const tokenHash = String(s.tokenHash || "").trim();
    if (!id || !/^[a-f0-9]{64}$/.test(tokenHash)) continue;
    sessions.push({
      id,
      tokenHash,
      ip: String(s.ip || "Không rõ").slice(0, 64),
      os: String(s.os || "Không rõ HĐH").slice(0, 80),
      browser: String(s.browser || "Trình duyệt").slice(0, 80),
      deviceType: String(s.deviceType || "Thiết bị").slice(0, 40),
      deviceSummary: String(s.deviceSummary || "").slice(0, 140),
      specs: String(s.specs || "").slice(0, 220),
      userAgent: String(s.userAgent || "").slice(0, 300),
      createdAt: String(s.createdAt || new Date().toISOString()),
      lastSeenAt: String(s.lastSeenAt || s.createdAt || new Date().toISOString())
    });
  }

  const rawHistory = Array.isArray(obj.history) ? obj.history : [];
  const history = [];
  for (const h of rawHistory.slice(0, MAX_HISTORY_ITEMS)) {
    if (!h || typeof h !== "object") continue;
    const id = String(h.id || "").trim();
    if (!id) continue;
    history.push({
      id,
      status: h.status === "failed" ? "failed" : "success",
      sessionId: h.sessionId ? String(h.sessionId).slice(0, 48) : null,
      ip: String(h.ip || "Không rõ").slice(0, 64),
      os: String(h.os || "Không rõ HĐH").slice(0, 80),
      browser: String(h.browser || "Trình duyệt").slice(0, 80),
      deviceType: String(h.deviceType || "Thiết bị").slice(0, 40),
      deviceSummary: String(h.deviceSummary || "").slice(0, 140),
      specs: String(h.specs || "").slice(0, 220),
      userAgent: String(h.userAgent || "").slice(0, 300),
      createdAt: String(h.createdAt || new Date().toISOString()),
      revokedAt: h.revokedAt ? String(h.revokedAt) : null,
      revokeReason: h.revokeReason ? String(h.revokeReason).slice(0, 40) : null
    });
  }

  return {
    pwdFingerprint: currentPwdFingerprint || storedFp || "",
    sessions,
    history,
    passwordChanged
  };
}

function readAuthStore(adminPassword) {
  const dir = getAdminAuthDir();
  const filePath = path.join(dir, AUTH_FILE_NAME);
  const fp = computePwdFingerprint(adminPassword);
  if (!fs.existsSync(filePath)) {
    return { pwdFingerprint: fp, sessions: [], history: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const normalized = normalizeStore(JSON.parse(raw), fp);
    if (normalized.passwordChanged) {
      writeAuthStore(normalized);
    }
    return {
      pwdFingerprint: normalized.pwdFingerprint,
      sessions: normalized.sessions,
      history: normalized.history
    };
  } catch (_) {
    return { pwdFingerprint: fp, sessions: [], history: [] };
  }
}

function writeAuthStore(store) {
  const dir = getAdminAuthDir();
  ensureDir(dir);
  const filePath = path.join(dir, AUTH_FILE_NAME);
  const payload = {
    pwdFingerprint: String(store.pwdFingerprint || ""),
    sessions: Array.isArray(store.sessions) ? store.sessions.slice(0, MAX_ACTIVE_SESSIONS) : [],
    history: Array.isArray(store.history) ? store.history.slice(0, MAX_HISTORY_ITEMS) : []
  };
  const tmpPath = `${filePath}.${crypto.randomBytes(5).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, filePath);
  return payload;
}

function normalizeIp(raw) {
  let ip = String(raw || "").trim();
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip === "::1") return "127.0.0.1";
  // Strip bracketed IPv6 with port [::1]:1234 or IPv4 with port 1.2.3.4:5678
  const v4Port = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
  if (v4Port) ip = v4Port[1];
  if (!/^[0-9a-fA-F:.]{2,45}$/.test(ip)) return "";
  return ip;
}

function isPrivateOrLoopbackIp(ip) {
  if (!ip) return true;
  if (ip === "127.0.0.1" || ip === "::1" || ip.startsWith("127.")) return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  const m172 = ip.match(/^172\.(\d{1,2})\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const lower = ip.toLowerCase();
  if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) return true;
  return false;
}

function extractClientIp(req) {
  const headers = (req && req.headers) || {};
  const remoteIp = normalizeIp(
    (req && req.socket && req.socket.remoteAddress) ||
      (req && req.connection && req.connection.remoteAddress) ||
      ""
  );

  // Only trust proxy headers when the direct socket peer is local/reverse-proxy (e.g. Caddy on Docker / Vercel)
  if (!remoteIp || isPrivateOrLoopbackIp(remoteIp)) {
    const cfIp = normalizeIp(headers["cf-connecting-ip"]);
    if (cfIp && !isPrivateOrLoopbackIp(cfIp)) return cfIp;

    const xff = String(headers["x-forwarded-for"] || "");
    if (xff) {
      const chain = xff
        .split(",")
        .map((part) => normalizeIp(part))
        .filter(Boolean);
      for (let i = chain.length - 1; i >= 0; i--) {
        if (!isPrivateOrLoopbackIp(chain[i])) {
          return chain[i];
        }
      }
      if (chain.length > 0) {
        return chain[chain.length - 1];
      }
    }

    const xReal = normalizeIp(headers["x-real-ip"]);
    if (xReal) return xReal;
  }

  return remoteIp || "127.0.0.1";
}

function cleanTextToken(val, maxLen = 60) {
  return String(val ?? "")
    .replace(/[\r\n\t<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function buildDeviceInfo(req, rawClientMeta) {
  const headers = (req && req.headers) || {};
  const ua = cleanTextToken(headers["user-agent"] || "", 300);
  const meta = rawClientMeta && typeof rawClientMeta === "object" ? rawClientMeta : {};

  const touchPoints = Math.max(0, Math.min(20, Number(meta.touchPoints) || 0));
  const metaPlatform = cleanTextToken(meta.platform, 40);
  const metaPlatformVer = cleanTextToken(meta.platformVersion, 30);
  const metaModel = cleanTextToken(meta.model, 50);
  const metaArch = cleanTextToken(meta.architecture, 24);
  const metaBitness = cleanTextToken(meta.bitness, 8);

  // 1. Detect OS & Device Type
  let osLabel = "Không rõ hệ điều hành";
  let deviceType = "Máy tính";

  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1);
  const isIphone = /iPhone|iPod/i.test(ua);

  if (isIpad) {
    deviceType = "Máy tính bảng";
    const m = ua.match(/OS (\d+[._]\d+(?:[._]\d+)?)/i) || ua.match(/Version\/(\d+\.\d+)/i);
    const ver = m ? m[1].replace(/_/g, ".") : "";
    osLabel = ver ? `iPadOS ${ver} (iPad)` : "iPadOS (iPad)";
  } else if (isIphone) {
    deviceType = "Điện thoại";
    const m = ua.match(/iPhone OS (\d+[._]\d+(?:[._]\d+)?)/i) || ua.match(/OS (\d+[._]\d+)/i);
    const ver = m ? m[1].replace(/_/g, ".") : "";
    osLabel = ver ? `iOS ${ver} (iPhone)` : "iOS (iPhone)";
  } else if (/Android/i.test(ua) || /^Android$/i.test(metaPlatform)) {
    deviceType = /Mobile/i.test(ua) || !ua ? "Điện thoại" : "Máy tính bảng";
    const mVer = ua.match(/Android\s+(\d+(?:\.\d+)?)/i);
    const ver = mVer ? mVer[1] : metaPlatformVer.split(".")[0] || "";
    const mModel = ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const model = metaModel || (mModel && !/^K$/i.test(mModel[1].trim()) ? cleanTextToken(mModel[1], 36) : "");
    osLabel = `Android${ver ? " " + ver : ""}${model ? " (" + model + ")" : ""}`;
  } else if (/Windows/i.test(ua) || /^Windows$/i.test(metaPlatform)) {
    deviceType = "Máy tính";
    let winVer = "10/11";
    if (metaPlatformVer) {
      const major = parseInt(metaPlatformVer.split(".")[0], 10);
      if (Number.isFinite(major) && major >= 13) winVer = "11";
      else if (Number.isFinite(major) && major > 0) winVer = "10";
    } else if (/Windows NT 6\.3/i.test(ua)) {
      winVer = "8.1";
    } else if (/Windows NT 6\.2/i.test(ua)) {
      winVer = "8";
    } else if (/Windows NT 6\.1/i.test(ua)) {
      winVer = "7";
    }
    const bits =
      metaBitness === "64" || /Win64|x64|WOW64/i.test(ua)
        ? "64-bit"
        : metaBitness === "32"
          ? "32-bit"
          : "";
    osLabel = `Windows ${winVer}${bits ? " (" + bits + ")" : ""}`;
  } else if (/Mac OS X|Macintosh/i.test(ua) || /^macOS$/i.test(metaPlatform)) {
    deviceType = "Máy tính";
    const mMac = ua.match(/Mac OS X (\d+[._]\d+(?:[._]\d+)?)/i);
    const rawVer = metaPlatformVer || (mMac ? mMac[1].replace(/_/g, ".") : "");
    // Note: Desktop Chrome freezes Mac OS X 10_15_7 in UA when Client Hints aren't sent
    const ver = rawVer && rawVer !== "10.15.7" ? rawVer : "";
    osLabel = ver ? `macOS ${ver}` : "macOS";
  } else if (/CrOS/i.test(ua)) {
    deviceType = "Máy tính";
    osLabel = "ChromeOS";
  } else if (/Linux/i.test(ua) || /^Linux$/i.test(metaPlatform)) {
    deviceType = "Máy tính";
    osLabel = "Linux";
  }

  // 2. Detect Browser
  let browser = "Trình duyệt Web";
  let m;
  if (/Zalo/i.test(ua)) {
    browser = "Zalo In-App";
  } else if (/FBAN|FBAV/i.test(ua)) {
    browser = "Facebook In-App";
  } else if ((m = ua.match(/coc_coc_browser\/(\d+)/i))) {
    browser = `Cốc Cốc ${m[1]}`;
  } else if ((m = ua.match(/Edg(?:A|iOS)?\/(\d+)/i))) {
    browser = `Edge ${m[1]}`;
  } else if ((m = ua.match(/(?:OPR|Opera)\/(\d+)/i))) {
    browser = `Opera ${m[1]}`;
  } else if ((m = ua.match(/SamsungBrowser\/(\d+(?:\.\d+)?)/i))) {
    browser = `Samsung Internet ${m[1]}`;
  } else if ((m = ua.match(/(?:Firefox|FxiOS)\/(\d+)/i))) {
    browser = `Firefox ${m[1]}`;
  } else if ((m = ua.match(/CriOS\/(\d+)/i))) {
    browser = `Chrome ${m[1]}`;
  } else if ((m = ua.match(/Chrome\/(\d+)/i))) {
    browser = `Chrome ${m[1]}`;
  } else if ((m = ua.match(/Version\/(\d+(?:\.\d+)?).*Safari\//i))) {
    browser = `Safari ${m[1]}`;
  } else if (/Safari\//i.test(ua)) {
    browser = "Safari";
  }

  // 3. Hardware & Environment Specs
  const specParts = [];
  const rawScreen = cleanTextToken(meta.screen, 20);
  if (/^\d{2,5}[x×]\d{2,5}$/i.test(rawScreen)) {
    const normalizedScreen = rawScreen.replace(/x/i, "×");
    const dpr = Number(meta.pixelRatio);
    const dprText = Number.isFinite(dpr) && dpr > 0 && dpr !== 1 ? ` (${Math.round(dpr * 100) / 100}x)` : "";
    specParts.push(`Màn hình ${normalizedScreen}${dprText}`);
  }
  if (metaArch && /^(arm|x86)/i.test(metaArch)) {
    const archLabel = /arm/i.test(metaArch) ? "ARM" : "x86";
    specParts.push(`Kiến trúc ${archLabel}`);
  }
  const cores = Number(meta.cpuCores);
  if (Number.isFinite(cores) && cores >= 1 && cores <= 256) {
    specParts.push(`${Math.round(cores)} luồng CPU`);
  }
  const mem = Number(meta.memoryGb);
  if (Number.isFinite(mem) && mem >= 0.25 && mem <= 1024) {
    specParts.push(`${mem}GB RAM`);
  }
  const tz = cleanTextToken(meta.timezone, 45);
  if (/^[A-Za-z0-9_+-]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?$/.test(tz)) {
    specParts.push(tz);
  }
  const lang = cleanTextToken(meta.language, 16);
  if (/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,4})?$/.test(lang)) {
    specParts.push(lang);
  }

  return {
    os: osLabel,
    browser,
    deviceType,
    deviceSummary: `${osLabel} • ${browser}`,
    specs: specParts.join(" • "),
    userAgent: ua
  };
}

function parseCookies(cookieHeader) {
  const out = {};
  const raw = String(cookieHeader || "");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function extractSessionToken(req, body) {
  if (body && typeof body.sessionToken === "string") {
    const candidate = body.sessionToken.trim();
    if (TOKEN_RE.test(candidate)) return candidate;
  }
  const headers = (req && req.headers) || {};
  const authHeader = String(headers.authorization || "");
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const candidate = authHeader.slice(7).trim();
    if (TOKEN_RE.test(candidate)) return candidate;
  }
  const cookies = parseCookies(headers.cookie);
  if (cookies[COOKIE_NAME] && TOKEN_RE.test(cookies[COOKIE_NAME])) {
    return cookies[COOKIE_NAME];
  }
  return "";
}

function setSessionCookie(req, res, rawToken) {
  if (!res || typeof res.setHeader !== "function") return;
  const headers = (req && req.headers) || {};
  const proto = String(headers["x-forwarded-proto"] || "");
  const host = String(headers.host || "");
  const isSecure = proto === "https" || (!host.startsWith("localhost") && !host.startsWith("127.0.0.1") && Boolean(proto));
  const secureFlag = isSecure ? "; Secure" : "";
  if (rawToken) {
    res.setHeader(
      "Set-Cookie",
      `${COOKIE_NAME}=${rawToken}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secureFlag}`
    );
  } else {
    res.setHeader(
      "Set-Cookie",
      `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag}`
    );
  }
}

function decoratePublicSessions(sessions, currentSessionId) {
  return sessions.map((s) => ({
    id: s.id,
    isCurrent: s.id === currentSessionId,
    ip: s.ip,
    os: s.os,
    browser: s.browser,
    deviceType: s.deviceType,
    deviceSummary: s.deviceSummary || `${s.os} • ${s.browser}`,
    specs: s.specs,
    createdAt: s.createdAt,
    lastSeenAt: s.lastSeenAt
  }));
}

function decoratePublicHistory(history, activeSessionIdSet, currentSessionId) {
  return history.map((h) => ({
    id: h.id,
    status: h.status,
    sessionId: h.sessionId,
    isActiveSession: Boolean(h.sessionId && activeSessionIdSet.has(h.sessionId)),
    isCurrentSession: Boolean(h.sessionId && h.sessionId === currentSessionId),
    ip: h.ip,
    os: h.os,
    browser: h.browser,
    deviceType: h.deviceType,
    deviceSummary: h.deviceSummary || `${h.os} • ${h.browser}`,
    specs: h.specs,
    createdAt: h.createdAt,
    revokedAt: h.revokedAt || null,
    revokeReason: h.revokeReason || null
  }));
}

function findMatchingSession(store, rawToken) {
  if (!rawToken || !TOKEN_RE.test(rawToken)) return null;
  const targetHash = hashSessionToken(rawToken);
  for (const s of store.sessions) {
    if (safeEqualHex(s.tokenHash, targetHash)) {
      return s;
    }
  }
  return null;
}

function verifyAdminRequest(req, body, adminPassword) {
  if (!adminPassword) return { ok: false };

  const token = extractSessionToken(req, body);
  if (token) {
    const store = readAuthStore(adminPassword);
    const matched = findMatchingSession(store, token);
    if (matched) {
      const nowMs = Date.now();
      const prevMs = Date.parse(matched.lastSeenAt || "") || 0;
      if (nowMs - prevMs > LAST_SEEN_WRITE_THROTTLE_MS) {
        matched.lastSeenAt = new Date(nowMs).toISOString();
        const latestIp = extractClientIp(req);
        if (latestIp) matched.ip = latestIp;
        try {
          writeAuthStore(store);
        } catch (_) {}
      }
      return { ok: true, via: "session", session: matched };
    }
  }

  if (body && typeof body.password === "string" && safeComparePassword(body.password, adminPassword)) {
    return { ok: true, via: "password", session: null };
  }

  return { ok: false };
}

function resolveRuntimeMode() {
  const githubToken = process.env.GITHUB_TOKEN || "";
  const isVercelProd = Boolean(process.env.VERCEL);
  return githubToken ? "vercel-github" : isVercelProd ? "missing-github-token" : "local-disk";
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const isVercelProd = Boolean(process.env.VERCEL);
  const adminPassword = process.env.ADMIN_PASSWORD || (isVercelProd ? "" : "admin123");
  if (!adminPassword) {
    return res.status(500).json({
      ok: false,
      error: "Chưa cấu hình mật khẩu quản trị ADMIN_PASSWORD trên máy chủ."
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      return res.status(400).json({ ok: false, error: "JSON không hợp lệ." });
    }
  }
  if (!body || typeof body !== "object") {
    return res.status(400).json({ ok: false, error: "Dữ liệu yêu cầu không hợp lệ." });
  }

  const action = String(body.action || "").trim();
  const ip = extractClientIp(req);
  const deviceInfo = buildDeviceInfo(req, body.clientMeta);
  const nowIso = new Date().toISOString();

  // 1. Đăng nhập lần đầu bằng mật khẩu -> Cấp token cố định + ghi lịch sử (kể cả khi nhập sai)
  if (action === "login") {
    const store = readAuthStore(adminPassword);
    const isValidPwd = safeComparePassword(body.password, adminPassword);

    if (!isValidPwd) {
      store.history.unshift({
        id: `log_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        status: "failed",
        sessionId: null,
        ip,
        ...deviceInfo,
        createdAt: nowIso,
        revokedAt: null,
        revokeReason: null
      });
      store.history = store.history.slice(0, MAX_HISTORY_ITEMS);
      try {
        writeAuthStore(store);
      } catch (_) {}

      await sleep(450);
      return res.status(401).json({
        ok: false,
        error: "Mật khẩu Admin không chính xác!"
      });
    }

    const rawToken = `adm_${crypto.randomBytes(32).toString("hex")}`;
    const sessionId = `ses_${Date.now().toString(36)}_${crypto.randomBytes(5).toString("hex")}`;
    const newSession = {
      id: sessionId,
      tokenHash: hashSessionToken(rawToken),
      ip,
      ...deviceInfo,
      createdAt: nowIso,
      lastSeenAt: nowIso
    };

    store.sessions.unshift(newSession);
    store.sessions = store.sessions.slice(0, MAX_ACTIVE_SESSIONS);

    store.history.unshift({
      id: `log_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
      status: "success",
      sessionId,
      ip,
      ...deviceInfo,
      createdAt: nowIso,
      revokedAt: null,
      revokeReason: null
    });
    store.history = store.history.slice(0, MAX_HISTORY_ITEMS);

    writeAuthStore(store);
    setSessionCookie(req, res, rawToken);

    const activeIds = new Set(store.sessions.map((s) => s.id));
    return res.status(200).json({
      ok: true,
      mode: resolveRuntimeMode(),
      sessionToken: rawToken,
      currentSessionId: sessionId,
      sessions: decoratePublicSessions(store.sessions, sessionId),
      history: decoratePublicHistory(store.history, activeIds, sessionId)
    });
  }

  // 2. Đăng xuất phiên của thiết bị hiện tại
  if (action === "logout") {
    const token = extractSessionToken(req, body);
    if (token) {
      const store = readAuthStore(adminPassword);
      const matched = findMatchingSession(store, token);
      if (matched) {
        store.sessions = store.sessions.filter((s) => s.id !== matched.id);
        for (const h of store.history) {
          if (h.sessionId === matched.id && !h.revokedAt) {
            h.revokedAt = nowIso;
            h.revokeReason = "self_logout";
          }
        }
        writeAuthStore(store);
      }
    }
    setSessionCookie(req, res, "");
    return res.status(200).json({ ok: true });
  }

  // Các hành động bên dưới đều yêu cầu phiên hợp lệ (hoặc mật khẩu hợp lệ)
  const token = extractSessionToken(req, body);
  const store = readAuthStore(adminPassword);
  const currentSession = token ? findMatchingSession(store, token) : null;
  const hasPasswordFallback =
    !currentSession && typeof body.password === "string" && safeComparePassword(body.password, adminPassword);

  if (!currentSession && !hasPasswordFallback) {
    setSessionCookie(req, res, "");
    await sleep(250);
    return res.status(401).json({
      ok: false,
      code: "session_invalid",
      error: "Phiên đăng nhập đã hết hiệu lực hoặc đã được đăng xuất từ thiết bị khác."
    });
  }

  const currentSessionId = currentSession ? currentSession.id : null;

  // 3. Khôi phục phiên đăng nhập 1 lần & lấy danh sách phiên + lịch sử
  if (action === "session") {
    if (currentSession) {
      currentSession.lastSeenAt = nowIso;
      if (ip) currentSession.ip = ip;
      if (body.clientMeta && typeof body.clientMeta === "object") {
        currentSession.os = deviceInfo.os;
        currentSession.browser = deviceInfo.browser;
        currentSession.deviceType = deviceInfo.deviceType;
        currentSession.deviceSummary = deviceInfo.deviceSummary;
        if (deviceInfo.specs) currentSession.specs = deviceInfo.specs;
      }
      writeAuthStore(store);
    }
    const activeIds = new Set(store.sessions.map((s) => s.id));
    return res.status(200).json({
      ok: true,
      mode: resolveRuntimeMode(),
      currentSessionId,
      sessions: decoratePublicSessions(store.sessions, currentSessionId),
      history: decoratePublicHistory(store.history, activeIds, currentSessionId)
    });
  }

  // 4. Đá đăng xuất 1 thiết bị cụ thể từ xa
  if (action === "revoke_session") {
    const targetId = String(body.targetSessionId || "").trim();
    if (!targetId) {
      return res.status(400).json({ ok: false, error: "Thiếu mã phiên thiết bị cần đăng xuất." });
    }
    if (currentSessionId && targetId === currentSessionId) {
      return res.status(400).json({
        ok: false,
        error: "Đây là thiết bị bạn đang sử dụng. Bấm nút Đăng xuất ở góc phải nếu muốn thoát máy này."
      });
    }
    const beforeLen = store.sessions.length;
    store.sessions = store.sessions.filter((s) => s.id !== targetId);
    const revokedCount = beforeLen - store.sessions.length;
    if (revokedCount > 0) {
      for (const h of store.history) {
        if (h.sessionId === targetId && !h.revokedAt) {
          h.revokedAt = nowIso;
          h.revokeReason = "kicked";
        }
      }
      writeAuthStore(store);
    }
    const activeIds = new Set(store.sessions.map((s) => s.id));
    return res.status(200).json({
      ok: true,
      revokedCount,
      currentSessionId,
      sessions: decoratePublicSessions(store.sessions, currentSessionId),
      history: decoratePublicHistory(store.history, activeIds, currentSessionId)
    });
  }

  // 5. Đăng xuất khỏi TẤT CẢ các phiên & thiết bị khác (trừ thiết bị đang sử dụng)
  if (action === "revoke_others") {
    if (!currentSessionId) {
      return res.status(400).json({ ok: false, error: "Không xác định được phiên của thiết bị đang sử dụng." });
    }
    const kickedIds = new Set();
    const kept = [];
    for (const s of store.sessions) {
      if (s.id === currentSessionId) {
        kept.push(s);
      } else {
        kickedIds.add(s.id);
      }
    }
    store.sessions = kept;
    if (kickedIds.size > 0) {
      for (const h of store.history) {
        if (h.sessionId && kickedIds.has(h.sessionId) && !h.revokedAt) {
          h.revokedAt = nowIso;
          h.revokeReason = "kicked_others";
        }
      }
      writeAuthStore(store);
    }
    const activeIds = new Set(store.sessions.map((s) => s.id));
    return res.status(200).json({
      ok: true,
      revokedCount: kickedIds.size,
      currentSessionId,
      sessions: decoratePublicSessions(store.sessions, currentSessionId),
      history: decoratePublicHistory(store.history, activeIds, currentSessionId)
    });
  }

  // 6. Dọn nhật ký lịch sử cũ (giữ lại dòng lịch sử của các phiên đang hoạt động để dễ đối chiếu)
  if (action === "clear_history") {
    const activeIds = new Set(store.sessions.map((s) => s.id));
    const beforeCount = store.history.length;
    store.history = store.history.filter((h) => h.sessionId && activeIds.has(h.sessionId));
    const clearedCount = beforeCount - store.history.length;
    writeAuthStore(store);
    return res.status(200).json({
      ok: true,
      clearedCount,
      currentSessionId,
      sessions: decoratePublicSessions(store.sessions, currentSessionId),
      history: decoratePublicHistory(store.history, activeIds, currentSessionId)
    });
  }

  return res.status(400).json({ ok: false, error: "Hành động không hợp lệ." });
}

handler.verifyAdminRequest = verifyAdminRequest;
handler.extractClientIp = extractClientIp;
handler.buildDeviceInfo = buildDeviceInfo;
module.exports = handler;
