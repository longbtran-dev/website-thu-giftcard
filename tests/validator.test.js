const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadValidator() {
  const rootDir = path.resolve(__dirname, "..");
  const configSrc = fs.readFileSync(path.join(rootDir, "config.js"), "utf8");
  const appSrc = fs.readFileSync(path.join(rootDir, "app.js"), "utf8");

  const noop = () => {};
  const dummyElement = () => ({
    hidden: false,
    disabled: false,
    checked: false,
    value: "",
    textContent: "",
    innerHTML: "",
    style: { setProperty: noop },
    dataset: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    addEventListener: noop,
    setAttribute: noop,
    removeAttribute: noop,
    appendChild: noop,
    querySelector: () => dummyElement(),
    querySelectorAll: () => [dummyElement(), dummyElement()],
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 100, bottom: 40, width: 100, height: 40 }),
    focus: noop,
    scrollIntoView: noop
  });

  const sandbox = {
    window: {
      location: { protocol: "http:", origin: "http://localhost:3000", pathname: "/", search: "", hash: "", href: "http://localhost:3000/" },
      history: { replaceState: noop },
      localStorage: { getItem: () => "1", setItem: noop },
      matchMedia: () => ({ matches: false }),
      addEventListener: noop,
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: noop,
      innerWidth: 1280,
      innerHeight: 900
    },
    document: {
      title: "Test",
      hidden: false,
      body: dummyElement(),
      documentElement: dummyElement(),
      getElementById: () => dummyElement(),
      querySelector: () => dummyElement(),
      querySelectorAll: () => [],
      createElement: () => dummyElement(),
      addEventListener: noop
    },
    Intl,
    URLSearchParams,
    Map,
    WeakMap,
    setTimeout: () => 1,
    clearTimeout: noop,
    setInterval: () => 1,
    clearInterval: noop,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: noop,
    fetch: async () => ({ ok: false })
  };
  sandbox.window.window = sandbox.window;
  sandbox.window.document = sandbox.document;

  vm.runInNewContext(configSrc, sandbox);
  vm.runInNewContext(appSrc, sandbox);
  return sandbox.window.__evaluateVoucherFormat;
}

const evaluate = loadValidator();

test("validates exact Jollibee UrBox 32-hex .html URLs and rejects truncated/malformed URLs", () => {
  const validUrl = "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html";
  assert.equal(evaluate(validUrl, "jollibee").type, "ok");

  // Thiếu 2 ký tự hex (chỉ 30 ký tự) -> warn
  assert.equal(evaluate("https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408f.html", "jollibee").type, "warn");
  // Thiếu đuôi .html -> warn
  assert.equal(evaluate("https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4", "jollibee").type, "warn");
});

test("validates exact Jollibee UB100K / UB200K + 7-hex-char codes and catches malformed UB strings", () => {
  assert.equal(evaluate("UB100K6B213CE", "jollibee").type, "ok");
  assert.equal(evaluate("UB200KA90F12B", "jollibee").type, "ok");
  assert.match(evaluate("UB100K6B213CE", "jollibee").text, /100K/);

  // Placeholder hoặc cắt thiếu ký tự -> warn
  assert.equal(evaluate("UB100xxxxx", "jollibee").type, "warn");
  assert.equal(evaluate("UB100K6B213", "jollibee").type, "warn");
  assert.equal(evaluate("UB100K6B213CE99", "jollibee").type, "warn");
  // Ký tự ngoài hệ hex [0-9A-F] -> warn
  assert.equal(evaluate("UB100KZZZZZZZ", "jollibee").type, "warn");
});

test("validates tab-separated <UrBox URL + UB code> pairs and multi-row Excel pastes", () => {
  const singlePair = "https://urbox.vn/nhan-qua/284521d00350c1f1ebae95b123408fa4.html\tUB100K6B213CE";
  const pairRes = evaluate(singlePair, "jollibee");
  assert.equal(pairRes.type, "ok");
  assert.match(pairRes.text, /cả cặp/i);

  const multiBatch = [
    "https://urbox.vn/nhan-qua/11111111222222223333333344444444.html\tUB100KA1B2C3D",
    "https://urbox.vn/nhan-qua/aaaaaaaabbbbbbbbccccccccdddddddd.html\tUB100K098765F",
    "https://urbox.vn/nhan-qua/0123456789abcdef0123456789abcdef.html\tUB200KFEDCBA9"
  ].join("\n");
  const batchRes = evaluate(multiBatch, "jollibee");
  assert.equal(batchRes.type, "ok");
  assert.match(batchRes.text, /6 mã \/ đường dẫn/);

  // Nếu 1 mã trong lô nhiều dòng bị thiếu ký tự -> chỉ đúng vị trí mục lỗi
  const brokenBatch = [
    "https://urbox.vn/nhan-qua/11111111222222223333333344444444.html\tUB100KA1B2C3D",
    "https://urbox.vn/nhan-qua/aaaaaaaabbbbbbbbccccccccdddddddd.html\tUB100K99"
  ].join("\n");
  const brokenRes = evaluate(brokenBatch, "jollibee");
  assert.equal(brokenRes.type, "warn");
  assert.match(brokenRes.text, /Mục thứ 4/);
});

test("catches MS Rewards history, MERIT intermediate links, and validates GrabMart / Overwatch / Roblox", () => {
  assert.equal(evaluate("https://rewards.bing.com/redeem/orderhistory", "jollibee").type, "error");
  assert.equal(evaluate("https://gift.shopmygiftcards.com/giftcards/preview/v3/key_abc", "jollibee").type, "warn");
  assert.equal(evaluate("https://wogi.gifts/redeem/abc123xyz/activate", "grabmart").type, "ok");
  assert.equal(evaluate("https://wogi.gifts/redeem/abc123xyz", "grabmart").type, "warn");
  assert.equal(evaluate("NDWW-8LLF-P8P9G-L8QW-85XR", "overwatch").type, "ok");
  assert.equal(evaluate("NKLH2-BPRER-88W8N", "roblox").type, "ok");
});
