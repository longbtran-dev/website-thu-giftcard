const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_REPO = "longbtran-dev/website-thu-giftcard";
const DEFAULT_BRANCH = "main";
const DATA_FILE_PATH = "data.json";
const CONFIG_JS_PATH = "config.js";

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

function buildConfigJsContent(data) {
  return [
    "// Cấu hình đồng bộ tự động với data.json (chỉnh sửa trực tiếp tại trang /admin)",
    "window.SITE_CONFIG = " + JSON.stringify(data, null, 2) + ";",
    ""
  ].join("\n");
}

function readLocalDataFile() {
  const localPath = path.join(process.cwd(), DATA_FILE_PATH);
  const raw = fs.readFileSync(localPath, "utf8");
  return JSON.parse(raw);
}

function githubHeaders(token, hasJsonBody) {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "website-thu-giftcard-vercel"
  };
  if (hasJsonBody) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

async function fetchGithubFile(token, repo, branch, filePath) {
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`;
  const resp = await fetch(url, {
    headers: githubHeaders(token, false),
    cache: "no-store"
  });

  if (!resp.ok) {
    throw new Error(`GitHub GET ${filePath} failed with status ${resp.status}`);
  }

  const json = await resp.json();
  const decoded = Buffer.from(json.content, "base64").toString("utf8");
  return {
    sha: json.sha,
    raw: decoded
  };
}

async function fetchGithubData(token, repo, branch) {
  const file = await fetchGithubFile(token, repo, branch, DATA_FILE_PATH);
  return {
    sha: file.sha,
    data: JSON.parse(file.raw)
  };
}

// Ưu tiên lưu đồng thời cả data.json và config.js trong 1 commit duy nhất qua Git Data API
async function saveGithubAtomicCommit(token, repo, branch, jsonText, configJsText) {
  const baseUrl = `https://api.github.com/repos/${repo}`;

  const refResp = await fetch(`${baseUrl}/git/ref/heads/${encodeURIComponent(branch)}`, {
    headers: githubHeaders(token, false),
    cache: "no-store"
  });
  if (!refResp.ok) throw new Error(`Git ref lookup failed (${refResp.status})`);
  const refData = await refResp.json();
  const latestCommitSha = refData.object.sha;

  const commitResp = await fetch(`${baseUrl}/git/commits/${latestCommitSha}`, {
    headers: githubHeaders(token, false),
    cache: "no-store"
  });
  if (!commitResp.ok) throw new Error(`Git commit lookup failed (${commitResp.status})`);
  const commitData = await commitResp.json();
  const baseTreeSha = commitData.tree.sha;

  const treeResp = await fetch(`${baseUrl}/git/trees`, {
    method: "POST",
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: [
        { path: DATA_FILE_PATH, mode: "100644", type: "blob", content: jsonText },
        { path: CONFIG_JS_PATH, mode: "100644", type: "blob", content: configJsText }
      ]
    })
  });
  if (!treeResp.ok) throw new Error(`Git tree create failed (${treeResp.status})`);
  const treeData = await treeResp.json();

  const newCommitResp = await fetch(`${baseUrl}/git/commits`, {
    method: "POST",
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      message: "Chore(admin): Cap nhat dong bo data.json va config.js qua trang Admin",
      tree: treeData.sha,
      parents: [latestCommitSha]
    })
  });
  if (!newCommitResp.ok) throw new Error(`Git commit create failed (${newCommitResp.status})`);
  const newCommitData = await newCommitResp.json();

  const updateRefResp = await fetch(`${baseUrl}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: "PATCH",
    headers: githubHeaders(token, true),
    body: JSON.stringify({ sha: newCommitData.sha })
  });
  if (!updateRefResp.ok) throw new Error(`Git ref update failed (${updateRefResp.status})`);
}

async function putSingleGithubFile(token, repo, branch, filePath, contentText, message) {
  const current = await fetchGithubFile(token, repo, branch, filePath);
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}`;
  const encodedContent = Buffer.from(contentText, "utf8").toString("base64");

  const putResp = await fetch(url, {
    method: "PUT",
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      message,
      content: encodedContent,
      sha: current.sha,
      branch
    })
  });

  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`GitHub PUT ${filePath} failed (${putResp.status}): ${errText}`);
  }
}

async function saveGithubData(token, repo, branch, newData) {
  const jsonText = JSON.stringify(newData, null, 2) + "\n";
  const configJsText = buildConfigJsContent(newData);

  try {
    await saveGithubAtomicCommit(token, repo, branch, jsonText, configJsText);
  } catch (_) {
    // Fallback an toàn qua Contents API nếu môi trường hạn chế Git Data API
    await putSingleGithubFile(
      token,
      repo,
      branch,
      DATA_FILE_PATH,
      jsonText,
      "Chore(admin): Cap nhat bang gia va thong bao (data.json)"
    );
    await putSingleGithubFile(
      token,
      repo,
      branch,
      CONFIG_JS_PATH,
      configJsText,
      "Chore(admin): Dong bo config.js voi data.json"
    );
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
  for (const card of data.cards) {
    if (!card || !Array.isArray(card.tiers) || card.tiers.length === 0) {
      return `Thẻ "${(card && card.name) || "Không tên"}" phải có ít nhất 1 mệnh giá.`;
    }
    for (const tier of card.tiers) {
      if (!tier || !String(tier.label || "").trim() || !String(tier.buyPrice || "").trim()) {
        return `Vui lòng điền đầy đủ Tên mệnh giá và Giá thu cho thẻ "${card.name}".`;
      }
    }
  }
  if (!data.popupNotice || typeof data.popupNotice !== "object") {
    return "Thiếu cấu hình thông báo Pop-up (popupNotice).";
  }
  if (!String(data.popupNotice.checkboxLabel || "").trim() || !String(data.popupNotice.confirmButtonText || "").trim()) {
    return "Không được để trống nội dung ô tích hoặc chữ trên nút xác nhận Pop-up.";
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
    if (req.method === "GET") {
      if (githubToken) {
        try {
          const { data } = await fetchGithubData(githubToken, githubRepo, githubBranch);
          return res.status(200).json({ ok: true, source: "github", data });
        } catch (_) {
          const fallback = readLocalDataFile();
          return res.status(200).json({ ok: true, source: "local-fallback", data: fallback });
        }
      }
      const localData = readLocalDataFile();
      return res.status(200).json({ ok: true, source: "local", data: localData });
    }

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
        // Chống dò mật khẩu tự động (Brute-force throttling)
        await sleep(450);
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
            message: "Đã lưu đồng bộ bảng giá & thông báo mới lên hệ thống thành công!"
          });
        }

        if (isVercelProd) {
          return res.status(500).json({
            ok: false,
            error: "Trên Vercel cần thêm biến môi trường GITHUB_TOKEN (Settings → Environment Variables) để lưu vĩnh viễn vào GitHub."
          });
        }

        // Chế độ chạy thử trên máy cá nhân (Localhost): ghi đồng bộ cả data.json và config.js
        const localDataPath = path.join(process.cwd(), DATA_FILE_PATH);
        const localConfigJsPath = path.join(process.cwd(), CONFIG_JS_PATH);
        fs.writeFileSync(localDataPath, JSON.stringify(body.data, null, 2) + "\n", "utf8");
        fs.writeFileSync(localConfigJsPath, buildConfigJsContent(body.data), "utf8");
        return res.status(200).json({
          ok: true,
          message: "Đã lưu đồng bộ vào data.json và config.js trên máy thành công!"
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
