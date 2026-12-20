#!/usr/bin/env node
/**
 * End-to-End Automated Verification Suite for Velvet Party Micro-App Factory (v2)
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { verifyPaddleSignature } from "../api/paddle-webhook.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const factoryRoot = path.resolve(webRoot, "..");
const distDir = path.join(webRoot, "dist");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log("Running Velvet Party Micro-App Factory Verification Suite (v2)...");

test("1. Core Hub, 3 games, 4 Paddle compliance pages, PWA manifest, SW, sitemap & robots exist", () => {
  for (const rel of [
    "index.html",
    "truth-or-dare/index.html",
    "what-if/index.html",
    "red-flag-meter/index.html",
    "terms/index.html",
    "privacy/index.html",
    "refund/index.html",
    "contact/index.html",
    "guides/best-online-truth-or-dare-games-for-couples-2026/index.html",
    "guides/best-free-party-games-no-download-2026/index.html",
    "guides/best-long-distance-couple-games-2026/index.html",
    "assets/share-card.js",
    "manifest.json",
    "sw.js",
    "sitemap.xml",
    "robots.txt"
  ]) {
    assert.ok(fs.existsSync(path.join(distDir, rel)), `Missing dist/${rel}`);
  }
});

test("2. Expanded high-value decks (Truth or Dare >= 120 incl. Vault, Red Flag >= 60)", () => {
  const tod = JSON.parse(fs.readFileSync(path.join(webRoot, "data/truth-or-dare.json"), "utf8"));
  const todCount = tod.decks.safe.length + tod.decks.flirty.length + tod.decks.afterDark.length + tod.decks.secretVault.length;
  assert.ok(todCount >= 120, `Expected >= 120 Truth or Dare prompts, got ${todCount}`);

  const roast = JSON.parse(fs.readFileSync(path.join(webRoot, "data/couple-roast.json"), "utf8"));
  const roastCount = roast.prompts.situationship.length + roast.prompts.coupleRoast.length + roast.prompts.friendGroup.length;
  assert.ok(roastCount >= 60, `Expected >= 60 Red Flag prompts, got ${roastCount}`);
});

test("3. All 60 pSEO scenario pages built with playable widget, Story Card & Cross-Game Switcher", () => {
  const pseo = JSON.parse(fs.readFileSync(path.join(webRoot, "data/pseo-scenarios.json"), "utf8"));
  assert.equal(pseo.scenarios.length, 60);
  for (const s of pseo.scenarios) {
    const html = fs.readFileSync(path.join(distDir, `play/${s.slug}/index.html`), "utf8");
    assert.ok(html.includes('id="vp-game-root"'), `Missing playable widget on ${s.slug}`);
    assert.ok(html.includes("data-cross-game="), `Missing cross-game switcher on ${s.slug}`);
    assert.ok(html.includes("/assets/monetization.js"), `Missing monetization.js on ${s.slug}`);
    assert.ok(html.includes("/assets/share-card.js"), `Missing share-card.js on ${s.slug}`);
  }
});

test("4. Paddle MoR fee-protection & HMAC-SHA256 webhook signature verification", () => {
  const studio = JSON.parse(fs.readFileSync(path.join(webRoot, "data/studio.json"), "utf8"));
  assert.ok(studio.pricing.partyPass.price >= 2.99);
  assert.ok(studio.pricing.tokenPack.price >= 2.99);
  assert.equal(studio.pricing.orderBump.price, 0.99);

  const secret = "pdl_test_secret";
  const body = JSON.stringify({ event_type: "transaction.completed" });
  const ts = Math.floor(Date.now() / 1000);
  const h1 = crypto.createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  assert.equal(verifyPaddleSignature(body, `ts=${ts};h1=${h1}`, secret), true);
  assert.equal(verifyPaddleSignature(body, `ts=${ts};h1=${"0".repeat(64)}`, secret), false);
});

test("5. Monetization engine runtime unit test (free allowance, share-unlock, reroll)", () => {
  const store = new Map();
  const sandbox = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    window: {
      dispatchEvent: () => {},
      VPTelemetry: { track: () => {}, getAnonId: () => "test_anon" }
    },
    CustomEvent: class CustomEvent {
      constructor(type, init) { this.type = type; this.detail = init?.detail; }
    },
    document: { getElementById: () => null }
  };
  const code = fs.readFileSync(path.join(webRoot, "src/lib/monetization.js"), "utf8");
  vm.runInNewContext(code, sandbox);

  const m = sandbox.window.VPMonetization;
  assert.equal(m.hasFullPass(), false);
  assert.equal(m.canAccessSpicy(3), true);
  assert.equal(m.canAccessSpicy(4), false);

  m.grantShareUnlock("truth-or-dare");
  assert.equal(m.canAccessSpicy(8), true);
  assert.equal(m.loadState().rerollTokens, 4);
  assert.equal(m.consumeReroll(), true);
  assert.equal(m.loadState().rerollTokens, 3);
});

test("6. n8n workflows & TikTok 6-slide factory outputs valid packs", () => {
  for (const wf of ["reddit-demand-radar.json", "feishu-daily-briefing.json"]) {
    const raw = fs.readFileSync(path.join(factoryRoot, "automation/n8n-workflows", wf), "utf8");
    const parsed = JSON.parse(raw);
    assert.ok(Array.isArray(parsed.nodes) && parsed.nodes.length >= 4);
    assert.ok(raw.includes("FEISHU_WEBHOOK_URL"));
  }
  const outRoot = path.join(factoryRoot, "automation/slideshow-factory/output");
  const hooks = JSON.parse(fs.readFileSync(path.join(factoryRoot, "automation/slideshow-factory/hooks.json"), "utf8"));
  for (const batch of hooks.batches) {
    const dir = path.join(outRoot, batch.id);
    const payload = JSON.parse(fs.readFileSync(path.join(dir, "publish-payload.json"), "utf8"));
    assert.equal(payload.pg13Compliant, true);
    assert.equal(payload.slides.length, 6);
  }
});

console.log(`\nALL ${passed} VERIFICATION SUITES PASSED!`);
