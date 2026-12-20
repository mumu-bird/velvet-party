#!/usr/bin/env node
/**
 * Local Zero-Cost TikTok / IG 6-Slide Photo Slideshow Factory (Spec 04)
 * Generates 1080x1920 vertical SVG slides + preview.html + ReelFarm/Genviral/Postiz publish-payload.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hooksData = JSON.parse(fs.readFileSync(path.join(__dirname, "hooks.json"), "utf8"));
const outRoot = path.join(__dirname, "output");
const liveSiteUrl = (process.env.SITE_URL || "https://mumu-bird.github.io/velvet-party").replace(/\/+$/, "");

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

function makeSlideSvg({ badge, headline, sub, index, total = 6, isCta = false }) {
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
  <defs>
    <radialGradient id="bg" cx="50%" cy="25%" r="80%">
      <stop offset="0%" stop-color="${isCta ? "#3d1226" : "#2b101d"}"/>
      <stop offset="100%" stop-color="#0d060a"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#bg)"/>
  <rect x="70" y="210" width="940" height="1480" rx="44" fill="#180c12" stroke="#e5c17b" stroke-opacity="0.32" stroke-width="3"/>
  <rect x="330" y="280" width="420" height="66" rx="33" fill="#e0537a" fill-opacity="0.22" stroke="#e0537a" stroke-width="2"/>
  <text x="540" y="325" text-anchor="middle" fill="#ff7ca0" font-family="Inter, -apple-system, sans-serif" font-size="30" font-weight="800" letter-spacing="4">${esc(badge)}</text>
  ${textEls}
  ${subEls}
  <text x="540" y="1610" text-anchor="middle" fill="#9c8691" font-family="Inter, -apple-system, sans-serif" font-size="32" font-weight="600">SWIPE · ${index} / ${total}</text>
</svg>`;
}

fs.mkdirSync(outRoot, { recursive: true });

let totalSlides = 0;
for (const batch of hooksData.batches) {
  const dir = path.join(outRoot, batch.id);
  fs.mkdirSync(dir, { recursive: true });

  const slides = [
    { badge: "NO DOWNLOAD · 1 PHONE", headline: batch.slide1Hook, sub: batch.slide1Sub, isCta: false },
    ...batch.slides2to5.map((q, idx) => ({
      badge: `PROMPT #${idx + 1}`,
      headline: q,
      sub: "Would you answer or spend a Reroll chip?",
      isCta: false
    })),
    { badge: "UNLOCK THE REST FREE", headline: batch.slide6BlurredHook, sub: "velvetparty.app · Link in Bio", isCta: true }
  ];

  const fileNames = [];
  slides.forEach((s, idx) => {
    const fname = `slide-${idx + 1}.svg`;
    fs.writeFileSync(path.join(dir, fname), makeSlideSvg({ ...s, index: idx + 1, total: slides.length }), "utf8");
    fileNames.push(fname);
    totalSlides += 1;
  });

  const resolvedTargetUrl = batch.targetUrl.replace("https://velvetparty.app", liveSiteUrl);

  // Preview HTML
  const previewHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Slideshow Preview: ${esc(batch.id)}</title>
<style>body{background:#0d060a;color:#f8f0e8;font-family:sans-serif;padding:24px;}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;}
img{width:100%;border-radius:12px;border:1px solid rgba(229,193,123,0.3);}</style></head>
<body><h1>${esc(batch.id)} (${esc(batch.persona)})</h1>
<p><strong>Caption:</strong> ${esc(batch.caption)}</p>
<p><strong>Target URL:</strong> <a href="${esc(resolvedTargetUrl)}" style="color:#e5c17b">${esc(resolvedTargetUrl)}</a></p>
<div class="grid">${fileNames.map((f) => `<img src="${f}" alt="${f}">`).join("")}</div></body></html>`;
  fs.writeFileSync(path.join(dir, "preview.html"), previewHtml, "utf8");

  // Publish payload compatible with ReelFarm API / Genviral CLI / Postiz MCP
  const payload = {
    batchId: batch.id,
    gameId: batch.gameId,
    persona: batch.persona,
    platforms: ["tiktok", "instagram_reels", "youtube_shorts"],
    format: "photo_slideshow",
    pg13Compliant: true,
    targetUrl: resolvedTargetUrl,
    caption: batch.caption,
    slides: fileNames
  };
  fs.writeFileSync(path.join(dir, "publish-payload.json"), JSON.stringify(payload, null, 2));
}

console.log(`Generated ${hooksData.batches.length} slideshow packs (${totalSlides} SVG slides) -> ${outRoot}`);
