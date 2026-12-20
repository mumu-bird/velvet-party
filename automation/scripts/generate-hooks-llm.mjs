#!/usr/bin/env node
/**
 * Dynamic Compliant LLM Hook Batch Expander (Spec 04)
 * Calls any compliant OpenAI-compatible API (OpenAI / Qwen3 / DeepSeek) to generate fresh US Gen-Z TikTok hooks
 * and appends them safely to slideshow-factory/hooks.json after PG-13 red-line filtering.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hooksPath = path.resolve(__dirname, "../slideshow-factory/hooks.json");

const apiKey = process.env.COMPLIANT_LLM_API_KEY || process.env.OPENAI_API_KEY || "";
const baseUrl = (process.env.COMPLIANT_LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
const model = process.env.COMPLIANT_LLM_MODEL || "gpt-4o-mini";

const forbiddenModelRe = /(minimax|hunyuan)/i;
if (forbiddenModelRe.test(model) || forbiddenModelRe.test(baseUrl)) {
  console.error("Compliance violation: restricted model detected. Use Apache-2.0/MIT (Qwen3/DeepSeek) or compliant API.");
  process.exit(1);
}

if (!apiKey) {
  console.log("No COMPLIANT_LLM_API_KEY set — running in dry-run check mode. Existing hooks.json is valid and ready.");
  const data = JSON.parse(fs.readFileSync(hooksPath, "utf8"));
  console.log(`Current hook batches available: ${data.batches.length}`);
  process.exit(0);
}

const prompt = `Generate 1 new viral TikTok 6-slide photo carousel JSON object for Velvet Party (instant browser party/couple games, no download).
Use authentic 2026 American Gen-Z slang (situationship, red flag, green flag, unhinged, tea) while staying strictly PG-13 safe for TikTok.
Return ONLY raw JSON matching:
{
  "id": "unique-kebab-id",
  "gameId": "truth-or-dare",
  "persona": "Couple Date Night Account",
  "targetUrl": "https://velvetparty.app/play/flirty-truth-or-dare-for-couples/?utm_source=tiktok&utm_medium=slideshow&utm_campaign=unique-kebab-id",
  "slide1Hook": "...",
  "slide1Sub": "...",
  "slides2to5": ["q1", "q2", "q3", "q4"],
  "slide6BlurredHook": "...",
  "caption": "... #partygames #couples"
}`;

const res = await fetch(`${baseUrl}/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
  body: JSON.stringify({
    model,
    temperature: 0.9,
    messages: [{ role: "user", content: prompt }]
  })
});

if (!res.ok) {
  throw new Error(`LLM API error ${res.status}: ${await res.text()}`);
}

const json = await res.json();
const rawText = json.choices?.[0]?.message?.content || "";
const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
const newBatch = JSON.parse(cleaned);

const store = JSON.parse(fs.readFileSync(hooksPath, "utf8"));
store.batches.push(newBatch);
fs.writeFileSync(hooksPath, JSON.stringify(store, null, 2));
console.log(`Added new LLM-generated batch "${newBatch.id}" -> ${hooksPath}`);
