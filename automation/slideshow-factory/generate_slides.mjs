#!/usr/bin/env node
/**
 * End-to-End TikTok / IG Reels / YouTube Shorts Content Factory (Spec 04)
 * 1. Captures REAL mobile UI screenshots of the built Velvet Party games via Headless Chrome CDP
 * 2. Renders 6 high-contrast editorial 1080x1920 PNG slides per batch (ready for TikTok/IG Carousels)
 * 3. Encodes a real 9:16 1080x1920 H.264 MP4 video (with royalty-free ambient beat audio) via ffmpeg-static
 * 4. Emits preview.html (images + video player) and ReelFarm / Genviral / Postiz publish-payload.json
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const automationDir = path.resolve(__dirname, "..");
const distDir = path.resolve(automationDir, "../web/dist");
const hooksData = JSON.parse(fs.readFileSync(path.join(__dirname, "hooks.json"), "utf8"));
const outRoot = path.join(__dirname, "output");
const liveSiteUrl = (process.env.SITE_URL || "https://mumu-bird.github.io/velvet-party").replace(/\/+$/, "");

// Locate Chrome/Chromium
function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

// Locate ffmpeg (prefer bundled ffmpeg-static, fallback to system ffmpeg)
async function findFfmpeg() {
  try {
    const mod = await import("ffmpeg-static");
    if (mod.default && fs.existsSync(mod.default)) return mod.default;
  } catch (_) {}
  const sys = spawnSync("which", ["ffmpeg"], { encoding: "utf8" });
  if (sys.status === 0 && sys.stdout.trim()) return sys.stdout.trim();
  return null;
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text, maxChars = 22) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = (line + " " + w).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

function makeFallbackSvg({ badge, headline, sub, index, total = 6, isCta = false }) {
  const lines = wrapLines(headline, isCta ? 24 : 20);
  const startY = 820 - lines.length * 46;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="540" y="${startY + i * 96}" text-anchor="middle" fill="#f8f0e8" font-family="Inter, -apple-system, sans-serif" font-size="74" font-weight="800">${esc(l)}</text>`
    )
    .join("\n  ");
  const subLines = wrapLines(sub || "", 34);
  const subY = startY + lines.length * 96 + 70;
  const subEls = subLines
    .map(
      (l, i) =>
        `<text x="540" y="${subY + i * 52}" text-anchor="middle" fill="#e5c17b" font-family="Inter, -apple-system, sans-serif" font-size="38" font-weight="600">${esc(l)}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs><radialGradient id="bg" cx="50%" cy="25%" r="80%">
    <stop offset="0%" stop-color="${isCta ? "#3d1226" : "#2b101d"}"/>
    <stop offset="100%" stop-color="#0d060a"/>
  </radialGradient></defs>
  <rect width="1080" height="1920" fill="url(#bg)"/>
  <rect x="70" y="210" width="940" height="1480" rx="44" fill="#180c12" stroke="#e5c17b" stroke-opacity="0.32" stroke-width="3"/>
  <rect x="310" y="280" width="460" height="66" rx="33" fill="#e0537a" fill-opacity="0.22" stroke="#e0537a" stroke-width="2"/>
  <text x="540" y="325" text-anchor="middle" fill="#ff7ca0" font-family="Inter, -apple-system, sans-serif" font-size="30" font-weight="800" letter-spacing="4">${esc(badge)}</text>
  ${textEls}
  ${subEls}
  <text x="540" y="1610" text-anchor="middle" fill="#9c8691" font-family="Inter, -apple-system, sans-serif" font-size="32" font-weight="600">SWIPE · ${index} / ${total}</text>
</svg>`;
}

function makeSlideHtml({ badge, headline, sub, index, total = 6, isCta = false, phoneScreenshotBase64 = "" }) {
  const phoneBlock =
    isCta && phoneScreenshotBase64
      ? `<div class="phone-frame">
          <img src="data:image/png;base64,${phoneScreenshotBase64}" alt="Live App UI" />
          <div class="blur-overlay">🔒 Tap Link in Bio to Unlock Full Deck</div>
        </div>`
      : "";

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px; height: 1920px; overflow: hidden;
    background: radial-gradient(circle at 50% 20%, ${isCta ? "#4a132c" : "#341022"} 0%, #16090f 55%, #090407 100%);
    color: #f8f0e8;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    display: flex; align-items: center; justify-content: center;
    position: relative;
  }
  .glow {
    position: absolute; width: 780px; height: 780px; border-radius: 50%;
    background: radial-gradient(circle, rgba(224,83,122,0.22), transparent 68%);
    top: -120px; left: 150px; filter: blur(40px);
  }
  .card {
    position: relative; z-index: 2;
    width: 936px; height: 1540px; border-radius: 48px;
    background: linear-gradient(160deg, rgba(31,14,22,0.95), rgba(16,7,11,0.96));
    border: 3px solid rgba(229,193,123,0.36);
    box-shadow: 0 36px 90px rgba(0,0,0,0.65);
    padding: 86px 72px;
    display: flex; flex-direction: column; justify-content: space-between; align-items: center; text-align: center;
  }
  .pill {
    padding: 18px 42px; border-radius: 999px;
    background: rgba(224,83,122,0.22); border: 2px solid #e0537a;
    color: #ff8aad; font-size: 30px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase;
  }
  .content { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 38px; width: 100%; }
  h1 { font-size: ${isCta ? "56px" : "74px"}; line-height: 1.22; font-weight: 800; letter-spacing: -0.02em; }
  .sub { color: #e5c17b; font-size: 38px; font-weight: 600; line-height: 1.38; max-width: 780px; }
  .phone-frame {
    width: 470px; height: 670px; border-radius: 40px; overflow: hidden;
    border: 6px solid rgba(229,193,123,0.55); box-shadow: 0 24px 60px rgba(0,0,0,0.75);
    position: relative; background: #11080c;
  }
  .phone-frame img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .blur-overlay {
    position: absolute; bottom: 0; left: 0; right: 0; padding: 34px 18px 18px;
    background: linear-gradient(transparent 0%, rgba(17,8,12,0.94) 48%, rgba(17,8,12,0.99) 100%);
    color: #e5c17b; font-size: 22px; font-weight: 800; letter-spacing: 0.02em;
  }
  .footer {
    width: 100%; display: flex; justify-content: space-between; align-items: center;
    padding-top: 28px; border-top: 2px solid rgba(229,193,123,0.18);
    color: #b9a4ae; font-size: 30px; font-weight: 600;
  }
  .dots { display: flex; gap: 12px; }
  .dot { width: 14px; height: 14px; border-radius: 50%; background: rgba(255,255,255,0.22); }
  .dot.on { width: 42px; border-radius: 999px; background: #e0537a; }
</style></head><body>
  <div class="glow"></div>
  <div class="card">
    <div class="pill">${esc(badge)}</div>
    <div class="content">
      <h1>${esc(headline)}</h1>
      ${sub ? `<p class="sub">${esc(sub)}</p>` : ""}
      ${phoneBlock}
    </div>
    <div class="footer">
      <span>${index === 1 ? "NO DOWNLOAD · 1 PHONE" : "VELVET PARTY"}</span>
      <div class="dots">${Array.from({ length: total }, (_, i) => `<div class="dot ${i + 1 === index ? "on" : ""}"></div>`).join("")}</div>
      <span>${index} / ${total}</span>
    </div>
  </div>
</body></html>`;
}

// Lightweight CDP client
class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", rej, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) rej(new Error(m.error.message));
        else res(m.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  close() {
    this.ws?.close();
  }
}

async function startDistServer() {
  if (!fs.existsSync(distDir)) return null;
  const mime = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".json": "application/json" };
  const server = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0].replace(/^\/velvet-party/, "") || "/";
    let fp = path.join(distDir, clean === "/" ? "index.html" : clean);
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, "index.html");
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(fp)] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, port: server.address().port };
}

async function launchChrome(chromeBin, port) {
  const proc = spawn(
    chromeBin,
    ["--headless=new", `--remote-debugging-port=${port}`, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "about:blank"],
    { stdio: "ignore" }
  );
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return { proc, wsUrl: page.webSocketDebuggerUrl };
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill("SIGKILL");
  throw new Error("Chrome CDP timeout");
}

function encodeMp4(ffmpegBin, batchDir, slideCount = 6) {
  const listFile = path.join(batchDir, "frames.txt");
  const lines = [];
  for (let i = 1; i <= slideCount; i += 1) {
    lines.push(`file 'slide-${i}.png'`);
    lines.push(`duration 2.2`);
  }
  // Repeat last frame per ffmpeg concat demuxer spec
  lines.push(`file 'slide-${slideCount}.png'`);
  fs.writeFileSync(listFile, lines.join("\n") + "\n", "utf8");

  const outMp4 = path.join(batchDir, "video-9x16.mp4");
  const durationSec = (slideCount * 2.2).toFixed(1);

  // Synthesize royalty-free midnight lo-fi pulse chord + beat track via aevalsrc
  const audioExpr =
    "0.14*sin(2*PI*220*t)*exp(-2*mod(t,1.1)) + 0.10*sin(2*PI*261.63*t)*exp(-2*mod(t,1.1)) + 0.08*sin(2*PI*329.63*t)*exp(-1.5*mod(t,2.2)) + 0.18*sin(2*PI*65*t)*exp(-10*mod(t,0.55))";

  const args = [
    "-y",
    "-f", "concat", "-safe", "0", "-i", listFile,
    "-f", "lavfi", "-i", `aevalsrc='${audioExpr}':s=44100:d=${durationSec}`,
    "-vf", "scale=1080:1920,format=yuv420p,fps=30",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    "-shortest",
    outMp4
  ];

  const run = spawnSync(ffmpegBin, args, { encoding: "utf8" });
  fs.rmSync(listFile, { force: true });
  if (run.status !== 0) {
    throw new Error(`ffmpeg failed: ${run.stderr}`);
  }
  return outMp4;
}

fs.mkdirSync(outRoot, { recursive: true });
const chromeBin = findChrome();
const ffmpegBin = await findFfmpeg();
let chromeCtx = null;
let cdp = null;
let distSrv = null;

if (chromeBin) {
  distSrv = await startDistServer();
  chromeCtx = await launchChrome(chromeBin, 9344);
  cdp = new CDP(chromeCtx.wsUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
}

const uiShotCache = new Map();
async function captureLiveGameUi(gameId) {
  if (!cdp || !distSrv) return "";
  if (uiShotCache.has(gameId)) return uiShotCache.get(gameId);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 680, deviceScaleFactor: 2, mobile: true });
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${distSrv.port}/${gameId}/` });
  await new Promise((r) => setTimeout(r, 700));
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  uiShotCache.set(gameId, data);
  return data;
}

let totalPng = 0;
let totalMp4 = 0;

try {
  for (const batch of hooksData.batches) {
    const dir = path.join(outRoot, batch.id);
    fs.mkdirSync(dir, { recursive: true });

    const phoneBase64 = await captureLiveGameUi(batch.gameId);

    const slides = [
      { badge: "NO DOWNLOAD · 1 PHONE", headline: batch.slide1Hook, sub: batch.slide1Sub, isCta: false },
      ...batch.slides2to5.map((q, idx) => ({
        badge: `PROMPT #${idx + 1}`,
        headline: q,
        sub: "Would you answer or spend a Reroll chip?",
        isCta: false
      })),
      { badge: "UNLOCK THE REST FREE", headline: batch.slide6BlurredHook, sub: "Link in Bio · Zero App Download", isCta: true }
    ];

    const svgFiles = [];
    const pngFiles = [];

    for (let idx = 0; idx < slides.length; idx += 1) {
      const s = slides[idx];
      const svgName = `slide-${idx + 1}.svg`;
      fs.writeFileSync(path.join(dir, svgName), makeFallbackSvg({ ...s, index: idx + 1, total: slides.length }), "utf8");
      svgFiles.push(svgName);

      if (cdp) {
        const html = makeSlideHtml({
          ...s,
          index: idx + 1,
          total: slides.length,
          phoneScreenshotBase64: s.isCta ? phoneBase64 : ""
        });
        await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
        const { frameTree } = await cdp.send("Page.getFrameTree");
        await cdp.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
        await new Promise((r) => setTimeout(r, 150));
        const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
        const pngName = `slide-${idx + 1}.png`;
        fs.writeFileSync(path.join(dir, pngName), Buffer.from(data, "base64"));
        pngFiles.push(pngName);
        totalPng += 1;
      }
    }

    let videoFile = null;
    if (ffmpegBin && pngFiles.length === slides.length) {
      encodeMp4(ffmpegBin, dir, slides.length);
      videoFile = "video-9x16.mp4";
      totalMp4 += 1;
    }

    const resolvedTargetUrl = batch.targetUrl.replace("https://velvetparty.app", liveSiteUrl);
    const displayFiles = pngFiles.length === slides.length ? pngFiles : svgFiles;

    const previewHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Content Pack: ${esc(batch.id)}</title>
<style>body{background:#0d060a;color:#f8f0e8;font-family:sans-serif;padding:24px;max-width:1280px;margin:0 auto;}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-top:16px;}
img{width:100%;border-radius:12px;border:1px solid rgba(229,193,123,0.3);}
video{max-height:540px;border-radius:16px;border:2px solid #e0537a;margin:16px 0;}</style></head>
<body>
  <h1>${esc(batch.id)} (${esc(batch.persona)})</h1>
  <p><strong>Caption:</strong> ${esc(batch.caption)}</p>
  <p><strong>Target URL:</strong> <a href="${esc(resolvedTargetUrl)}" style="color:#e5c17b">${esc(resolvedTargetUrl)}</a></p>
  ${videoFile ? `<h2>9:16 Short Video (TikTok / Reels / Shorts Ready)</h2><video controls playsinline src="${videoFile}"></video>` : ""}
  <h2>6-Slide Carousel Pack (${pngFiles.length ? "1080×1920 PNG" : "SVG"})</h2>
  <div class="grid">${displayFiles.map((f) => `<img src="${f}" alt="${f}">`).join("")}</div>
</body></html>`;
    fs.writeFileSync(path.join(dir, "preview.html"), previewHtml, "utf8");

    const payload = {
      batchId: batch.id,
      gameId: batch.gameId,
      persona: batch.persona,
      platforms: ["tiktok", "instagram_reels", "youtube_shorts"],
      format: videoFile ? "video_and_slideshow" : "photo_slideshow",
      pg13Compliant: true,
      targetUrl: resolvedTargetUrl,
      caption: batch.caption,
      slides: svgFiles,
      pngSlides: pngFiles,
      videoMp4: videoFile
    };
    fs.writeFileSync(path.join(dir, "publish-payload.json"), JSON.stringify(payload, null, 2));
  }
} finally {
  cdp?.close();
  chromeCtx?.proc?.kill("SIGKILL");
  distSrv?.server?.close();
}

console.log(
  `Generated ${hooksData.batches.length} content packs: ${totalPng} PNG slides (1080x1920) + ${totalMp4} MP4 videos (9:16 H.264+AAC) -> ${outRoot}`
);
