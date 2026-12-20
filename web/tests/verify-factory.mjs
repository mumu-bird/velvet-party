#!/usr/bin/env node
/**
 * End-to-End Automated Verification Suite for Velvet Party Micro-App Factory (AGENTS.md Section 6)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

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

console.log("Running Velvet Party Micro-App Factory Verification Suite...");

test("1. Core Hub, 3 flagship games, PWA manifest, sitemap & robots exist", () => {
  for (const rel of [
    "index.html",
    "truth-or-dare/index.html",
    "what-if/index.html",
    "red-flag-meter/index.html",
    "guides/best-online-truth-or-dare-games-for-couples-2026/index.html",
    "guides/best-free-party-games-no-download-2026/index.html",
    "guides/best-long-distance-couple-games-2026/index.html",
    "manifest.json",
    "sitemap.xml",
    "robots.txt"
  ]) {
    assert.ok(fs.existsSync(path.join(distDir, rel)), `Missing dist/${rel}`);
  }
});

test("2. All 60 pSEO scenario pages built with playable widget & Cross-Game Switcher", () => {
  const pseo = JSON.parse(fs.readFileSync(path.join(webRoot, "data/pseo-scenarios.json"), "utf8"));
  assert.equal(pseo.scenarios.length, 60, "Expected exactly 60 pSEO scenarios");
  for (const s of pseo.scenarios) {
    const html = fs.readFileSync(path.join(distDir, `play/${s.slug}/index.html`), "utf8");
    assert.ok(html.includes('id="vp-game-root"'), `Missing playable widget on ${s.slug}`);
    assert.ok(html.includes("data-cross-game="), `Missing cross-game switcher on ${s.slug}`);
    assert.ok(html.includes("/assets/monetization.js"), `Missing monetization.js on ${s.slug}`);
    assert.ok(html.includes("/assets/telemetry.js"), `Missing telemetry.js on ${s.slug}`);
  }
});

test("3. Paddle MoR fee-protection pricing compliance (standalone SKUs >= $2.99)", () => {
  const studio = JSON.parse(fs.readFileSync(path.join(webRoot, "data/studio.json"), "utf8"));
  assert.ok(studio.pricing.partyPass.price >= 2.99);
  assert.ok(studio.pricing.tokenPack.price >= 2.99);
  assert.ok(studio.pricing.allAccessQuarter.price >= 9.99);
  assert.ok(studio.pricing.allAccessAnnual.price >= 19.99);
  assert.equal(studio.pricing.orderBump.price, 0.99, "Order bump must be $0.99 add-on");
});

test("4. Monetization engine runtime unit test (free allowance, share-unlock, reroll)", () => {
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
  assert.equal(m.canAccessSpicy(4), false, "Should gate After Dark at round 4 before share/purchase");

  // Share to unlock grants +5 rounds & +2 reroll tokens
  m.grantShareUnlock("truth-or-dare");
  assert.equal(m.canAccessSpicy(8), true, "Should allow up to round 8 after share-to-unlock");
  assert.equal(m.loadState().rerollTokens, 4);

  // Consume reroll
  assert.equal(m.consumeReroll(), true);
  assert.equal(m.loadState().rerollTokens, 3);
});

test("5. n8n workflow JSONs are valid and contain Feishu webhook nodes", () => {
  for (const wf of ["reddit-demand-radar.json", "feishu-daily-briefing.json"]) {
    const raw = fs.readFileSync(path.join(factoryRoot, "automation/n8n-workflows", wf), "utf8");
    const parsed = JSON.parse(raw);
    assert.ok(Array.isArray(parsed.nodes) && parsed.nodes.length >= 4, `Invalid nodes in ${wf}`);
    assert.ok(raw.includes("FEISHU_WEBHOOK_URL"), `Missing Feishu webhook in ${wf}`);
  }
});

test("6. TikTok 6-slide slideshow factory outputs valid SVG packs & publish payloads", () => {
  const outRoot = path.join(factoryRoot, "automation/slideshow-factory/output");
  const hooks = JSON.parse(fs.readFileSync(path.join(factoryRoot, "automation/slideshow-factory/hooks.json"), "utf8"));
  for (const batch of hooks.batches) {
    const dir = path.join(outRoot, batch.id);
    for (let i = 1; i <= 6; i += 1) {
      const svg = fs.readFileSync(path.join(dir, `slide-${i}.svg`), "utf8");
      assert.ok(svg.includes('width="1080" height="1920"'), `Invalid dimensions in ${batch.id}/slide-${i}.svg`);
    }
    const payload = JSON.parse(fs.readFileSync(path.join(dir, "publish-payload.json"), "utf8"));
    assert.equal(payload.pg13Compliant, true);
    assert.equal(payload.slides.length, 6);
  }
});

console.log(`\nALL ${passed} VERIFICATION SUITES PASSED!`);
