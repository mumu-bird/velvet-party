# Spec 00: 2026 深度调研修正与微型软件工厂总架构规范

## 1. 背景与目标
本规范基于《拾迹创游：AI驱动出海小工具矩阵商业化与全自动化执行方案》，并结合 **2026 年 12 月最新海外工具生态与支付政策实时调研**，确立 `factory/` 微型软件工厂的 Spec 驱动开发（SDD）总架构。

### 1.1 关键实时调研发现与方案升级（直接借鉴 + 纠偏）

| 调研维度 | 原方案假设 | 2026 年 12 月实时调研核实结果 | 本 Spec 采纳的工程升级 |
| --- | --- | --- | --- |
| **MoR 支付通道** | Lemon Squeezy 或 Paddle | **重大变更**：Lemon Squeezy 已于 2026-11-16 停止新商户注册，并将于 **2027-03-31 彻底关停支付处理**。Paddle 保持独立运行，提供全球统一 **5% + \$0.50**（无国际卡/PayPal/订阅附加费）。 | **主通道锁定 Paddle Billing (MoR)**，Stripe 为备用；支付抽象层采用 Adapter 模式，一键切换。 |
| **微交易费率陷阱** | 单次 \$0.99 – \$1.99 局内微交易 | Paddle 固定单笔 \$0.50 手续费；若单笔仅收 \$0.99，手续费占比高达 **55.5%**，严重侵蚀毛利。 | 保留 \$0.99/\$1.99 心理锚点，但通过 **\$2.99 5-Token 筹码包** 或 **结账 Party Pass 时 +\$0.99 捆绑加购（Order Bump）** 实现，将支付手续费率压低至 <18%，毛利率守住 ≥80%。 |
| **AI 铺流工具栈** | ReelFarm / Creatify / TopView / Fastlane / Genviral / Blotato / Postiz | 全部核实可用且多数已支持 **REST API + MCP Server**：ReelFarm (\$19/mo, 25 slideshows, MCP)、TopView (\$8–\$58/mo, API+MCP)、Creatify (\$15–\$55/mo)、Genviral (\$29/mo, CLI+OAuth MCP)、Fastlane (\$29/mo)、Blotato (\$29/mo, MCP+n8n)、Postiz (开源自托管 \$0, MCP+CLI+n8n)。 | 本工厂同时内置**零成本本地 6 页 TikTok 图文生成器**（SVG/HTML 即产即用），并直接导出标准 **ReelFarm / Genviral / Postiz Webhook JSON 载荷**，实现“本地 0 成本起步 → 出单后一键切云端自动发号”。 |
| **GEO / AI 搜索** | JSON-LD + 对比页 + Orchly/Slate | 核实 `Organization` + `SoftwareApplication` + `FAQPage` `@graph` 及 `sameAs` 实体图谱为 2026 年 Perplexity / ChatGPT Search / Google AI Mode 核心抓取信号；90 天内更新页面显著提升引用率。 | 构建引擎 `build.mjs` 在编译时自动为每个页面生成完整 `@graph` JSON-LD、`dateModified` 时间戳、以及 3 篇高信息密度横向对比测评页。 |
| **已有资产复用** | 从零写英文聚会工具 | 审计当前仓库 `scripts/deck.js` 发现已有 **30 道地道美式英语 Truth & Dare（Safe/Flirty/Nuclear）** 与 **64 条 What If / 平行人生（N/R/SR/SSR × Day/After-Dark）** 精品文案。 | **直接复用并扩写** `scripts/deck.js` 资产，作为矩阵 1 号（Spicy Truth or Dare）与 2 号（What If? Parallel Life）核心题库，并新增 3 号（Red Flag / Couple Roast），首日即实现 3 款产品矩阵互导。 |

## 2. 系统总体架构

```
factory/
├── AGENTS.md                        # Coding Agent 200 行强制开发宪章
├── specs/                           # SDD 规范文档（本目录）
├── web/                             # Hub-and-Spoke Mobile-First Web/PWA + SSG
│   ├── data/                        # 结构化题库 + 60+ pSEO 场景配置
│   ├── src/                         # 核心游戏引擎、Paddle 变现、PostHog 埋点、GEO 生成器
│   ├── scripts/build.mjs            # <1s 静态构建 -> dist/（Vercel/CF Pages 直出）
│   └── tests/verify-factory.mjs     # 全量自动化验证门禁
└── automation/                      # 全 AI 增长与运营自动化套件
    ├── slideshow-factory/           # TikTok/IG 6 页图文轮播工厂 + 欧美热梗 Hook 库
    ├── n8n-workflows/               # 可直接导入 n8n 的 Reddit 雷达 & 飞书早报 JSON
    └── scripts/                     # GEO 合规审计脚本 + 14 天赛马早报生成器
```

## 3. 合规红线（自动化门禁强制校验）
1. **模型合规**：禁止代码中出现 `minimax`、`hunyuan` 等受限模型调用；仅允许 Apache-2.0/MIT 开源模型（`qwen3`, `deepseek`, `wan2.2`）或合规海外 API。
2. **反赌博合规**：所有筹码（Chips / Reroll / Peek）仅限单向消费，禁止出现提现、法币兑换、现金奖池逻辑。
3. **PG-13 / After Dark 边界**：主站及对外素材守住 PG-13 悬疑/暧昧文字张力，禁止 18+ 露骨词，确保 Paddle 通道安全。
4. **隐私与免登录**：核心试玩 0 登录门槛，状态存 `localStorage`，不收集敏感个人隐私。
