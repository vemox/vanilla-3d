import assert from "node:assert/strict";
import test from "node:test";
import { createCheckout, loadPaddle, readConfig } from "../paddle/checkout.js";
import { describe as summary, paddleTag, resolve } from "../paddle/config.js";

const ENV = {
  PADDLE_ENABLED: "true",
  PADDLE_ENVIRONMENT: "sandbox",
  PADDLE_SANDBOX_CLIENT_TOKEN: "test_sandboxtoken",
  PADDLE_SANDBOX_PRICE_INDIVIDUAL: "pri_sandboxindividual",
  PADDLE_SANDBOX_PRICE_TEAM: "pri_sandboxteam",
  PADDLE_LIVE_CLIENT_TOKEN: "live_livetoken",
  PADDLE_LIVE_PRICE_INDIVIDUAL: "pri_liveindividual",
  PADDLE_LIVE_PRICE_TEAM: "pri_liveteam",
};

const config = (changes) => resolve({ ...ENV, ...changes }).config;

test("only the selected environment reaches the page", () => {
  assert.deepEqual(config(), { environment: "sandbox", token: "test_sandboxtoken", prices: { individual: "pri_sandboxindividual", team: "pri_sandboxteam" } });
  assert.deepEqual(config({ PADDLE_ENVIRONMENT: " Production " }), { environment: "production", token: "live_livetoken", prices: { individual: "pri_liveindividual", team: "pri_liveteam" } });
  const page = paddleTag("<head></head>", ENV);
  assert.ok(page.includes("test_sandboxtoken"));
  assert.equal(/live/.test(page), false);
});

test("checkout is off unless it is switched on with a known environment", () => {
  for (const PADDLE_ENABLED of ["false", "", "1", "yes", undefined]) assert.deepEqual(config({ PADDLE_ENABLED }), {});
  for (const PADDLE_ENVIRONMENT of ["", "live", "prod", "staging", undefined, "constructor"]) assert.deepEqual(config({ PADDLE_ENVIRONMENT }), {});
  assert.deepEqual(config({ PADDLE_ENABLED: " TRUE " }).environment, "sandbox");
  assert.equal(paddleTag("<head></head>", {}), "<head></head>");
});

test("a missing or foreign value never falls back to the other environment", () => {
  assert.deepEqual(config({ PADDLE_SANDBOX_CLIENT_TOKEN: "" }), {});
  assert.deepEqual(config({ PADDLE_SANDBOX_CLIENT_TOKEN: "live_livetoken" }), {});
  assert.deepEqual(config({ PADDLE_ENVIRONMENT: "production", PADDLE_LIVE_CLIENT_TOKEN: undefined }), {});
  assert.deepEqual(config({ PADDLE_SANDBOX_PRICE_TEAM: "" }).prices, { individual: "pri_sandboxindividual" });
  assert.deepEqual(config({ PADDLE_SANDBOX_PRICE_INDIVIDUAL: "pro_wrongkind" }).prices, { team: "pri_sandboxteam" });
});

test("a secret pasted into the wrong variable is not published or logged", () => {
  const secret = "pdl_sdbx_apikey_01abc";
  const page = paddleTag("<head></head>", { ...ENV, PADDLE_SANDBOX_CLIENT_TOKEN: secret, PADDLE_SANDBOX_PRICE_TEAM: secret, PADDLE_CUSTOMER_PORTAL_URL: secret }, (line) => assert.equal(line.includes(secret), false));
  assert.equal(page.includes(secret), false);
});

test("the build log holds no values", () => {
  const line = summary(resolve(ENV));
  for (const value of Object.values(ENV).slice(2)) assert.equal(line.includes(value), false);
});

test("the customer portal is linked only for a public Paddle address", () => {
  const portal = (url, changes) => config({ PADDLE_CUSTOMER_PORTAL_URL: url, ...changes }).portal;
  const good = "https://customer-portal.paddle.com/cpl_abc";
  assert.equal(portal(good), good);
  assert.equal(portal(good, { PADDLE_ENABLED: "false" }), good);
  for (const url of ["", "http://customer-portal.paddle.com/cpl_abc", "https://example.com/cpl_abc", `${good}?token=pga_secret`, "javascript:alert(1)"]) assert.equal(portal(url), undefined);
  assert.equal(portal("https://sandbox-customer-portal.paddle.com/cpl_abc", { PADDLE_ENVIRONMENT: "production" }), undefined);
});

test("the page settings survive a broken tag", () => {
  assert.deepEqual(readConfig({ getElementById: () => ({ textContent: "{" }) }), {});
  assert.deepEqual(readConfig({ getElementById: () => null }), {});
});

function fake({ fail = 0, auto = false } = {}) {
  const seen = { loads: 0, initialized: [], opened: [], environment: [], closed: 0 };
  let tell = () => {};
  const paddle = {
    Environment: { set: (name) => seen.environment.push(name) },
    Initialize: (options) => {
      seen.initialized.push(options);
      tell = options.eventCallback;
      if (auto) tell({ name: "checkout.loaded" });
    },
    Checkout: { open: (options) => seen.opened.push(options), close: () => { seen.closed += 1; } },
  };
  const load = async () => {
    seen.loads += 1;
    if (seen.loads <= fail) throw new Error("blocked");
    return paddle;
  };
  return { seen, load, emit: (name, data) => tell({ name, data }) };
}

const turn = () => new Promise((done) => setTimeout(done, 0));

