#!/usr/bin/env node
/**
 * Live Community Demand Radar (Spec 04 — Zero-Server GitHub Actions Cron Compatible)
 * Uses PullPush Reddit Search API (zero-auth, bypasses Reddit anonymous 429) + Hacker News Algolia API
 * to fetch REAL high-intent party/couple/icebreaker threads, drafts non-spammy American English replies,
 * saves latest-reddit-leads.json, and optionally pushes a Feishu approval card.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteUrl = (process.env.SITE_URL || "https://mumu-bird.github.io/velvet-party").replace(/\/+$/, "");

const queries = [
  { source: "reddit", subreddit: "LongDistance", q: "game" },
  { source: "reddit", subreddit: "boardgames", q: "party game" },
  { source: "reddit", subreddit: "dating_advice", q: "date night" },
  { source: "reddit", subreddit: "Couples", q: "truth or dare" }
];

async function fetchPullPush({ subreddit, q }) {
  const url = `https://api.pullpush.io/reddit/search/submission/?subreddit=${encodeURIComponent(subreddit)}&q=${encodeURIComponent(q)}&size=8&sort=desc&sort_type=created_utc`;
  const res = await fetch(url, {
    headers: { "User-Agent": "VelvetPartyRadar/1.0" },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) throw new Error(`PullPush HTTP ${res.status} on r/${subreddit}`);
  const j = await res.json();
  return (j.data || []).map((p) => ({
    source: "reddit",
    community: `r/${p.subreddit || subreddit}`,
    title: p.title || "",
    url: p.permalink ? `https://www.reddit.com${p.permalink}` : p.url || "",
    createdAt: p.created_utc ? new Date(p.created_utc * 1000).toISOString() : "",
    snippet: (p.selftext || "").slice(0, 220)
  }));
}

async function fetchHackerNews(query) {
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=5`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HN Algolia HTTP ${res.status}`);
  const j = await res.json();
  return (j.hits || []).map((h) => ({
    source: "hackernews",
    community: "HackerNews",
    title: h.title || "",
    url: `https://news.ycombinator.com/item?id=${h.objectID}`,
    createdAt: h.created_at || "",
    snippet: ""
  }));
}

async function draftReply(post) {
  const apiKey = process.env.COMPLIANT_LLM_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseUrl = (process.env.COMPLIANT_LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.COMPLIANT_LLM_MODEL || "gpt-4o-mini";

  if (apiKey && !/(minimax|hunyuan)/i.test(model)) {
    try {
      const r = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `Write a friendly, casual American English reply (<75 words, zero hard-sell tone, PG-13). Suggest 2 general ideas plus naturally mention ${siteUrl} (free instant browser play, no download).`
            },
            { role: "user", content: `Community: ${post.community}\nPost title: ${post.title}\nSnippet: ${post.snippet}` }
          ]
        })
      });
      if (r.ok) {
        const j = await r.json();
        const text = j.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch (_) {}
  }

  const isCouple = /LongDistance|dating|Couples/i.test(post.community);
  return isCouple
    ? `For low-friction date nights, we rotate between a 2-song playlist swap, 20 questions, or a quick browser pass-the-phone deck like Velvet Party (${siteUrl}/truth-or-dare/) so neither of us has to download an app or create an account. Works nicely over FaceTime too.`
    : `If you want something that gets the room laughing in under 30 seconds without making everyone install an app, try a one-phone voting game like Wavelength or a browser deck like Velvet Party (${siteUrl}/red-flag-meter/) — zero signup and super easy to pass around.`;
}

const collected = [];
const errors = [];

const results = await Promise.allSettled([
  ...queries.map((q) => fetchPullPush(q).then((items) => ({ label: q.subreddit, items }))),
  fetchHackerNews("party game").then((items) => ({ label: "HN", items }))
]);

for (const r of results) {
  if (r.status === "fulfilled") {
    collected.push(...r.value.items.filter((i) => i.title && i.url));
  } else {
    errors.push(r.reason?.message || String(r.reason));
  }
}

// Deduplicate by URL and pick Top 5
const seen = new Set();
const unique = collected.filter((item) => {
  if (seen.has(item.url)) return false;
  seen.add(item.url);
  return true;
});

const topLeads = [];
for (const lead of unique.slice(0, 5)) {
  const replyDraft = await draftReply(lead);
  topLeads.push({ ...lead, replyDraft });
}

const outPath = path.join(__dirname, "latest-reddit-leads.json");
const report = {
  scannedAt: new Date().toISOString(),
  matchedCount: unique.length,
  topLeads,
  errors
};
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

console.log(`Live Demand Radar fetched ${unique.length} real threads (top ${topLeads.length} drafted) -> ${outPath}`);
for (const l of topLeads) {
  console.log(`  - [${l.community}] ${l.title}\n    ${l.url}`);
}

if (process.env.FEISHU_WEBHOOK_URL && topLeads.length > 0) {
  const md = topLeads
    .map((l, idx) => `**${idx + 1}. [${l.community}] ${l.title}**\n🔗 ${l.url}\n💬 草拟回复：${l.replyDraft}`)
    .join("\n\n---\n\n");
  const resp = await fetch(process.env.FEISHU_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      msg_type: "interactive",
      card: {
        header: { title: { tag: "plain_text", content: `🎯 海外高意向需求雷达 (${topLeads.length} 条待发)` }, template: "blue" },
        elements: [{ tag: "markdown", content: md }]
      }
    })
  });
  console.log(`Pushed leads to Feishu webhook: HTTP ${resp.status}`);
}
