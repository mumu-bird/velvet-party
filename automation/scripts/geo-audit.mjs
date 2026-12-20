#!/usr/bin/env node
/**
 * Automated GEO Schema & 4 Compliance Red Lines Auditor (Spec 00, 03, 04)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../../web/dist");
const factoryRoot = path.resolve(__dirname, "../..");

function walkHtml(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, list);
    else if (entry.name.endsWith(".html")) list.push(full);
  }
  return list;
}

const errors = [];
const htmlFiles = walkHtml(distDir);

if (htmlFiles.length < 65) {
  errors.push(`Expected >= 65 HTML pages in dist/, found ${htmlFiles.length}`);
}

// 1. Validate JSON-LD @graph on EVERY HTML page
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) {
    errors.push(`Missing JSON-LD in ${path.relative(distDir, file)}`);
    continue;
  }
  try {
    const parsed = JSON.parse(match[1]);
    const types = (parsed["@graph"] || []).map((n) => n["@type"]);
    if (!types.includes("Organization")) errors.push(`Missing Organization in ${file}`);
    if (!types.includes("SoftwareApplication")) errors.push(`Missing SoftwareApplication in ${file}`);
    if (!types.includes("FAQPage")) errors.push(`Missing FAQPage in ${file}`);
    const org = parsed["@graph"].find((n) => n["@type"] === "Organization");
    if (!org?.sameAs || org.sameAs.length < 3) errors.push(`Missing sameAs links in ${file}`);
  } catch (e) {
    errors.push(`Invalid JSON-LD JSON in ${file}: ${e.message}`);
  }
}

// 2. Validate robots.txt AI crawlers & sitemap.xml
const robots = fs.readFileSync(path.join(distDir, "robots.txt"), "utf8");
for (const bot of ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"]) {
  if (!robots.includes(bot)) errors.push(`robots.txt missing allowlist for ${bot}`);
}
const sitemap = fs.readFileSync(path.join(distDir, "sitemap.xml"), "utf8");
const urlCount = (sitemap.match(/<loc>/g) || []).length;
if (urlCount < 65) errors.push(`sitemap.xml has only ${urlCount} URLs (expected >= 65)`);

// 3. Compliance Red Lines scan across all generated web code & automation code
const forbiddenPatterns = [
  { name: "Restricted Model (MiniMax H3)", re: /\bminimax[\s_-]?h3\b/i },
  { name: "Restricted Model (HunyuanVideo/3D)", re: /\bhunyuan(?:video|3d)\b/i },
  { name: "Illegal Cashout / Real-Money Gambling", re: /\b(cash\s*out\s*chips|withdraw\s*winnings|real\s*money\s*betting)\b/i }
];

for (const file of htmlFiles) {
  const content = fs.readFileSync(file, "utf8");
  for (const rule of forbiddenPatterns) {
    if (rule.re.test(content)) {
      errors.push(`Compliance violation [${rule.name}] in ${path.relative(factoryRoot, file)}`);
    }
  }
}

if (errors.length > 0) {
  console.error("GEO & Compliance Audit FAILED:\n" + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}

console.log(`GEO & Compliance Audit PASSED: ${htmlFiles.length} HTML pages verified, ${urlCount} sitemap URLs, 100% JSON-LD @graph coverage, 0 red-line violations.`);
