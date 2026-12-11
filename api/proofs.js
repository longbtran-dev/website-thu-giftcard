const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { verifyAdminRequest } = require("./admin-auth");

const INDEX_FILE_NAME = "proofs.json";
const MAX_BATCH_ITEMS = 15;
const MAX_SINGLE_IMAGE_BYTES = 1400 * 1024; // 1.4 MB mỗi ảnh nén
const SAFE_PROOF_FILE_RE = /^prf_[a-z0-9_]+\.(webp|jpg|png)$/;
const SAFE_CATEGORY_RE = /^[a-z0-9_-]{1,32}$/;

function normalizeProofCategory(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase();
  if (!cleaned || cleaned === "all" || !SAFE_CATEGORY_RE.test(cleaned)) {
    return "general";
  }
  return cleaned;
}

function computeCategoryCounts(items) {
  const counts = {
    all: Array.isArray(items) ? items.length : 0,
    jollibee: 0,
    grabmart: 0,
    overwatch: 0,
    roblox: 0,
    general: 0
  };
  if (!Array.isArray(items)) return counts;
  for (const it of items) {
    const cat = normalizeProofCategory(it && it.category);
    counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

let indexCache = {
  filePath: "",
  mtimeMs: -1,
  size: -1,
  data: null
};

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

function getProofsDir() {
  return path.resolve(process.env.PROOFS_DIR || path.join(process.cwd(), "proofs-data"));
}

function ensureProofsDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function normalizeIndexData(rawObj) {
  const obj = rawObj && typeof rawObj === "object" ? rawObj : {};
  const rawBase = Number(obj.baseCount);
  const baseCount = Number.isFinite(rawBase) && rawBase >= 0 ? Math.min(1000000, Math.floor(rawBase)) : 0;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items = [];
  for (const item of rawItems) {
    if (!item || typeof item !== "object") continue;
    const file = String(item.file || "").trim();
    if (!SAFE_PROOF_FILE_RE.test(file)) continue;
    items.push({
      id: String(item.id || file.replace(/\.[^.]+$/, "")),
      file,
      category: normalizeProofCategory(item.category),
      width: Math.max(80, Math.min(4096, Number(item.width) || 473)),
      height: Math.max(80, Math.min(4096, Number(item.height) || 1024)),
      caption: String(item.caption || "").trim().slice(0, 120),
      createdAt: String(item.createdAt || new Date().toISOString())
    });
  }
  return {
    baseCount,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : null,
    items
  };
}

function readProofsIndex(dirPath) {
  const indexPath = path.join(dirPath, INDEX_FILE_NAME);
  try {
    const stat = fs.statSync(indexPath);
    if (
      indexCache.data &&
      indexCache.filePath === indexPath &&
      indexCache.mtimeMs === stat.mtimeMs &&
      indexCache.size === stat.size
    ) {
      return indexCache.data;
    }
    const raw = fs.readFileSync(indexPath, "utf8");
    const normalized = normalizeIndexData(JSON.parse(raw));
    indexCache = {
      filePath: indexPath,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      data: normalized
    };
    return normalized;
  } catch (_) {
    return { baseCount: 0, updatedAt: null, items: [] };
  }
}

function writeProofsIndex(dirPath, data) {
  ensureProofsDir(dirPath);
  const normalized = normalizeIndexData(data);
  normalized.updatedAt = new Date().toISOString();
  const indexPath = path.join(dirPath, INDEX_FILE_NAME);
  const tmpPath = `${indexPath}.${crypto.randomUUID()}.tmp`;
  const payload = JSON.stringify(normalized, null, 2) + "\n";
  try {
    fs.writeFileSync(tmpPath, payload, "utf8");
    fs.renameSync(tmpPath, indexPath);
    const stat = fs.statSync(indexPath);
    indexCache = {
      filePath: indexPath,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      data: normalized
    };
  } finally {
    fs.rmSync(tmpPath, { force: true });
  }
  return normalized;
}

function verifyImageMagicBytes(buf, ext) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  if (ext === "webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === "jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === "png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  return false;
}

function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawSub = match[1].toLowerCase();
  const ext = rawSub === "jpeg" ? "jpg" : rawSub;
  const buf = Buffer.from(match[2], "base64");
  if (buf.length < 32 || buf.length > MAX_SINGLE_IMAGE_BYTES) {
    return null;
  }
  if (!verifyImageMagicBytes(buf, ext)) {
    return null;
  }
  return { ext, buf };
}

function decoratePublicItem(item) {
  return {
    id: item.id,
    url: `/proofs/${item.file}`,
    category: normalizeProofCategory(item.category),
    width: item.width,
    height: item.height,
    caption: item.caption || "",
    createdAt: item.createdAt
  };
}

function resolveProofImagePath(relUrl) {
  if (typeof relUrl !== "string" || !relUrl.startsWith("/proofs/")) return null;
  const fileName = relUrl.slice("/proofs/".length);
  if (!SAFE_PROOF_FILE_RE.test(fileName)) return null;
  const dirPath = getProofsDir();
  const candidate = path.resolve(dirPath, fileName);
  if (!candidate.startsWith(dirPath + path.sep)) return null;
  return candidate;
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const isVercelProd = Boolean(process.env.VERCEL);
  const adminPassword = process.env.ADMIN_PASSWORD || (isVercelProd ? "" : "admin123");
  const proofsDir = getProofsDir();

  try {
    if (req.method === "GET") {
      const parsedUrl = new URL(req.url || "/api/proofs", "http://localhost");
      const rawPage = Number(parsedUrl.searchParams.get("page") || 1);
      const rawLimit = Number(parsedUrl.searchParams.get("limit") || 12);
      const rawCat = String(parsedUrl.searchParams.get("category") || "all")
        .trim()
        .toLowerCase();
      const category = rawCat && rawCat !== "all" && SAFE_CATEGORY_RE.test(rawCat) ? rawCat : "all";
      const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(48, Math.floor(rawLimit))) : 12;

      const index = readProofsIndex(proofsDir);
      const totalItems = index.items.length;
      const categoryCounts = computeCategoryCounts(index.items);
      const filteredList =
        category === "all"
          ? index.items
          : index.items.filter((it) => normalizeProofCategory(it.category) === category);
      const filteredTotal = filteredList.length;
      const start = (page - 1) * limit;
      const slice = start < filteredTotal ? filteredList.slice(start, start + limit) : [];
      const hasMore = start + slice.length < filteredTotal;

      return res.status(200).json({
        ok: true,
        category,
        page,
        limit,
        filteredTotal,
        totalItems,
        categoryCounts,
        baseCount: index.baseCount,
        displayTotal: index.baseCount + totalItems,
        updatedAt: index.updatedAt,
        hasMore,
        items: slice.map(decoratePublicItem)
      });
    }

    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") {
        body = JSON.parse(body);
      }
      if (!body || typeof body !== "object") {
        return res.status(400).json({ ok: false, error: "Dữ liệu yêu cầu không hợp lệ." });
      }

      if (!adminPassword) {
        return res.status(500).json({
          ok: false,
          error: "Chưa cấu hình mật khẩu quản trị ADMIN_PASSWORD trên máy chủ."
        });
      }

      const authCheck = verifyAdminRequest(req, body, adminPassword);
      if (!authCheck.ok) {
        await sleep(450);
        return res.status(401).json({
          ok: false,
          code: "auth_required",
          error: "Mật khẩu Admin không chính xác hoặc phiên đăng nhập đã hết hiệu lực!"
        });
      }

      if (isVercelProd) {
        return res.status(501).json({
          ok: false,
          error: "Kho lưu trữ hàng ngàn ảnh bằng chứng hoạt động trực tiếp trên ổ cứng máy chủ thuvoucher.vn."
        });
      }

      if (body.action === "upload") {
        const incoming = Array.isArray(body.items) ? body.items : [];
        if (incoming.length === 0) {
          return res.status(400).json({ ok: false, error: "Chưa có ảnh nào để tải lên." });
        }
        if (incoming.length > MAX_BATCH_ITEMS) {
          return res.status(400).json({
            ok: false,
            error: `Mỗi lượt đẩy tối đa ${MAX_BATCH_ITEMS} ảnh. Hệ thống sẽ tự chia lô tự động.`
          });
        }

        ensureProofsDir(proofsDir);
        const now = Date.now();
        const createdEntries = [];
        const writtenPaths = [];

        try {
          for (let i = 0; i < incoming.length; i++) {
            const rawItem = incoming[i];
            if (!rawItem || typeof rawItem !== "object") {
              throw new Error(`Ảnh thứ ${i + 1} không đúng định dạng.`);
            }
            const parsed = parseImageDataUrl(rawItem.dataUrl);
            if (!parsed) {
              throw new Error(`Ảnh thứ ${i + 1} không hợp lệ hoặc vượt quá dung lượng cho phép.`);
            }
            const id = `prf_${now + i}_${crypto.randomBytes(4).toString("hex")}`;
            const fileName = `${id}.${parsed.ext}`;
            const destPath = path.join(proofsDir, fileName);
            fs.writeFileSync(destPath, parsed.buf);
            writtenPaths.push(destPath);

            createdEntries.push({
              id,
              file: fileName,
              category: normalizeProofCategory(rawItem.category || body.category),
              width: Math.max(80, Math.min(4096, Math.round(Number(rawItem.width) || 473))),
              height: Math.max(80, Math.min(4096, Math.round(Number(rawItem.height) || 1024))),
              caption: String(rawItem.caption || "").trim().slice(0, 120),
              createdAt: new Date(now + i).toISOString()
            });
          }

          const current = readProofsIndex(proofsDir);
          const nextItems = [...createdEntries, ...current.items];
          const saved = writeProofsIndex(proofsDir, {
            baseCount: current.baseCount,
            items: nextItems
          });

          return res.status(200).json({
            ok: true,
            addedCount: createdEntries.length,
            added: createdEntries.map(decoratePublicItem),
            totalItems: saved.items.length,
            categoryCounts: computeCategoryCounts(saved.items),
            baseCount: saved.baseCount,
            displayTotal: saved.baseCount + saved.items.length
          });
        } catch (uploadErr) {
          for (const p of writtenPaths) {
            fs.rmSync(p, { force: true });
          }
          return res.status(400).json({
            ok: false,
            error: uploadErr.message || "Không lưu được lô ảnh tải lên."
          });
        }
      }

      if (body.action === "delete") {
        const rawIds = Array.isArray(body.ids)
          ? body.ids
          : typeof body.id === "string"
            ? [body.id]
            : [];
        const idSet = new Set(rawIds.map((x) => String(x || "").trim()).filter(Boolean));
        if (idSet.size === 0) {
          return res.status(400).json({ ok: false, error: "Chưa chọn ảnh cần xóa." });
        }

        const current = readProofsIndex(proofsDir);
        const removed = [];
        const remaining = [];
        for (const item of current.items) {
          if (idSet.has(item.id)) removed.push(item);
          else remaining.push(item);
        }

        const saved = writeProofsIndex(proofsDir, {
          baseCount: current.baseCount,
          items: remaining
        });

        for (const item of removed) {
          if (SAFE_PROOF_FILE_RE.test(item.file)) {
            const fp = path.resolve(proofsDir, item.file);
            if (fp.startsWith(proofsDir + path.sep)) {
              fs.rmSync(fp, { force: true });
            }
          }
        }

        return res.status(200).json({
          ok: true,
          deletedCount: removed.length,
          totalItems: saved.items.length,
          categoryCounts: computeCategoryCounts(saved.items),
          baseCount: saved.baseCount,
          displayTotal: saved.baseCount + saved.items.length
        });
      }

      if (body.action === "update_category") {
        const rawIds = Array.isArray(body.ids)
          ? body.ids
          : typeof body.id === "string"
            ? [body.id]
            : [];
        const idSet = new Set(rawIds.map((x) => String(x || "").trim()).filter(Boolean));
        if (idSet.size === 0) {
          return res.status(400).json({ ok: false, error: "Chưa chọn ảnh cần đổi khu vực." });
        }
        const nextCat = normalizeProofCategory(body.category);
        const current = readProofsIndex(proofsDir);
        let updatedCount = 0;
        const nextItems = current.items.map((item) => {
          if (!idSet.has(item.id)) return item;
          updatedCount++;
          return { ...item, category: nextCat };
        });
        const saved = writeProofsIndex(proofsDir, {
          baseCount: current.baseCount,
          items: nextItems
        });
        return res.status(200).json({
          ok: true,
          updatedCount,
          category: nextCat,
          totalItems: saved.items.length,
          categoryCounts: computeCategoryCounts(saved.items),
          baseCount: saved.baseCount,
          displayTotal: saved.baseCount + saved.items.length
        });
      }

      if (body.action === "update_item") {
        const targetId = String(body.id || "").trim();
        if (!targetId) {
          return res.status(400).json({ ok: false, error: "Thiếu mã định danh ảnh cần cập nhật." });
        }
        const current = readProofsIndex(proofsDir);
        const idx = current.items.findIndex((it) => it && it.id === targetId);
        if (idx < 0) {
          return res.status(404).json({ ok: false, error: "Không tìm thấy ảnh giao dịch cần sửa." });
        }

        const existing = current.items[idx];
        const nextItem = { ...existing };
        if (body.category !== undefined) {
          nextItem.category = normalizeProofCategory(body.category);
        }
        if (body.caption !== undefined) {
          nextItem.caption = String(body.caption || "").trim().slice(0, 120);
        }

        let stagedNewPath = "";
        let oldFileToDelete = "";
        if (body.dataUrl !== undefined && body.dataUrl !== null && body.dataUrl !== "") {
          const parsed = parseImageDataUrl(body.dataUrl);
          if (!parsed) {
            return res.status(400).json({
              ok: false,
              error: "Dữ liệu ảnh cập nhật không hợp lệ hoặc vượt quá dung lượng cho phép."
            });
          }
          ensureProofsDir(proofsDir);
          const freshFile = `prf_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${parsed.ext}`;
          stagedNewPath = path.join(proofsDir, freshFile);
          fs.writeFileSync(stagedNewPath, parsed.buf);
          oldFileToDelete = existing.file !== freshFile ? existing.file : "";
          nextItem.file = freshFile;
          if (body.width) {
            nextItem.width = Math.max(80, Math.min(4096, Math.round(Number(body.width) || existing.width)));
          }
          if (body.height) {
            nextItem.height = Math.max(80, Math.min(4096, Math.round(Number(body.height) || existing.height)));
          }
        }

        try {
          const nextItems = current.items.slice();
          nextItems[idx] = nextItem;
          const saved = writeProofsIndex(proofsDir, {
            baseCount: current.baseCount,
            items: nextItems
          });

          if (oldFileToDelete && SAFE_PROOF_FILE_RE.test(oldFileToDelete)) {
            const oldPath = path.resolve(proofsDir, oldFileToDelete);
            if (oldPath.startsWith(proofsDir + path.sep)) {
              fs.rmSync(oldPath, { force: true });
            }
          }

          return res.status(200).json({
            ok: true,
            item: decoratePublicItem(nextItem),
            totalItems: saved.items.length,
            categoryCounts: computeCategoryCounts(saved.items),
            baseCount: saved.baseCount,
            displayTotal: saved.baseCount + saved.items.length
          });
        } catch (err) {
          if (stagedNewPath) {
            fs.rmSync(stagedNewPath, { force: true });
          }
          throw err;
        }
      }

      if (body.action === "settings") {
        const rawBase = Number(body.baseCount);
        if (!Number.isFinite(rawBase) || rawBase < 0 || rawBase > 1000000) {
          return res.status(400).json({
            ok: false,
            error: "Số lượng giao dịch tích lũy cộng thêm phải từ 0 đến 1.000.000."
          });
        }
        const current = readProofsIndex(proofsDir);
        const saved = writeProofsIndex(proofsDir, {
          baseCount: Math.floor(rawBase),
          items: current.items
        });
        return res.status(200).json({
          ok: true,
          totalItems: saved.items.length,
          categoryCounts: computeCategoryCounts(saved.items),
          baseCount: saved.baseCount,
          displayTotal: saved.baseCount + saved.items.length,
          message: "Đã cập nhật bộ đếm tổng giao dịch hiển thị."
        });
      }

      return res.status(400).json({ ok: false, error: "Hành động không hợp lệ." });
    }

    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (_) {
    return res.status(500).json({
      ok: false,
      error: "Máy chủ chưa xử lý được yêu cầu ảnh giao dịch. Vui lòng thử lại."
    });
  }
}

handler.resolveProofImagePath = resolveProofImagePath;
handler.getProofsDir = getProofsDir;

module.exports = handler;
