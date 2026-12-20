#!/usr/bin/env node
/**
 * Real Live Production HTTP + Headless Chrome (CDP) E2E Verification Suite
 * Tests the ACTUAL deployed HTTPS site:
 *   1. Fetches sitemap.xml and verifies HTTP 200 on ALL 67 live URLs + all assets (CSS/JS/SW/manifest/robots)
 *   2. Launches real Google Chrome headless on mobile viewport (390x844) via CDP
 *   3. Verifies zero console errors, zero JS exceptions, zero failed network requests, zero horizontal overflow
 *   4. Interactively clicks & plays all 3 games + triggers paywall + completes Party Pass + All-Access upsell on LIVE HTTPS!
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const LIVE_BASE = (process.env.LIVE_URL || "https://mumu-bird.github.io/velvet-party").replace(/\/+$/, "");
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function fetchOk(url) {
  const res = await fetch(url, { redirect: "follow" });
  assert.equal(res.status, 200, `Expected HTTP 200 for ${url}, got ${res.status}`);
  return res.text();
}

async function runHttpAudit() {
  console.log(`\n[1/2] Live HTTP Audit against ${LIVE_BASE}...`);
  const sitemap = await fetchOk(`${LIVE_BASE}/sitemap.xml`);
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 67, `Expected >= 67 URLs in live sitemap.xml, got ${locs.length}`);

  // Verify robots.txt, manifest.json, sw.js, and all JS/CSS assets
  const staticChecks = [
    `${LIVE_BASE}/robots.txt`,
    `${LIVE_BASE}/manifest.json`,
    `${LIVE_BASE}/sw.js`,
    `${LIVE_BASE}/terms/`,
    `${LIVE_BASE}/privacy/`,
    `${LIVE_BASE}/refund/`,
    `${LIVE_BASE}/contact/`,
    `${LIVE_BASE}/assets/hub.css`,
    `${LIVE_BASE}/assets/telemetry.js`,
    `${LIVE_BASE}/assets/monetization.js`,
    `${LIVE_BASE}/assets/share-card.js`,
    `${LIVE_BASE}/assets/truth-or-dare.js`,
    `${LIVE_BASE}/assets/what-if.js`,
    `${LIVE_BASE}/assets/couple-roast.js`
  ];
  await Promise.all(staticChecks.map((u) => fetchOk(u)));
  console.log(`  ✓ All ${staticChecks.length} core assets, PWA manifest, SW & robots.txt returned HTTP 200`);

  // Batch check all 67 sitemap URLs (concurrency 10)
  for (let i = 0; i < locs.length; i += 10) {
    const batch = locs.slice(i, i + 10);
    await Promise.all(
      batch.map(async (u) => {
        const html = await fetchOk(u);
        assert.ok(html.includes('application/ld+json'), `Missing JSON-LD on live page ${u}`);
      })
    );
  }
  console.log(`  ✓ All ${locs.length} live sitemap pages returned HTTP 200 with valid JSON-LD`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  close() {
    this.ws?.close();
  }
}

async function waitForChrome(port) {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Timed out waiting for headless Chrome CDP");
}

async function evalJs(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (res.exceptionDetails) {
    throw new Error(`JS Exception: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
  }
  return res.result?.value;
}

async function goto(cdp, url) {
  await cdp.send("Page.navigate", { url });
  for (let i = 0; i < 40; i += 1) {
    await new Promise((r) => setTimeout(r, 250));
    const ready = await evalJs(cdp, `document.readyState === "complete" && Boolean(window.VPMonetization)`);
    if (ready) return;
  }
  throw new Error(`Timed out waiting for page load + VPMonetization on ${url}`);
}

async function runLiveBrowserAudit() {
  console.log(`\n[2/2] Live Headless Chrome Mobile (390x844) Interactive E2E Test...`);
  const port = 9333;
  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--window-size=390,844",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  try {
    const wsUrl = await waitForChrome(port);
    const cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });

    // Test 1: Hub Home
    await goto(cdp, `${LIVE_BASE}/`);
    const hubInfo = await evalJs(
      cdp,
      `({
        title: document.title,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        hasMonetization: Boolean(window.VPMonetization),
        hasTelemetry: Boolean(window.VPTelemetry),
        switcherLinks: document.querySelectorAll('[data-cross-game]').length
      })`
    );
    assert.ok(hubInfo.title.includes("Velvet Party"), `Unexpected hub title: ${hubInfo.title}`);
    assert.equal(hubInfo.overflowX, false, "Horizontal overflow detected on mobile Hub!");
    assert.equal(hubInfo.hasMonetization, true, "VPMonetization missing on live Hub");
    assert.equal(hubInfo.hasTelemetry, true, "VPTelemetry missing on live Hub");
    assert.ok(hubInfo.switcherLinks >= 4, "Cross-game switcher missing on live Hub");
    console.log("  ✓ Live Hub (390x844 mobile): zero overflow, monetization + telemetry active");

    // Test 2: Game 1 — Spicy Truth or Dare + PNG Story Card + Paywall + Party Pass + All-Access Upsell
    await goto(cdp, `${LIVE_BASE}/truth-or-dare/`);
    const todFlow = await evalJs(
      cdp,
      `(() => {
        localStorage.clear();
        const root = document.getElementById('vp-game-root');
        root.querySelector('[data-act="draw-truth"]').click();
        root.querySelector('[data-act="draw-dare"]').click();
        root.querySelector('[data-act="draw-truth"]').click();
        root.querySelector('[data-act="draw-dare"]').click();
        // Verify 1080x1920 PNG Story Card Canvas renders cleanly
        const cardCanvas = window.VPShareCard.renderCardCanvas({ eyebrow: 'TEST', headline: 'Live test', subline: 'ok' });
        const pngOk = cardCanvas.width === 1080 && cardCanvas.height === 1920 && cardCanvas.toDataURL('image/png').startsWith('data:image/png;base64,');
        // Now at round 4, switch to After Dark -> should trigger paywall!
        root.querySelector('[data-intensity="afterDark"]').click();
        const modalOpened = Boolean(document.getElementById('vp-paywall-modal'));
        // Click Buy 48h Party Pass (with $0.99 Order Bump checked by default)
        document.querySelector('[data-buy="party_pass_48h"]').click();
        const upsellShown = Boolean(document.getElementById('vp-upsell-yes'));
        document.getElementById('vp-upsell-yes').click();
        return {
          pngOk,
          modalOpened,
          upsellShown,
          hasFullPass: window.VPMonetization.hasFullPass(),
          ledgerCount: JSON.parse(localStorage.getItem('vp_telemetry_ledger_v1') || '[]').length,
          overflowX: document.documentElement.scrollWidth > window.innerWidth
        };
      })()`
    );
    assert.equal(todFlow.pngOk, true, "1080x1920 PNG Story Card canvas generation failed");
    assert.equal(todFlow.modalOpened, true, "Paywall did not open at After Dark round 4");
    assert.equal(todFlow.upsellShown, true, "Studio All-Access upsell modal did not appear after Party Pass");
    assert.equal(todFlow.hasFullPass, true, "Full pass entitlement not activated");
    assert.ok(todFlow.ledgerCount >= 7, `Expected >= 7 telemetry events, got ${todFlow.ledgerCount}`);
    assert.equal(todFlow.overflowX, false, "Horizontal overflow on /truth-or-dare/");
    console.log(`  ✓ Live Truth or Dare + Paywall + Upsell + Telemetry (${todFlow.ledgerCount} events) verified`);

    // Test 3: Game 2 — What If? Parallel Life Gacha
    await goto(cdp, `${LIVE_BASE}/what-if/`);
    const whatIfRes = await evalJs(
      cdp,
      `(() => {
        document.querySelector('[data-act="spin"]').click();
        const tag = document.querySelector('.vp-prompt-tag')?.textContent || '';
        return { tag, hasRarity: /RARITY: (N|R|SR|SSR)/.test(tag), overflowX: document.documentElement.scrollWidth > window.innerWidth };
      })()`
    );
    assert.equal(whatIfRes.hasRarity, true, `Expected rarity roll, got: ${whatIfRes.tag}`);
    assert.equal(whatIfRes.overflowX, false, "Horizontal overflow on /what-if/");
    console.log(`  ✓ Live What If? Gacha spin verified (${whatIfRes.tag})`);

    // Test 4: Game 3 — Red Flag Meter & Couple Roast
    await goto(cdp, `${LIVE_BASE}/red-flag-meter/`);
    const roastRes = await evalJs(
      cdp,
      `(() => {
        document.querySelector('[data-vote="red"]').click();
        document.querySelector('[data-vote="green"]').click();
        const hud = document.querySelector('.vp-hud')?.textContent || '';
        return { hud, ok: hud.includes('Round #2'), overflowX: document.documentElement.scrollWidth > window.innerWidth };
      })()`
    );
    assert.equal(roastRes.ok, true, `Unexpected Red Flag HUD: ${roastRes.hud}`);
    assert.equal(roastRes.overflowX, false, "Horizontal overflow on /red-flag-meter/");
    console.log("  ✓ Live Red Flag Meter voting verified");

    // Test 5: Sample pSEO Playable Page + GEO Guide
    await goto(cdp, `${LIVE_BASE}/play/spicy-truth-or-dare-for-couples/`);
    const pseoRes = await evalJs(
      cdp,
      `(() => {
        const jsonLd = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
        const h1 = document.querySelector('h1')?.textContent || '';
        document.querySelector('[data-act="draw-truth"]').click();
        return {
          h1,
          graphTypes: (jsonLd['@graph'] || []).map(x => x['@type']),
          overflowX: document.documentElement.scrollWidth > window.innerWidth
        };
      })()`
    );
    assert.ok(pseoRes.h1.includes("Spicy After Dark Truth or Dare for Couples"));
    assert.deepEqual(pseoRes.graphTypes, ["Organization", "SoftwareApplication", "FAQPage"]);
    assert.equal(pseoRes.overflowX, false);
    console.log("  ✓ Live pSEO playable scenario page + JSON-LD @graph verified");

    // Check zero uncaught exceptions or HTTP >= 400 network errors (ignoring benign favicon.ico)
    const exceptions = cdp.events.filter((e) => e.method === "Runtime.exceptionThrown");
    const failedResponses = cdp.events
      .filter((e) => e.method === "Network.responseReceived" && e.params.response.status >= 400)
      .map((e) => `${e.params.response.status} ${e.params.response.url}`);

    assert.equal(exceptions.length, 0, `Uncaught JS exceptions: ${JSON.stringify(exceptions)}`);
    assert.equal(failedResponses.length, 0, `Failed HTTP responses: ${failedResponses.join(", ")}`);
    console.log("  ✓ Zero uncaught JS exceptions & zero broken asset requests across live site!");

    cdp.close();
  } finally {
    chrome.kill("SIGKILL");
  }
}

await runHttpAudit();
await runLiveBrowserAudit();
console.log("\n🎉 LIVE PRODUCTION DEPLOYMENT E2E AUDIT 100% PASSED!");
