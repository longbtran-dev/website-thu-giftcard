// Local Development Server (chạy giống hệt môi trường Vercel + hỗ trợ /api/config & /admin)
const http = require("http");
const fs = require("fs");
const path = require("path");
const apiConfigHandler = require("./api/config");

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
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

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);

  if (cleanUrl === "/api/config") {
    enhanceResponse(res);
    if (req.method === "POST") {
      let rawBody = "";
      req.on("data", (chunk) => {
        rawBody += chunk;
      });
      req.on("end", () => {
        try {
          req.body = rawBody ? JSON.parse(rawBody) : {};
        } catch (e) {
          res.status(400).json({ ok: false, error: "JSON không hợp lệ" });
          return;
        }
        apiConfigHandler(req, res);
      });
      return;
    }
    apiConfigHandler(req, res);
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

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(process.cwd(), safePath);

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`READY_ON_http://localhost:${PORT}`);
});
