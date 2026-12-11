const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { verifyAdminRequest } = require("./admin-auth");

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

function dataRevision(raw) {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function readLocalConfig() {
  const localPath = path.join(process.cwd(), DATA_FILE_PATH);
  const raw = fs.readFileSync(localPath, "utf8");
  return { revision: dataRevision(raw), data: JSON.parse(raw) };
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

function configError(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function revisionConflict() {
  return configError(409, "config_conflict", "Cấu hình đã thay đổi trong lúc bạn chỉnh sửa. Hãy sao chép nội dung đang sửa, tải lại trang quản trị rồi áp dụng lại.");
}

async function githubRequest(token, repo, branch, endpoint, method = "GET", body) {
  const response = await fetch(`https://api.github.com/repos/${repo}${endpoint}`, {
    method,
    headers: githubHeaders(token, Boolean(body)),
    cache: "no-store",
    body: body && JSON.stringify(body)
  });
  if (response.ok) return response.json();

  if (method === "PATCH") {
    const details = await response.text();
    if (/GH00[67]|GH013|protected branch|rule violations|through a pull request/i.test(details)) {
      throw configError(409, "github_branch_protected", `GitHub đang chặn cập nhật trực tiếp nhánh ${branch}. Kiểm tra quyền ghi của GITHUB_TOKEN và quyền miễn trừ trong ruleset của nhánh.`);
    }
    if (response.status === 409 || /fast[- ]forward/i.test(details)) throw revisionConflict();
  }
  if ([401, 403, 404].includes(response.status)) {
    throw configError(502, "github_access", `Không truy cập được cấu hình trên nhánh ${branch}. Kiểm tra GITHUB_REPO, GITHUB_BRANCH và quyền đọc, ghi Contents của GITHUB_TOKEN.`);
  }
  throw configError(502, "github_unavailable", `GitHub chưa lưu được cấu hình (mã ${response.status}). Vui lòng thử lại.`);
}

async function fetchGithubConfig(token, repo, branch, ref = branch) {
  const file = await githubRequest(token, repo, branch, `/contents/${DATA_FILE_PATH}?ref=${encodeURIComponent(ref)}`);
  const raw = Buffer.from(file.content, "base64").toString("utf8");
  return { revision: dataRevision(raw), data: JSON.parse(raw) };
}

function priceSnapshot(data) {
  const cards = Array.isArray(data.cards) ? data.cards : [];
  return JSON.stringify(cards.filter(Boolean).map((card) => {
    const tiers = Array.isArray(card.tiers) ? card.tiers : [];
    const prices = tiers.filter(Boolean).map((tier) => {
      const pts = Number(tier.points);
      const cleanPts = Number.isFinite(pts) && pts > 0 ? Math.round(pts) : 0;
      return JSON.stringify([
        String(tier.label ?? "").trim(),
        String(tier.buyPrice ?? "").trim(),
        cleanPts
      ]);
    }).sort();
    return JSON.stringify([card.id || card.name, prices]);
  }).sort());
}

function prepareSave(data, expectedRevision, current) {
  if (expectedRevision !== current.revision) {
    throw revisionConflict();
  }
  const updatedData = { ...data };
  const previousTime = current.data.lastUpdatedAt;
  if (priceSnapshot(data) !== priceSnapshot(current.data)) {
    updatedData.lastUpdatedAt = new Date().toISOString();
  } else if (typeof previousTime === "string" && Number.isFinite(Date.parse(previousTime))) {
    updatedData.lastUpdatedAt = previousTime;
  } else {
    delete updatedData.lastUpdatedAt;
  }
  const jsonText = JSON.stringify(updatedData, null, 2) + "\n";
  return { updatedData, jsonText, configJsText: buildConfigJsContent(updatedData) };
}

async function saveGithubData(token, repo, branch, data, expectedRevision) {
  const encodedBranch = encodeURIComponent(branch);
  const ref = await githubRequest(token, repo, branch, `/git/ref/heads/${encodedBranch}`);
  const parentSha = ref.object.sha;
  const current = await fetchGithubConfig(token, repo, branch, parentSha);
  const prepared = prepareSave(data, expectedRevision, current);
  const parent = await githubRequest(token, repo, branch, `/git/commits/${parentSha}`);
  const tree = await githubRequest(token, repo, branch, "/git/trees", "POST", {
    base_tree: parent.tree.sha,
    tree: [
      { path: DATA_FILE_PATH, mode: "100644", type: "blob", content: prepared.jsonText },
      { path: CONFIG_JS_PATH, mode: "100644", type: "blob", content: prepared.configJsText }
    ]
  });
  const commit = await githubRequest(token, repo, branch, "/git/commits", "POST", {
    message: "Chore(admin): Cap nhat dong bo data.json va config.js qua trang Admin",
    tree: tree.sha,
    parents: [parentSha]
  });
  await githubRequest(token, repo, branch, `/git/refs/heads/${encodedBranch}`, "PATCH", {
    sha: commit.sha,
    force: false
  });
  return prepared;
}

function saveLocalData(data, expectedRevision) {
  const prepared = prepareSave(data, expectedRevision, readLocalConfig());
  const dataPath = path.join(process.cwd(), DATA_FILE_PATH);
  const configPath = path.join(process.cwd(), CONFIG_JS_PATH);
  const suffix = `.${crypto.randomUUID()}.tmp`;
  const stagedData = dataPath + suffix;
  const stagedConfig = configPath + suffix;
  const previousConfig = fs.existsSync(configPath) ? fs.readFileSync(configPath) : null;
  try {
    fs.writeFileSync(stagedData, prepared.jsonText, "utf8");
    fs.writeFileSync(stagedConfig, prepared.configJsText, "utf8");
    fs.renameSync(stagedConfig, configPath);
    try {
      fs.renameSync(stagedData, dataPath);
    } catch (error) {
      if (previousConfig) fs.writeFileSync(configPath, previousConfig);
      else fs.unlinkSync(configPath);
      throw error;
    }
  } finally {
    fs.rmSync(stagedData, { force: true });
    fs.rmSync(stagedConfig, { force: true });
  }
  return prepared;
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
      if (tier.points !== undefined && tier.points !== null && tier.points !== "") {
        const ptsNum = Number(tier.points);
        if (!Number.isFinite(ptsNum) || ptsNum < 0) {
          return `Số điểm đổi của mệnh giá "${tier.label}" (${card.name}) không hợp lệ.`;
        }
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
          const current = await fetchGithubConfig(githubToken, githubRepo, githubBranch);
          return res.status(200).json({ ok: true, source: "github", ...current });
        } catch (_) {
          const { data } = readLocalConfig();
          return res.status(200).json({ ok: true, source: "local-fallback", data });
        }
      }
      const { data, revision } = readLocalConfig();
      return res.status(200).json({ ok: true, source: "local", data, revision: isVercelProd ? undefined : revision });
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

      const authCheck = verifyAdminRequest(req, body, adminPassword);
      if (!authCheck.ok) {
        // Chống dò mật khẩu tự động (Brute-force throttling)
        await sleep(450);
        return res.status(401).json({
          ok: false,
          code: "auth_required",
          error: "Mật khẩu Admin không chính xác hoặc phiên đăng nhập đã hết hiệu lực!"
        });
      }

      if (body.action === "verify") {
        return res.status(200).json({
          ok: true,
          mode: githubToken ? "vercel-github" : isVercelProd ? "missing-github-token" : "local-disk"
        });
      }

      if (body.action === "save") {
        if (typeof body.revision !== "string" || !body.revision) {
          throw configError(409, "config_revision_required", "Trang quản trị cần tải lại để nhận cấu hình mới nhất. Hãy sao chép nội dung đang sửa trước khi tải lại.");
        }
        const validationError = validateSiteData(body.data);
        if (validationError) {
          return res.status(400).json({ ok: false, error: validationError });
        }

        if (isVercelProd && !githubToken) {
          return res.status(500).json({
            ok: false,
            error: "Trên Vercel cần thêm biến môi trường GITHUB_TOKEN (Settings → Environment Variables) để lưu vĩnh viễn vào GitHub."
          });
        }

        const saved = githubToken
          ? await saveGithubData(githubToken, githubRepo, githubBranch, body.data, body.revision)
          : saveLocalData(body.data, body.revision);
        return res.status(200).json({
          ok: true,
          revision: dataRevision(saved.jsonText),
          lastUpdatedAt: saved.updatedData.lastUpdatedAt || null,
          message: githubToken ? "Đã lưu đồng bộ bảng giá và thông báo lên GitHub." : "Đã lưu đồng bộ bảng giá và thông báo trên máy."
        });
      }

      return res.status(400).json({ ok: false, error: "Hành động không hợp lệ." });
    }

    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    if (err.status && err.code) {
      return res.status(err.status).json({ ok: false, code: err.code, error: err.message });
    }
    return res.status(500).json({
      ok: false,
      error: "Máy chủ chưa xử lý được cấu hình. Vui lòng thử lại."
    });
  }
};
