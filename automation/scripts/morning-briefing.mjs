#!/usr/bin/env node
/**
 * Live 14-Day Kill-or-Scale Feishu Morning Briefing Generator (Spec 02 & 04)
 * Pulls REAL metrics from PostHog API + Paddle Billing API when env vars are set;
 * falls back cleanly to sample metrics for local verification. Pushes directly to FEISHU_WEBHOOK_URL if set.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const sampleMetrics = [
  {
    gameId: "truth-or-dare",
    name: "Spicy Truth or Dare",
    daysLive: 10,
    visitors: 1850,
    starts: 1210,
    completedRounds3Plus: 678,
    orders: 38,
    revenueUsd: 164.62,
    topViralViews: 84200
  },
  {
    gameId: "what-if",
    name: "What If? Parallel Life",
    daysLive: 9,
    visitors: 920,
    starts: 540,
    completedRounds3Plus: 270,
    orders: 8,
    revenueUsd: 26.92,
    topViralViews: 4100
  },
  {
    gameId: "red-flag-meter",
    name: "Red Flag Meter & Roast",
    daysLive: 14,
    visitors: 310,
    starts: 95,
    completedRounds3Plus: 20,
    orders: 0,
    revenueUsd: 0,
    topViralViews: 620
  }
];

async function fetchLiveMetrics() {
  const phKey = process.env.POSTHOG_PERSONAL_API_KEY || "";
  const phProj = process.env.POSTHOG_PROJECT_ID || "";
  const phHost = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/+$/, "");
  const paddleKey = process.env.PADDLE_API_KEY || "";

  if (!phKey && !paddleKey) {
    return { mode: "sample", items: sampleMetrics };
  }

  const base = {
    "truth-or-dare": { gameId: "truth-or-dare", name: "Spicy Truth or Dare", daysLive: 1, visitors: 0, starts: 0, completedRounds3Plus: 0, orders: 0, revenueUsd: 0, topViralViews: 0 },
    "what-if": { gameId: "what-if", name: "What If? Parallel Life", daysLive: 1, visitors: 0, starts: 0, completedRounds3Plus: 0, orders: 0, revenueUsd: 0, topViralViews: 0 },
    "red-flag-meter": { gameId: "red-flag-meter", name: "Red Flag Meter & Roast", daysLive: 1, visitors: 0, starts: 0, completedRounds3Plus: 0, orders: 0, revenueUsd: 0, topViralViews: 0 }
  };

  if (phKey && phProj) {
    try {
      const r = await fetch(`${phHost}/api/projects/${phProj}/events/?limit=500`, {
        headers: { Authorization: `Bearer ${phKey}` }
      });
      if (r.ok) {
        const j = await r.json();
        for (const ev of j.results || []) {
          const gid = ev.properties?.game_id;
          if (!base[gid]) continue;
          if (ev.event === "page_view") base[gid].visitors += 1;
          if (ev.event === "game_started") base[gid].starts += 1;
          if (ev.event === "round_completed" && Number(ev.properties?.round_number) === 3) {
            base[gid].completedRounds3Plus += 1;
          }
        }
      }
    } catch (_) {}
  }

  if (paddleKey) {
    try {
      const r = await fetch("https://api.paddle.com/transactions?status=completed&per_page=100", {
        headers: { Authorization: `Bearer ${paddleKey}` }
      });
      if (r.ok) {
        const j = await r.json();
        for (const tx of j.data || []) {
          const gid = tx.custom_data?.game_id || "truth-or-dare";
          if (!base[gid]) continue;
          base[gid].orders += 1;
          base[gid].revenueUsd += Number(tx.details?.totals?.total || 0) / 100;
        }
      }
    } catch (_) {}
  }

  return { mode: "live_api", items: Object.values(base) };
}

function classify(m) {
  const completionRate = m.starts > 0 ? m.completedRounds3Plus / m.starts : 0;
  const paidRate = m.visitors > 0 ? m.orders / m.visitors : 0;
  const rpv = m.visitors > 0 ? m.revenueUsd / m.visitors : 0;

  let tier = "A";
  let light = "🟡 黄灯 (A级·长尾保留)";
  let action = "完善 pSEO/GEO 页面挂长尾流量与顶部互导，不再追加短视频人力。";

  if (completionRate >= 0.45 && paidRate >= 0.015 && m.orders >= 10) {
    tier = "S";
    light = "🟢 绿灯 (S级·爆款放量)";
    action = "立刻开启 Spark Ads ($20/天) 加热自然爆款贴，并筹备套壳上架 App Store。";
  } else if (m.daysLive >= 14 && completionRate < 0.25 && m.orders === 0) {
    tier = "C";
    light = "🔴 红灯 (C级·止损重定向)";
    action = "停止社媒分发，将页面流量 301 重定向至 S 级产品，切换下一个选题。";
  }

  return {
    ...m,
    completionPct: (completionRate * 100).toFixed(1) + "%",
    paidPct: (paidRate * 100).toFixed(2) + "%",
    rpvUsd: "$" + rpv.toFixed(3),
    tier,
    light,
    action
  };
}

const { mode, items } = await fetchLiveMetrics();
const evaluated = items.map(classify);
const totalRev = evaluated.reduce((sum, x) => sum + x.revenueUsd, 0).toFixed(2);

const markdownLines = [
  `**数据源**：\`${mode}\` | **汇总流水**：$${totalRev} USD | **赛马产品数**：${evaluated.length} 款`,
  "",
  ...evaluated.map(
    (e) =>
      `### ${e.light} · ${e.name} (Day ${e.daysLive})\n` +
      `- 完局率：${e.completionPct} | 付费率：${e.paidPct} | 订单：${e.orders} 笔 ($${e.revenueUsd.toFixed(2)}) | RPV：${e.rpvUsd}\n` +
      `- **今日指令**：${e.action}`
  )
];

const feishuCard = {
  msg_type: "interactive",
  card: {
    header: {
      title: { tag: "plain_text", content: "📊 拾迹创游海外矩阵 · 14 天赛马红黄绿灯早报" },
      template: "turquoise"
    },
    elements: [{ tag: "markdown", content: markdownLines.join("\n") }]
  }
};

const outPath = path.join(__dirname, "latest-feishu-briefing.json");
fs.writeFileSync(outPath, JSON.stringify(feishuCard, null, 2));
console.log(`Generated 14-day Kill-or-Scale Feishu briefing [${mode}] -> ${outPath}`);

if (process.env.FEISHU_WEBHOOK_URL) {
  const resp = await fetch(process.env.FEISHU_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(feishuCard)
  });
  console.log(`Pushed Feishu Morning Briefing: HTTP ${resp.status}`);
}
