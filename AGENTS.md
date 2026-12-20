# AGENTS.md — 拾迹创游海外微型软件工厂（Micro-App Factory）开发宪章

> 本文件是所有 Coding Agent（Cursor / Claude Code / Antigravity）在 `factory/` 目录下开发、扩品、迭代海外轻娱乐/工具矩阵的强制规范。每次新增或修改任何子产品，必须严格满足以下全部硬性约束。

---

## 1. 架构铁律（Hub-and-Spoke 权重滚雪球）

1. **禁止孤立域名**：所有新工具统一挂载在工作室主域名子路径下（如 `https://velvetparty.app/truth-or-dare`、`https://velvetparty.app/what-if`、`https://velvetparty.app/red-flag-meter`）。
2. **Mobile-First Web / PWA 优先**：
   - 移动端首屏（390×844）必须在 3 秒内可交互，**严禁强制注册登录**，打开即玩。
   - 必须提供 `manifest.json` 支持添加到主屏幕（PWA），并支持离线缓存核心题库。
3. **全局跨品互导（Cross-Game Switcher）**：
   - 每个产品页与 pSEO 落地页的顶部/底部必须挂载统一的 `Studio Game Switcher` 导航条，实现矩阵内零成本互导。
4. **轻量零冗余**：前端产物优先纯静态 HTML/CSS/ESM，构建输出至 `factory/web/dist/`，可直接零配置部署至 Vercel / Cloudflare Pages。

---

## 2. 四层变现与支付网关规范（2026–2027 最新合规）

> **关键调研修正**：Lemon Squeezy 已于 2026 年 11 月停止新商户注册并将于 2027 年 3 月彻底关停。本工厂默认主支付通道为 **Paddle Billing (MoR)**（全球统一费率 5% + \$0.50，无国际卡/PayPal 附加费，自动代缴全球 VAT/GST），Stripe 为备用通道。

1. **四层变现结构**（所有工具必须接入 `src/lib/monetization.js`）：
   - **Tier 1 场景脉冲通行证（Party / Weekend Pass）**：`\$2.99 – \$4.99`（48 小时全解锁，"房主 1 人买单，全场免注册免费玩"）。
   - **Tier 2 局内冲动微交易（Micro-Packs）**：`\$0.99 – \$1.99` 爽点道具（如 Reroll 命运重掷卡、Peek 偷看线索卡、After Dark 辛辣包）。**费率保护规则**：由于 MoR 固定单笔手续费 \$0.50，单次结账默认打包为 **\$2.99 5-Token 筹码包** 或在结账 Party Pass 时作为 **+\$0.99 捆绑加购项**，确保综合毛利率 ≥ 80%。
   - **Tier 3 矩阵全家桶通票（Studio All-Access）**：`\$9.99 / 季` 或 `\$19.99 / 年`。在用户结账 \$2.99–\$4.99 单品时，必须触发一次高转化加购弹窗（*"Add \$6 to unlock ALL studio party & couple games for 3 months"*）。
   - **Tier 4 免费层兜底**：提供「分享给 1 位好友解锁 5 道高能题」裂变机制 + 预留激励视频广告位（Rewarded Ad Slot，看 15 秒换 1 次 Reroll）。

---

## 3. pSEO + GEO（AI 搜索截流）强制规范

每新增 1 个工具，必须同步在 `data/pseo-scenarios.json` 中配置不少于 **20–50 个细分场景**，并由 `scripts/build.mjs` 自动编译静态落地页：

1. **首屏即玩**：pSEO 页面首屏必须直接嵌入对应场景的免登录可玩游戏组件，下方再展开 15–30 道精选题目、玩法规则与 FAQ。
2. **完整 JSON-LD Schema Graph**：每个页面 `<head>` 必须注入合法的 `@graph`，包含：
   - `Organization`（含 `sameAs` 串联 Product Hunt、X、TikTok、YouTube、Itch.io）
   - `SoftwareApplication`（含 `applicationCategory`、`operatingSystem: "Web, iOS, Android"`、`offers`）
   - `FAQPage`（不少于 3 条自然语言问答，直接匹配用户向 ChatGPT / Perplexity 提问的句式）
3. **横向对比页**：主站必须维护客观对比测评页（含 Markdown/HTML 对比表格，如 `Closer vs Picolo vs Truth or Dare`），并在每次发布时自动更新 `dateModified`（满足 LLM RAG 90 天保鲜偏好）。

---

## 4. 14 天赛马淘汰埋点规范（PostHog）

所有产品必须统一上报以下核心事件（通过 `src/lib/telemetry.js`）：
- `page_view`（含 `game_id`、`scenario_slug`、`utm_source`、`utm_campaign`）
- `game_started`（进入首局）
- `round_completed`（单轮完成，用于计算首局完局率，达标线 ≥ 45%）
- `share_triggered`（点击分享/邀请解锁）
- `paywall_viewed`（曝光付费墙，记录 `trigger_reason`）
- `checkout_started` / `purchase_completed`（记录 `sku`、`amount_usd`、`is_upsell`）
- `cross_game_click`（点击底部同厂游戏切换条，统计矩阵导流率）

---

## 5. 四条绝对不可逾越的出海合规红线

1. **模型与开源许可红线**：严禁接入存在欧美地域排除条款或海外版权诉讼风险的模型（如 MiniMax H3、HunyuanVideo / Hunyuan3D）。所有 AI 生成链路仅限纯 Apache-2.0 / MIT 开源模型（Qwen3、DeepSeek、Wan 2.2）或合规海外商用 API。
2. **金融与反赌博红线**：严禁任何形式的法币双向兑现、筹码提现或现金奖池。局内筹码/轮盘/重掷卡仅限单向消费娱乐道具。
3. **内容与支付通道红线**：主站与 Paddle/Stripe 通道严格控制在 **PG-13 至微醺暧昧（After Dark / Flirty / Spicy 文字张力）**，严禁 18+ 露骨色情内容，防止支付封号冻资 180 天。
4. **社媒引流安全红线**：TikTok / Instagram / YouTube / Reddit 对外素材必须 100% 符合 PG-13 社区规范（靠悬疑、反差、搞笑、情感张力吸睛），不得包含违规敏感词或裸露画面；文案必须使用地道北美口语（如 *situationship, red flag, unhinged, tea*），禁止中式翻译腔。

---

## 6. Spec 驱动开发与验证门禁（Definition of Done）

任何改动提交前，必须按顺序执行并通过全部自动化验证：
1. `node factory/web/scripts/build.mjs` — 静态构建无报错，产出 Hub + 全部游戏 + 60+ pSEO 页面 + 对比文章 + `sitemap.xml`。
2. `node factory/web/tests/verify-factory.mjs` — 全量端到端断言通过（页面完整性、JSON-LD 合法性、合规词扫描、变现与埋点逻辑单测）。
3. `node factory/automation/scripts/geo-audit.mjs` — GEO Schema 覆盖率 100%，零违规模型引用。
4. `node factory/automation/slideshow-factory/generate_slides.mjs` — 成功产出可直接发布的 6 页 TikTok 图文轮播包。
5. `node factory/automation/scripts/morning-briefing.mjs` — 成功生成飞书红黄绿灯 14 天赛马早报 JSON。
