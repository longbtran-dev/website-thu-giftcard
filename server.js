// Production & Local HTTP Server (hỗ trợ /api/config, /api/proofs, /proofs/*, /admin, /:slug sau Reverse Proxy Caddy/Nginx)
const http = require("http");
const fs = require("fs");
const path = require("path");
const apiConfigHandler = require("./api/config");
const apiProofsHandler = require("./api/proofs");
const apiAdminAuthHandler = require("./api/admin-auth");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const ROOT_DIR = path.resolve(__dirname);
const ASSETS_DIR = path.join(ROOT_DIR, "assets");
const MAX_BODY_BYTES = 256 * 1024;
const MAX_PROOFS_BODY_BYTES = 12 * 1024 * 1024;

const PUBLIC_ROOT_FILES = new Set([
  "/index.html",
  "/admin.html",
  "/styles.css",
  "/app.js",
  "/admin.js",
  "/config.js",
  "/data.json"
]);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function enhanceResponse(res) {
  res.status = function (code) {
    res.statusCode = code;
    return res;
  };
  res.json = function (obj) {
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(obj));
  };
  return res;
}

function resolveAllowedPublicFile(relPath) {
  if (PUBLIC_ROOT_FILES.has(relPath)) {
    return path.join(ROOT_DIR, relPath.slice(1));
  }
  if (relPath.startsWith("/assets/")) {
    const subPath = relPath.slice("/assets/".length);
    if (!subPath || subPath.split("/").some((seg) => !seg || seg.startsWith("."))) {
      return null;
    }
    const candidate = path.resolve(ASSETS_DIR, subPath);
    if (candidate.startsWith(ASSETS_DIR + path.sep)) {
      return candidate;
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  let cleanUrl = "/";
  try {
    cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch (_) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("400 Bad Request");
    return;
  }

  if (cleanUrl === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end("ok");
    return;
  }

  if (cleanUrl === "/api/config" || cleanUrl === "/api/proofs" || cleanUrl === "/api/admin-auth") {
    const isProofsApi = cleanUrl === "/api/proofs";
    const apiHandler =
      cleanUrl === "/api/admin-auth"
        ? apiAdminAuthHandler
        : isProofsApi
          ? apiProofsHandler
          : apiConfigHandler;
    const maxBytes = isProofsApi ? MAX_PROOFS_BODY_BYTES : MAX_BODY_BYTES;
    enhanceResponse(res);
    if (req.method === "POST") {
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      req.on("data", (chunk) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
          aborted = true;
          res.status(413).json({ ok: false, error: "Dữ liệu gửi lên vượt quá giới hạn cho phép." });
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (aborted) return;
        try {
          const rawBody = chunks.length ? Buffer.concat(chunks).toString("utf8") : "";
          req.body = rawBody ? JSON.parse(rawBody) : {};
        } catch (_) {
          res.status(400).json({ ok: false, error: "JSON không hợp lệ" });
          return;
        }
        apiHandler(req, res);
      });
      return;
    }
    apiHandler(req, res);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("405 Method Not Allowed");
    return;
  }

  if (cleanUrl.startsWith("/proofs/")) {
    const proofFilePath = apiProofsHandler.resolveProofImagePath(cleanUrl);
    if (!proofFilePath) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }
    fs.readFile(proofFilePath, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("404 Not Found");
        return;
      }
      const ext = path.extname(proofFilePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable"
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      res.end(data);
    });
    return;
  }

  if (cleanUrl.length > 1 && cleanUrl.endsWith("/") && cleanUrl !== "/admin/") {
    const trimmed = cleanUrl.replace(/\/+$/, "");
    if (/^\/[^/.]+$/.test(trimmed)) {
      const rawQuery = (req.url || "").includes("?") ? "?" + req.url.split("?").slice(1).join("?") : "";
      res.writeHead(307, { Location: trimmed + rawQuery });
      res.end();
      return;
    }
  }

  let relPath = cleanUrl;
  if (relPath === "/") relPath = "/index.html";
  else if (relPath === "/favicon.ico") relPath = "/assets/favicon.png";
  else if (relPath === "/admin" || relPath === "/admin/") relPath = "/admin.html";
  else if (/^\/[^/.]+$/.test(relPath)) relPath = "/index.html";

  const fullPath = resolveAllowedPublicFile(relPath);
  if (!fullPath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not Found");
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const cacheHeader = relPath.startsWith("/assets/fonts/")
      ? "public, max-age=31536000, immutable"
      : relPath.startsWith("/assets/")
        ? "public, max-age=86400"
        : "no-cache, no-store, must-revalidate";
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": cacheHeader
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(data);
  });
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`READY_ON_http://${HOST}:${PORT}`);
  });
}

module.exports = { server };
