const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const rootDir = path.resolve(__dirname, "..");
const proofsHandler = require("../api/proofs");

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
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

function makeFakeWebpDataUrl(seedByte = 0x42) {
  // Minimal 36-byte valid RIFF....WEBP header + payload for magic-byte verification
  const buf = Buffer.alloc(40, seedByte);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(32, 4);
  buf.write("WEBP", 8, "ascii");
  buf.write("VP8 ", 12, "ascii");
  return `data:image/webp;base64,${buf.toString("base64")}`;
}

test("/api/proofs supports batch WebP upload, pagination, baseCount settings, deletion, and path security", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "thuvoucher-proofs-test-"));
  const prevProofsDir = process.env.PROOFS_DIR;
  const prevAdminPwd = process.env.ADMIN_PASSWORD;
  process.env.PROOFS_DIR = tmpDir;
  process.env.ADMIN_PASSWORD = "test-secret-pwd";

  try {
    // 1. Initial GET returns empty state cleanly
    let res = createMockRes();
    await proofsHandler({ method: "GET", url: "/api/proofs?page=1&limit=12" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.totalItems, 0);
    assert.equal(res.body.items.length, 0);

    // 2. Rejects forged non-image payload disguised as data:image/webp
    res = createMockRes();
    const fakeScriptBuf = Buffer.from("not-a-real-webp-image-at-all-1234567890", "utf8");
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: {
          action: "upload",
          password: "test-secret-pwd",
          items: [{ dataUrl: `data:image/webp;base64,${fakeScriptBuf.toString("base64")}` }]
        }
      },
      res
    );
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.ok, false);

    // 3. Uploads 3 valid WebP proofs across distinct card zones (jollibee & roblox)
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: {
          action: "upload",
          password: "test-secret-pwd",
          items: [
            { dataUrl: makeFakeWebpDataUrl(0x11), category: "roblox", width: 473, height: 1024 },
            { dataUrl: makeFakeWebpDataUrl(0x22), category: "jollibee", width: 473, height: 1024 },
            { dataUrl: makeFakeWebpDataUrl(0x33), category: "roblox", width: 473, height: 1024 }
          ]
        }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.addedCount, 3);
    assert.equal(res.body.totalItems, 3);
    assert.equal(res.body.categoryCounts.roblox, 2);
    assert.equal(res.body.categoryCounts.jollibee, 1);

    // 4. Paginates page 1 (limit 2) and filters per-card zone (?category=roblox)
    res = createMockRes();
    await proofsHandler({ method: "GET", url: "/api/proofs?page=1&limit=2" }, res);
    assert.equal(res.body.items.length, 2);
    assert.equal(res.body.hasMore, true);

    const firstId = res.body.items[0].id;
    const firstUrl = res.body.items[0].url;
    const resolvedImgPath = proofsHandler.resolveProofImagePath(firstUrl);
    assert.ok(resolvedImgPath && fs.existsSync(resolvedImgPath));

    // Filter specifically by category=roblox
    res = createMockRes();
    await proofsHandler({ method: "GET", url: "/api/proofs?page=1&limit=12&category=roblox" }, res);
    assert.equal(res.body.filteredTotal, 2);
    assert.equal(res.body.items.length, 2);
    assert.ok(res.body.items.every((it) => it.category === "roblox"));

    // Move 1 item from roblox -> grabmart via update_category
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: {
          action: "update_category",
          password: "test-secret-pwd",
          ids: [firstId],
          category: "grabmart"
        }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.updatedCount, 1);
    assert.equal(res.body.categoryCounts.grabmart, 1);
    assert.equal(res.body.categoryCounts.roblox, 1);

    // Path traversal attempts must return null
    assert.equal(proofsHandler.resolveProofImagePath("/proofs/../data.json"), null);
    assert.equal(proofsHandler.resolveProofImagePath("/proofs/evil.js"), null);

    res = createMockRes();
    await proofsHandler({ method: "GET", url: "/api/proofs?page=2&limit=2" }, res);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.hasMore, false);

    // 5. Updates baseCount and reflects in displayTotal
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: { action: "settings", password: "test-secret-pwd", baseCount: 1000 }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.displayTotal, 1003);

    // 5b. Updates an existing published proof via update_item (category + new redacted image file with cache-busting filename)
    const secondId = res.body.displayTotal ? (await (async () => {
      const r = createMockRes();
      await proofsHandler({ method: "GET", url: "/api/proofs?page=1&limit=12" }, r);
      return r.body.items[1];
    })()) : null;
    assert.ok(secondId && secondId.id);
    const oldSecondDiskPath = proofsHandler.resolveProofImagePath(secondId.url);
    assert.ok(oldSecondDiskPath && fs.existsSync(oldSecondDiskPath));

    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: {
          action: "update_item",
          password: "test-secret-pwd",
          id: secondId.id,
          category: "overwatch",
          dataUrl: makeFakeWebpDataUrl(0x77),
          width: 480,
          height: 1040
        }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.item.id, secondId.id);
    assert.equal(res.body.item.category, "overwatch");
    assert.equal(res.body.item.width, 480);
    assert.notEqual(res.body.item.url, secondId.url, "Updated image must get a fresh immutable filename to bust browser cache");
    assert.equal(fs.existsSync(oldSecondDiskPath), false, "Old replaced image file must be cleaned up from disk");
    const newSecondDiskPath = proofsHandler.resolveProofImagePath(res.body.item.url);
    assert.ok(newSecondDiskPath && fs.existsSync(newSecondDiskPath));
    assert.equal(res.body.categoryCounts.overwatch, 1);

    // Unknown id returns 404 on update_item
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: {
          action: "update_item",
          password: "test-secret-pwd",
          id: "prf_nonexistent_999",
          category: "roblox"
        }
      },
      res
    );
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.ok, false);

    // 6. Deletes 1 proof and removes file from disk
    res = createMockRes();
    await proofsHandler(
      {
        method: "POST",
        url: "/api/proofs",
        body: { action: "delete", password: "test-secret-pwd", ids: [firstId] }
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.deletedCount, 1);
    assert.equal(res.body.totalItems, 2);
    assert.equal(fs.existsSync(resolvedImgPath), false);
  } finally {
    if (prevProofsDir === undefined) delete process.env.PROOFS_DIR;
    else process.env.PROOFS_DIR = prevProofsDir;
    if (prevAdminPwd === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevAdminPwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Smart Auto-Blur detects and blurs customer header, avatar, underlined phone, left QR, and receipt recipient while preserving payment amount", () => {
  const noop = () => {};
  const el = {
    value: "",
    checked: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    style: {},
    classList: { add: noop, remove: noop, toggle: noop },
    addEventListener: noop,
    querySelector: () => el,
    querySelectorAll: () => []
  };
  const sb = {
    location: { hostname: "localhost" },
    window: { location: { hostname: "localhost" }, addEventListener: noop, confirm: () => true },
    document: { getElementById: () => el, querySelectorAll: () => [], addEventListener: noop },
    Intl,
    setTimeout: () => 1,
    clearTimeout: noop,
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    Uint8ClampedArray,
    Uint8Array,
    Int32Array
  };
  sb.window.window = sb.window;
  sb.window.document = sb.document;
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, "config.js"), "utf8"), sb);
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, "admin.js"), "utf8"), sb);

  const { detectSmartAutoBlurRects, applyRedactionRectsToRgba } = sb.window.__adminProofBlurTools;
  const W = 400;
  const H = 880;
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    rgba[i * 4 + 3] = 255; // Nền đen Messenger Dark Mode
  }

  const fillRect = (x0, y0, w, h, r, g, b) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const p = (y * W + x) * 4;
        rgba[p] = r;
        rgba[p + 1] = g;
        rgba[p + 2] = b;
      }
    }
  };

  // 1. Avatar khách bên lề trái
  fillRect(14, 195, 26, 26, 180, 140, 120);

  // 2. Bong bóng SĐT có gạch chân bên trái
  fillRect(56, 192, 118, 34, 48, 50, 54);
  fillRect(68, 218, 94, 2, 235, 235, 235);

  // 3. Thẻ QR Bank khách bên trái (nền trắng + ô caro đen trắng độ tương phản cực cao)
  fillRect(62, 310, 136, 210, 245, 248, 240);
  for (let y = 340; y < 430; y++) {
    for (let x = 88; x < 178; x++) {
      const black = ((x >> 1) + (y >> 1)) % 2 === 0;
      const v = black ? 5 : 250;
      const p = (y * W + x) * 4;
      rgba[p] = v;
      rgba[p + 1] = v;
      rgba[p + 2] = v;
    }
  }

  // 4. Thẻ Bill ZaloPay bên phải: dòng tiền xanh dương ở trên + tên người nhận caro đen bên dưới
  fillRect(240, 520, 148, 250, 250, 252, 252);
  // Dòng số tiền 185.000đ màu xanh dương đặc trưng ZaloPay
  fillRect(256, 610, 96, 16, 18, 96, 224);
  // Vùng tên & STK người nhận bên dưới số tiền (y = 650..690)
  for (let y = 650; y < 690; y++) {
    for (let x = 258; x < 366; x++) {
      const v = (x + y) % 2 === 0 ? 15 : 248;
      const p = (y * W + x) * 4;
      rgba[p] = v;
      rgba[p + 1] = v;
      rgba[p + 2] = v;
    }
  }

  const rects = detectSmartAutoBlurRects(rgba, W, H);
  assert.ok(rects.length >= 5, `Expected at least 5 detected PII rects, got ${rects.length}`);

  applyRedactionRectsToRgba(rgba, W, H, rects);

  // Dòng tiền xanh dương (280, 616) vẫn giữ nguyên sắc nét không bị làm mờ
  const pricePixelIdx = (616 * W + 280) * 4;
  assert.equal(rgba[pricePixelIdx], 18);
  assert.equal(rgba[pricePixelIdx + 1], 96);
  assert.equal(rgba[pricePixelIdx + 2], 224);

  // Ma trận QR bên trái (120, 380) đã bị hòa trộn làm mờ hoàn toàn (không còn đen 5 hay trắng 250)
  const qrPixelIdx = (380 * W + 120) * 4;
  assert.ok(rgba[qrPixelIdx] > 60 && rgba[qrPixelIdx] < 200, `QR pixel should be blurred, got ${rgba[qrPixelIdx]}`);

  // Vùng người nhận trên Bill (300, 670) cũng đã bị hòa trộn làm mờ hoàn toàn
  const recipientIdx = (670 * W + 300) * 4;
  assert.ok(
    rgba[recipientIdx] > 60 && rgba[recipientIdx] < 200,
    `Recipient pixel should be blurred, got ${rgba[recipientIdx]}`
  );
});
