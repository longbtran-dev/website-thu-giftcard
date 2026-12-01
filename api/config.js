const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_REPO = "longbtran-dev/website-thu-giftcard";
const DEFAULT_BRANCH = "main";
const DATA_FILE_PATH = "data.json";

function safeComparePassword(input, expected) {
  if (typeof input !== "string" || typeof expected !== "string" || !expected) {
    return false;
  }
  const bufA = Buffer.from(input, "utf8");
  const bufB = Buffer.from(expected, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readLocalDataFile() {
  const localPath = path.join(process.cwd(), DATA_FILE_PATH);
  const raw = fs.readFileSync(localPath, "utf8");
  return JSON.parse(raw);
}

async function fetchGithubData(token, repo, branch) {
  const url = `https://api.github.com/repos/${repo}/contents/${DATA_FILE_PATH}?ref=${encodeURIComponent(branch)}`;
  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "website-thu-giftcard-vercel"
    },
    cache: "no-store"
  });

  if (!resp.ok) {
    throw new Error(`GitHub GET failed with status ${resp.status}`);
  }

  const json = await resp.json();
  const decoded = Buffer.from(json.content, "base64").toString("utf8");
  return {
    sha: json.sha,
    data: JSON.parse(decoded)
  };
}

async function saveGithubData(token, repo, branch, newData) {
  const current = await fetchGithubData(token, repo, branch);
  const url = `https://api.github.com/repos/${repo}/contents/${DATA_FILE_PATH}`;
  const encodedContent = Buffer.from(JSON.stringify(newData, null, 2) + "\n", "utf8").toString("base64");

  const putResp = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "website-thu-giftcard-vercel"
    },
    body: JSON.stringify({
      message: "Chore(admin): Cap nhat bang gia va thong bao qua trang Admin",
      content: encodedContent,
      sha: current.sha,
      branch
    })
  });

  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`GitHub PUT failed (${putResp.status}): ${errText}`);
  }
}

function validateSiteData(data) {
  if (!data || typeof data !== "object") return "Dữ liệu không hợp lệ.";
  if (!data.shopStatus || typeof data.shopStatus.isBuying !== "boolean") {
    return "Thiếu cấu hình trạng thái shop (shopStatus).";
  }
  if (!Array.isArray(data.cards) || data.cards.length === 0) {
    return "Danh sách thẻ (cards) không hợp lệ.";
  }
  if (!data.popupNotice || typeof data.popupNotice !== "object") {
    return "Thiếu cấu hình thông báo Pop-up (popupNotice).";
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const githubToken = process.env.GITHUB_TOKEN || "";
  const githubRepo = process.env.GITHUB_REPO || DEFAULT_REPO;
  const githubBranch = process.env.GITHUB_BRANCH || DEFAULT_BRANCH;
  const isVercelProd = Boolean(process.env.VERCEL);
  const adminPassword = process.env.ADMIN_PASSWORD || (isVercelProd ? "" : "admin123");

  try {
    // GET: Trả về cấu hình mới nhất (ưu tiên đọc trực tiếp từ GitHub API để không bị trễ khi vừa bấm Lưu)
    if (req.method === "GET") {
      if (githubToken) {
        try {
          const { data } = await fetchGithubData(githubToken, githubRepo, githubBranch);
          return res.status(200).json({ ok: true, source: "github", data });
        } catch (ghErr) {
          const fallback = readLocalDataFile();
          return res.status(200).json({ ok: true, source: "local-fallback", data: fallback });
        }
      }
      const localData = readLocalDataFile();
      return res.status(200).json({ ok: true, source: "local", data: localData });
    }

    // POST: Kiểm tra mật khẩu Admin hoặc Lưu cấu hình mới
    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") {
        body = JSON.parse(body);
      }

      if (!adminPassword) {
        return res.status(500).json({
          ok: false,
          error: "Chưa cài đặt biến môi trường ADMIN_PASSWORD trên Vercel (Settings → Environment Variables)."
        });
      }

      if (!safeComparePassword(body && body.password, adminPassword)) {
        return res.status(401).json({
          ok: false,
          error: "Mật khẩu Admin không chính xác!"
        });
      }

      if (body.action === "verify") {
        return res.status(200).json({
          ok: true,
          mode: githubToken ? "vercel-github" : isVercelProd ? "missing-github-token" : "local-disk"
        });
      }

      if (body.action === "save") {
        const validationError = validateSiteData(body.data);
        if (validationError) {
          return res.status(400).json({ ok: false, error: validationError });
        }

        if (githubToken) {
          await saveGithubData(githubToken, githubRepo, githubBranch, body.data);
          return res.status(200).json({
            ok: true,
            message: "Đã lưu bảng giá & thông báo mới lên hệ thống thành công!"
          });
        }

        if (isVercelProd) {
          return res.status(500).json({
            ok: false,
            error: "Trên Vercel cần thêm biến môi trường GITHUB_TOKEN (Settings → Environment Variables) để lưu vĩnh viễn vào GitHub."
          });
        }

        // Chế độ chạy thử trên máy cá nhân (Localhost): ghi trực tiếp vào data.json
        const localPath = path.join(process.cwd(), DATA_FILE_PATH);
        fs.writeFileSync(localPath, JSON.stringify(body.data, null, 2) + "\n", "utf8");
        return res.status(200).json({
          ok: true,
          message: "Đã lưu trực tiếp vào file data.json trên máy thành công!"
        });
      }

      return res.status(400).json({ ok: false, error: "Hành động không hợp lệ." });
    }

    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || "Lỗi máy chủ nội bộ."
    });
  }
};
