# Spec 01: Mobile-First Web/PWA 矩阵主站与三款首发轻产品

## 1. Hub 架构与路由规范
工作室海外统一主品牌：**Velvet Party**（示例域名 `https://velvetparty.app`，可通过 `studio.json` 一键替换）。

| 路径 | 页面角色 | 核心转化目标 |
| --- | --- | --- |
| `/` | Studio Hub 首页 | 展示旗下 3 款首发轻娱乐工具、全家桶通票入口、最新横向对比评测 |
| `/truth-or-dare/` | **1 号产品：Spicy Truth or Dare** | 复用 `Closer` 2F 午夜暗房文案与筹码对赌机制，支持 Safe / Flirty / After Dark 三档尺度 + Truth/Dare 切换 + 筹码博弈 + Reroll 重掷卡 |
| `/what-if/` | **2 号产品：What If? Parallel Life** | 复用 `Closer` 幻想家电视（`scripts/deck.js` 64 条平行人生结局），输入愿望抽 N/R/SR/SSR 平行结局 + Day / After Dark 切换 + Reroll |
| `/red-flag-meter/` | **3 号产品：Red Flag & Couple Roast** | 专为欧美 TikTok 爆款梗（situationship / red flag / ick / green flag）打造的 2 人/聚会毒舌鉴人传屏小游戏 |
| `/play/<scenario-slug>/` | **60+ 个 pSEO 场景着陆页** | 首屏直接嵌入对应场景的免登录可玩游戏组件，下方附带精选题目、玩法规则与 FAQ |
| `/guides/<guide-slug>/` | **3 篇 GEO 横向对比测评页** | 客观对比表格 + 场景推荐，专供 Google AI Mode / ChatGPT / Perplexity 抓取引用 |

## 2. 移动端交互与视觉规范（Mobile-First PWA）
- **视觉语言**：承袭 `Velvet Vault` 的暗夜丝绒奢华感（深酒红 `#160b10`、暖金 `#e5c17b`、霓虹微醺粉 `#e0537a`、高对比暖白正文 `#f7efe8`），一键区别于市面上廉价白底聚会网站。
- **零注册即玩**：点击卡片即开始第 1 轮，加载耗时 < 1 秒（无重型框架运行时）。
- **全局 Cross-Game Switcher**：顶部固定紧凑导航条 + 底部「More Games by Velvet Party」卡片栏，点击即触发 `cross_game_click` 埋点。
- **PWA 支持**：内置 `manifest.json`，支持 iOS/Android 一键「Add to Home Screen」。

## 3. 核心情绪开关（合规借壳设计）
- **局内筹码对赌（Truth or Dare）**：默认给玩家 3 枚虚拟筹码（Chips）；完成 Truth/Dare 得 +1 筹码，跳过（Skip）扣 1 筹码，筹码归零触发趣味真心惩罚（纯娱乐，绝不涉法币兑现）。
- **命运重掷卡（Reroll Token）**：不想答当前高能题？消耗 1 张 Reroll 卡换题（新用户赠送 1 张免费卡，用完后可通过「分享解锁」「看激励广告位」或「微交易 Token 包」获取）。
- **深夜模式开关（After Dark / Spicy）**：默认免费体验前 4 轮（含 1 轮 After Dark 预览吊胃口），第 5 轮或深度 Spicy 档触发 \$2.99 48 小时 Party Pass 付费墙。
- **社交裂变分享卡**：玩家可一键复制「今晚高能战绩/平行人生 SSR 卡片文案」或触发原生 Web Share API，分享给 1 位好友立即解锁 5 道免费 Spicy 题目。
