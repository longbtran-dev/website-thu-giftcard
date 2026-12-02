const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const handler = require("../api/config");

const fixture = {
  shopStatus: { isBuying: true },
  cards: [{ id: "test-card", name: "Test", tiers: [{ label: "100k", buyPrice: "70.000đ" }] }],
  popupNotice: { checkboxLabel: "Đồng ý", confirmButtonText: "Xác nhận" }
};
const recordedTime = "2026-11-30T08:00:00.000Z";
const password = "test-password";

async function request(method, body) {
  const result = {};
  await handler({ method, body }, {
    setHeader() {},
    status(status) { result.status = status; return this; },
    json(payload) { result.payload = payload; }
  });
  return result;
}

function setEnvironment(t, values) {
  for (const [name, value] of Object.entries(values)) {
    const previous = process.env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
}

function mockGithub(t, data, refError) {
  setEnvironment(t, {
    ADMIN_PASSWORD: password,
    GITHUB_TOKEN: "test-token",
    GITHUB_REPO: "example/shop",
    GITHUB_BRANCH: "catalog",
    VERCEL: "1"
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    const endpoint = pathname.replace("/repos/example/shop", "");
    const method = options.method || "GET";
    calls.push({ endpoint, method, ref: searchParams.get("ref"), body: options.body && JSON.parse(options.body) });
    const responses = {
      "GET /contents/data.json": {
        sha: "data-sha",
        content: Buffer.from(JSON.stringify(data)).toString("base64")
      },
      "GET /git/ref/heads/catalog": { object: { sha: "parent-commit" } },
      "GET /git/commits/parent-commit": { tree: { sha: "base-tree" } },
      "POST /git/trees": { sha: "new-tree" },
      "POST /git/commits": { sha: "new-commit" },
      "PATCH /git/refs/heads/catalog": { object: { sha: "new-commit" } }
    };
    if (refError && method === "PATCH") return Response.json({ message: refError.message }, { status: refError.status });
    const response = responses[`${method} ${endpoint}`];
    assert.ok(response, `Unexpected GitHub request ${method} ${endpoint}`);
    return Response.json(response);
  });
  return calls;
}

function changePrice() {
  const data = structuredClone(fixture);
  data.cards[0].tiers[0].buyPrice = "75.000đ";
  return data;
}

function setupLocalConfig(t) {
  setEnvironment(t, { ADMIN_PASSWORD: password, GITHUB_TOKEN: undefined, VERCEL: undefined });
  const previousDirectory = process.cwd();
  const fixtureDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "giftcard-config-test-"));
  t.after(() => {
    process.chdir(previousDirectory);
    fs.unlinkSync(path.join(fixtureDirectory, "data.json"));
    fs.unlinkSync(path.join(fixtureDirectory, "config.js"));
    fs.rmdirSync(fixtureDirectory);
  });
  process.chdir(fixtureDirectory);
  fs.writeFileSync("data.json", JSON.stringify(fixture));
  fs.writeFileSync("config.js", "window.SITE_CONFIG = {};\n");
}

test("GitHub saves one commit with both files and the server price timestamp", async (t) => {
  const calls = mockGithub(t, fixture);
  const initial = await request("GET");
  assert.match(initial.payload.revision, /^[a-f0-9]{64}$/);
  const data = { ...changePrice(), lastUpdatedAt: recordedTime };
  const before = Date.now();
  const result = await request("POST", { action: "save", password, data, revision: initial.payload.revision });
  assert.equal(result.status, 200);
  const timestamp = Date.parse(result.payload.lastUpdatedAt);
  assert.ok(timestamp >= before && timestamp <= Date.now());
  assert.notEqual(result.payload.revision, initial.payload.revision);
  assert.equal(calls[0].ref, "catalog");
  assert.equal(calls.find((call) => call.endpoint === "/contents/data.json" && call !== calls[0]).ref, "parent-commit");
  const tree = calls.find((call) => call.endpoint === "/git/trees").body.tree;
  const published = JSON.parse(tree.find((file) => file.path === "data.json").content);
  const context = { window: {} };
  vm.runInNewContext(tree.find((file) => file.path === "config.js").content, context);
  assert.deepEqual(published, JSON.parse(JSON.stringify(context.window.SITE_CONFIG)));
  assert.equal(published.lastUpdatedAt, result.payload.lastUpdatedAt);
  assert.equal(calls.filter((call) => call.method === "PATCH").length, 1);
});

