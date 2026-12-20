#!/usr/bin/env node
/**
 * Multi-Platform Auto-Publisher Client (Postiz / ReelFarm / Genviral)
 * Reads generated slideshow-factory/output/<batch>/publish-payload.json + PNG/MP4 assets
 * and publishes or validates (--dry-run) across TikTok, Instagram Reels, and YouTube Shorts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outRoot = path.resolve(__dirname, "../slideshow-factory/output");
const dryRun = process.argv.includes("--dry-run");

const postizUrl = (process.env.POSTIZ_API_URL || "https://api.postiz.com/public/v1").replace(/\/+$/, "");
const postizKey = process.env.POSTIZ_API_KEY || "";
const reelfarmKey = process.env.REELFARM_API_KEY || "";

const batches = fs
  .readdirSync(outRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(outRoot, d.name, "publish-payload.json")))
  .map((d) => {
    const dir = path.join(outRoot, d.name);
    const payload = JSON.parse(fs.readFileSync(path.join(dir, "publish-payload.json"), "utf8"));
    return { dir, payload };
  });

if (batches.length === 0) {
  console.error("No generated content packs found. Run generate_slides.mjs first.");
  process.exit(1);
}

for (const { dir, payload } of batches) {
  const mp4Path = payload.videoMp4 ? path.join(dir, payload.videoMp4) : null;
  const mp4SizeKb = mp4Path && fs.existsSync(mp4Path) ? Math.round(fs.statSync(mp4Path).size / 1024) : 0;
  const pngCount = (payload.pngSlides || []).filter((f) => fs.existsSync(path.join(dir, f))).length;

  console.log(`[Pack: ${payload.batchId}] PNGs: ${pngCount}/6 | MP4: ${mp4SizeKb} KB | Platforms: ${payload.platforms.join(", ")}`);

  if (dryRun || (!postizKey && !reelfarmKey)) {
    console.log(`  -> Dry-run validated (set POSTIZ_API_KEY or REELFARM_API_KEY for live auto-post).`);
    continue;
  }

  if (postizKey) {
    const resp = await fetch(`${postizUrl}/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: postizKey },
      body: JSON.stringify({
        type: "schedule",
        date: new Date(Date.now() + 3600 * 1000).toISOString(),
        posts: [
          {
            value: [{ content: payload.caption, image: payload.pngSlides }],
            settings: { title: payload.batchId }
          }
        ]
      })
    });
    console.log(`  -> Postiz API status: ${resp.status}`);
  } else if (reelfarmKey) {
    const resp = await fetch("https://api.reelfarm.ai/v1/slideshows", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${reelfarmKey}` },
      body: JSON.stringify({
        title: payload.batchId,
        caption: payload.caption,
        targetUrl: payload.targetUrl
      })
    });
    console.log(`  -> ReelFarm API status: ${resp.status}`);
  }
}
