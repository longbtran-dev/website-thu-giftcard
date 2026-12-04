const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const rootDir = path.resolve(__dirname, "..");

test("data.json and config.js stay synchronized and use dedicated brand logos without removing guide assets", () => {
  const dataJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data.json"), "utf8"));
  const configJsRaw = fs.readFileSync(path.join(rootDir, "config.js"), "utf8");
  const ctx = { window: {} };
  vm.runInNewContext(configJsRaw, ctx);

  assert.deepEqual(dataJson, JSON.parse(JSON.stringify(ctx.window.SITE_CONFIG)));

  const expectedLogos = {
    jollibee: "assets/logo-jollibee.png",
    grabmart: "assets/logo-grabmart.png",
    overwatch: "assets/logo-overwatch.png",
    roblox: "assets/logo-roblox.png"
  };

  for (const card of dataJson.cards) {
    assert.equal(card.image, expectedLogos[card.id]);
    assert.equal(card.badgeText, "");
    assert.ok(fs.existsSync(path.join(rootDir, card.image)), `Missing brand logo ${card.image}`);
  }

  for (const contactLogo of [
    "assets/logo-zalo.png",
    "assets/logo-facebook.png",
    "assets/favicon.svg",
    "assets/favicon.png",
    "assets/og-banner.png"
  ]) {
    assert.ok(fs.existsSync(path.join(rootDir, contactLogo)), `Missing asset ${contactLogo}`);
  }

  // Đảm bảo bộ ảnh gốc trong các bước mô phỏng thao tác vẫn còn nguyên vẹn
  for (const simAsset of [
    "assets/jollibee.png",
    "assets/grabmart.jpg",
    "assets/grabmart-logo.png",
    "assets/overwatch.png",
    "assets/roblox.png"
  ]) {
    assert.ok(fs.existsSync(path.join(rootDir, simAsset)), `Missing simulation asset ${simAsset}`);
  }
});

test("vercel.json configures favicon, clean guide rewrites, and trailing-slash redirects alongside /admin", () => {
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, "vercel.json"), "utf8"));
  assert.ok(Array.isArray(vercelConfig.rewrites));
  assert.equal(vercelConfig.rewrites[0].source, "/favicon.ico");
  assert.equal(vercelConfig.rewrites[0].destination, "/assets/favicon.png");
  assert.equal(vercelConfig.rewrites[1].source, "/admin");
  assert.equal(vercelConfig.rewrites[1].destination, "/admin.html");
  assert.equal(vercelConfig.rewrites[2].source, "/:slug([^/.]+)");
  assert.equal(vercelConfig.rewrites[2].destination, "/index.html");
});