test("mock: one click opens one checkout with quantity 1", async () => {
  const { seen, load, emit } = fake();
  const states = [];
  const checkout = createCheckout(config(), { load, scheme: () => "dark" });
  checkout.buy("team", (state) => states.push(state));
  checkout.buy("team", () => states.push("second"));
  checkout.buy("individual", () => states.push("third"));
  await turn();
  emit("checkout.loaded");
  emit("checkout.closed");
  assert.deepEqual(states, ["loading", "opened", "canceled"]);
  assert.deepEqual(seen.opened, [{ settings: { displayMode: "overlay", theme: "dark" }, items: [{ priceId: "pri_sandboxteam", quantity: 1 }] }]);
  assert.deepEqual(seen.environment, ["sandbox"]);
  assert.equal(seen.initialized.length, 1);
  checkout.buy("individual", () => {});
  await turn();
  assert.equal(seen.loads, 1);
  assert.equal(seen.initialized.length, 1);
  assert.equal(seen.opened[1].items[0].priceId, "pri_sandboxindividual");
  emit("checkout.loaded");
});

test("mock: production does not set the sandbox", async () => {
  const { seen, load, emit } = fake();
  createCheckout(config({ PADDLE_ENVIRONMENT: "production" }), { load }).buy("individual", () => {});
  await turn();
  emit("checkout.loaded");
  assert.deepEqual(seen.environment, []);
  assert.equal(seen.initialized[0].token, "live_livetoken");
});

test("mock: a completed checkout is reported once and kept in memory", async () => {
  const { load, emit } = fake();
  const states = [];
  const done = [];
  const checkout = createCheckout(config(), { load, completed: (receipt) => done.push(receipt) });
  checkout.buy("individual", (state) => states.push(state));
  await turn();
  emit("checkout.loaded");
  emit("checkout.completed", { transaction_id: "txn_1", items: [{ price_id: "pri_sandboxindividual", product: { name: "Library" } }] });
  emit("checkout.closed");
  assert.deepEqual(states, ["loading", "opened", "completed"]);
  assert.deepEqual(done, [{ transaction: "txn_1", product: "Library", tier: "individual" }]);
  assert.equal(checkout.receipt, done[0]);
});

test("mock: a declined payment, an opening error and silence can all be retried", async () => {
  const { seen, load, emit } = fake();
  const states = [];
  const on = (state) => states.push(state);
  const checkout = createCheckout(config(), { load, wait: 5 });
  checkout.buy("team", on);
  await turn();
  emit("checkout.loaded");
  emit("checkout.payment.failed");
  emit("checkout.closed");
  checkout.buy("team", on);
  await turn();
  emit("checkout.error");
  checkout.buy("team", on);
  await new Promise((done) => setTimeout(done, 30));
  checkout.buy("team", on);
  await turn();
  emit("checkout.loaded");
  assert.deepEqual(states, ["loading", "opened", "declined", "loading", "error", "loading", "error", "loading", "opened"]);
  assert.equal(seen.closed, 2);
});

test("mock: Paddle.js failing to load is reported and the next click tries again", async () => {
  const { seen, load, emit } = fake({ fail: 1 });
  const states = [];
  const checkout = createCheckout(config(), { load });
  await checkout.buy("team", (state) => states.push(state));
  assert.deepEqual(states, ["loading", "unavailable"]);
  await checkout.buy("team", (state) => states.push(state));
  assert.equal(seen.loads, 2);
  assert.equal(seen.opened.length, 1);
  emit("checkout.loaded");
});

test("mock: a payment link is left to Paddle and opens no second checkout", async () => {
  const { seen, load, emit } = fake({ auto: true });
  const states = [];
  const checkout = createCheckout(config(), { load });
  await checkout.follow((state) => states.push(state));
  assert.deepEqual(states, ["loading", "opened"]);
  assert.equal(seen.opened.length, 0);
  emit("checkout.closed");
  assert.equal(checkout.follow(() => {}), null);
  await checkout.pay("txn_2", () => {});
  assert.equal(seen.opened[0].transactionId, "txn_2");
  emit("checkout.loaded");
});

test("mock: leaving the page before Paddle.js arrived opens nothing", async () => {
  const { seen, load } = fake();
  const checkout = createCheckout(config(), { load });
  const states = [];
  checkout.buy("team", (state) => states.push(state));
  checkout.release();
  await turn();
  assert.deepEqual(states, ["loading", "idle"]);
  assert.equal(seen.opened.length, 0);
});

test("mock: without settings nothing loads", () => {
  const { seen, load } = fake();
  const checkout = createCheckout({}, { load });
  assert.equal(checkout.offers("individual"), false);
  assert.equal(checkout.buy("individual", () => {}), null);
  assert.equal(checkout.pay("txn_3", () => {}), null);
  assert.equal(checkout.follow(() => {}), null);
  assert.equal(seen.loads, 0);
});

test("mock: Paddle.js is added once, removed when it fails, and taken from the CDN", async () => {
  const added = [];
  const doc = { createElement: () => ({ remove() { this.removed = true; } }), head: { append: (script) => added.push(script) } };
  const win = {};
  const failed = loadPaddle({ doc, win });
  added[0].onerror();
  await assert.rejects(failed);
  assert.equal(added[0].removed, true);
  assert.equal(added[0].src, "https://cdn.paddle.com/paddle/v2/paddle.js");
  const loaded = loadPaddle({ doc, win });
  win.Paddle = {};
  added[1].onload();
  assert.equal(await loaded, win.Paddle);
  await loadPaddle({ doc, win });
  assert.equal(added.length, 2);
  await assert.rejects(loadPaddle({ doc, win: {}, wait: 1 }));
});
