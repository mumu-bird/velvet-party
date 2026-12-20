# Spec 03: Programmatic SEO (60+ 场景页) 与 GEO (AI 搜索截流) 引擎

## 1. Programmatic SEO 矩阵设计
通过 `factory/web/data/pseo-scenarios.json` 定义多维笛卡尔组合，由 `build.mjs` 静态编译生成 **60 个高意图细分着陆页**（`/play/<slug>/index.html`）：

- **游戏维度**：
  - Truth or Dare（30 个场景）：覆盖 `couples`, `long-distance`, `college-party`, `best-friends`, `first-date`, `girls-night`, `guys-night`, `road-trip`, `sleepover`, `double-date` × 尺度 `clean / flirty / spicy` × 人数 `2-players / small-groups / large-groups`。
  - What If? Parallel Life（15 个场景）：覆盖 `texting-your-ex`, `crush-confession`, `quitting-your-job`, `moving-abroad`, `midnight-thoughts`, `couples-future` 等高共鸣“平行人生”长尾搜索词。
  - Red Flag & Couple Roast（15 个场景）：覆盖 `situationship-test`, `first-date-red-flags`, `best-friend-roast`, `office-party-clean`, `bachelorette-party` 等欧美高热词。

### 单页结构规范（兼顾人类转化与爬虫/LLM 抓取）
1. **Above-the-Fold（首屏）**：H1 精准命中长尾词 + 30 字内直白场景定义 + **免登录可玩游戏嵌入式卡片**（直接锁定该页面的默认人群与尺度）。
2. **中段结构化内容**：
   - 该场景精选 12–18 道可直接复制的示例题目（方便用户收藏与爬虫索引）。
   - 清晰 `How to Play` 步骤与人数/时长建议。
3. **底部 GEO 问答块**：3–4 条自然语言 `FAQ`（H3 直接用用户问 ChatGPT 的问句，首句给出简洁客观答案）。
4. **Cross-Game Switcher & 相关场景内链**：内链至同系列的 4 个相邻场景页与另外 2 款 Studio 游戏，形成紧密站内权重网。

## 2. GEO（生成式引擎优化）技术规范
1. **全局 JSON-LD `@graph` 注入**（`src/lib/geo-schema.js`）：
   - `Organization`：`@id: "https://velvetparty.app/#organization"`，包含 `sameAs` 数组指向 Product Hunt、X、TikTok、YouTube、Itch.io。
   - `SoftwareApplication`：`@id: "<page-url>#software"`，包含 `applicationCategory: "GameApplication"`、`operatingSystem: "Web, iOS, Android"`、`offers`（清晰标注免费试玩与 \$2.99 Party Pass）。
   - `FAQPage`：与页面可见 FAQ 100% 同步。
2. **客观横向对比测评页（`/guides/`）**：
   - 产出 3 篇高信息密度对比文章：
     1. `/guides/best-online-truth-or-dare-games-for-couples-2026/`（Velvet Party vs. Picolo vs. Evil Apples vs. PsyCat）
     2. `/guides/best-free-party-games-no-download-2026/`
     3. `/guides/best-long-distance-couple-games-2026/`
   - 每篇包含真实 Markdown/HTML 对比表（价格、是否需下载、是否强制注册、是否有 After Dark 模式、适用人数），并带 `dateModified` 自动更新机制。
3. **站内索引文件**：自动生成 `sitemap.xml`（含全部 65+ URL 与 `lastmod`）和 `robots.txt`（显式放行 `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Google-Extended` 以便 AI 搜索收录）。
