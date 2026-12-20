# Velvet Party — 拾迹创游海外微型软件工厂（Micro-App Factory）

基于 Spec 驱动开发（SDD）与 2026 年 12 月最新海外工具/支付调研构建的 **Mobile-First Web/PWA 矩阵工厂 + 全 AI 自动化增长套件**。

## 目录结构

- [AGENTS.md](AGENTS.md) — Coding Agent 强制开发宪章（架构、Paddle 支付、GEO/pSEO、4 条合规红线、验证门禁）
- [specs/](specs/) — 5 份模块化 Spec 规范文档：
  - [00-research-and-master-spec.md](specs/00-research-and-master-spec.md)（2026 实时调研修正 + 总架构）
  - [01-web-hub-and-games.md](specs/01-web-hub-and-games.md)（Hub + 3 款首发轻产品，直接复用 `Closer` 文案与机制）
  - [02-monetization-telemetry.md](specs/02-monetization-telemetry.md)（Paddle MoR 4 层变现 + 防费率侵蚀打包 + PostHog 14 天赛马）
  - [03-pseo-and-geo-engine.md](specs/03-pseo-and-geo-engine.md)（60 个可玩 pSEO 场景页 + JSON-LD `@graph` + 3 篇横向对比测评）
  - [04-ai-growth-automation.md](specs/04-ai-growth-automation.md)（6 页 TikTok 图文工厂 + n8n Reddit 雷达 + 飞书早报）
- `web/` — 静态构建与 PWA 主站（输出至 `web/dist/`，可直接部署 Vercel / Cloudflare Pages）
- `automation/` — TikTok 图文工厂、n8n 工作流 JSON、GEO 合规审计与飞书早报脚本

## 一键运行与全量验证

```bash
# 1. 生成 60 个 pSEO 场景并编译 67 个静态页面到 web/dist/
node factory/web/scripts/generate-scenarios.mjs
node factory/web/scripts/build.mjs

# 2. 本地预览矩阵主站 (http://127.0.0.1:4173)
node factory/web/scripts/serve.mjs

# 3. 生成 TikTok / IG 6 页图文轮播包 (SVG + preview.html + ReelFarm/Postiz 载荷)
node factory/automation/slideshow-factory/generate_slides.mjs

# 4. 运行全量端到端验证 + GEO 合规审计 + 14 天赛马飞书早报
node factory/web/tests/verify-factory.mjs
node factory/automation/scripts/geo-audit.mjs
node factory/automation/scripts/morning-briefing.mjs
```

## 部署上线（Vercel / Cloudflare Pages）

- **Root Directory**: `factory/web`
- **Build Command**: `node scripts/build.mjs`
- **Output Directory**: `dist`
- 环境变量配置 `Paddle` 生产 Token 与 `PostHog` Key 后，即可直接开始收款与 14 天赛马追踪。