test("protected branches reject the save with a clear error and no single-file retries", async (t) => {
  const calls = mockGithub(t, fixture, {
    status: 422,
    message: "GH013: Repository rule violations found. Changes must be made through a pull request."
  });
  const initial = await request("GET");
  const result = await request("POST", { action: "save", password, data: changePrice(), revision: initial.payload.revision });
  assert.equal(result.status, 409);
  assert.equal(result.payload.code, "github_branch_protected");
  assert.match(result.payload.error, /GITHUB_TOKEN/);
  assert.match(result.payload.error, /catalog/);
  assert.equal(calls.at(-1).method, "PATCH");
});

test("GitHub identifies missing write permission without reporting success", async (t) => {
  const calls = mockGithub(t, fixture, {
    status: 403,
    message: "Resource not accessible by personal access token"
  });
  const initial = await request("GET");
  const result = await request("POST", { action: "save", password, data: changePrice(), revision: initial.payload.revision });
  assert.equal(result.status, 502);
  assert.equal(result.payload.code, "github_access");
  assert.match(result.payload.error, /Contents/);
  assert.equal(calls.at(-1).method, "PATCH");
});

test("an outdated admin page cannot save without a revision", async (t) => {
  const calls = mockGithub(t, fixture);
  const result = await request("POST", { action: "save", password, data: changePrice() });
  assert.equal(result.status, 409);
  assert.equal(result.payload.code, "config_revision_required");
  assert.deepEqual(calls, []);
});

test("a stale admin revision cannot overwrite newly published settings", async (t) => {
  const calls = mockGithub(t, fixture);
  const result = await request("POST", { action: "save", password, data: changePrice(), revision: "old-data-sha" });
  assert.equal(result.status, 409);
  assert.equal(result.payload.code, "config_conflict");
  assert.ok(calls.every((call) => call.method === "GET"));
});

test("a branch update race preserves the other writer's commit", async (t) => {
  const calls = mockGithub(t, fixture, { status: 422, message: "Update is not a fast forward" });
  const initial = await request("GET");
  const result = await request("POST", { action: "save", password, data: changePrice(), revision: initial.payload.revision });
  assert.equal(result.status, 409);
  assert.equal(result.payload.code, "config_conflict");
  assert.equal(calls.at(-1).method, "PATCH");
  assert.equal(calls.at(-1).body.force, false);
});

test("local saves preserve only a known timestamp, including when changing the paused state", async (t) => {
  setupLocalConfig(t);

  const initial = await request("GET");
  const data = { ...fixture, lastUpdatedAt: recordedTime, shopStatus: { isBuying: false } };
  const firstSave = await request("POST", { action: "save", password, data, revision: initial.payload.revision });
  assert.equal(firstSave.status, 200);
  assert.equal(firstSave.payload.lastUpdatedAt, null);

  const priceSave = await request("POST", { action: "save", password, data: changePrice(), revision: firstSave.payload.revision });
  assert.equal(priceSave.status, 200);
  assert.ok(Date.parse(priceSave.payload.lastUpdatedAt) >= Date.parse(recordedTime));

  const newData = { ...changePrice(), lastUpdatedAt: recordedTime, shopStatus: { isBuying: false } };
  const statusSave = await request("POST", { action: "save", password, data: newData, revision: priceSave.payload.revision });
  assert.equal(statusSave.status, 200);
  assert.equal(statusSave.payload.lastUpdatedAt, priceSave.payload.lastUpdatedAt);

  const final = await request("GET");
  assert.equal(final.payload.revision, statusSave.payload.revision);
  assert.equal(final.payload.data.shopStatus.isBuying, false);
  assert.equal(final.payload.data.lastUpdatedAt, priceSave.payload.lastUpdatedAt);
});

test("a failed local publish restores the fallback and removes staged files", async (t) => {
  setupLocalConfig(t);
  const rename = fs.renameSync;
  t.mock.method(fs, "renameSync", (from, to) => {
    if (path.basename(to) === "data.json") throw new Error("Cannot update data.json");
    return rename(from, to);
  });
  const initial = await request("GET");
  const result = await request("POST", { action: "save", password, data: changePrice(), revision: initial.payload.revision });
  assert.equal(result.status, 500);
  assert.equal(fs.readFileSync("data.json", "utf8"), JSON.stringify(fixture));
  assert.equal(fs.readFileSync("config.js", "utf8"), "window.SITE_CONFIG = {};\n");
  assert.deepEqual(fs.readdirSync(".").sort(), ["config.js", "data.json"]);
});
