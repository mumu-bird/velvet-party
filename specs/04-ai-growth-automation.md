# Spec 04: AI 自动化内容工厂与运营工作流套件

## 1. 本地零成本 TikTok / IG 6 页图文轮播工厂 (`slideshow-factory/`)
严格贯彻文档中的「6 页高冲突图文轮播公式」：
- **Slide 1（强冲突 Hook，0 Logo）**：北美真实热梗（*situationship, red flag, unhinged, tea*），例：*"5 questions that will immediately expose your situationship tonight"*。
- **Slide 2–5（4 道高能题目引爆评论区 @ 好友）**：每页展示 1 道来自真实题库的爆款题目，视觉风格模仿暗夜丝绒卡片。
- **Slide 6（软 CTA + 产品界面预览）**：模糊遮罩第 5 道最劲爆的题，引导 *"Play the rest free (no download) — link in bio"*。

### 输出物
运行 `node factory/automation/slideshow-factory/generate_slides.mjs` 后，自动产出：
1. `output/<batch-id>/slide-1.svg` … `slide-6.svg`（1080×1920 竖屏矢量高清图文，可直接渲染转 PNG 或导入 Canva/CapCut）。
2. `output/<batch-id>/preview.html`（一屏预览全部 6 页轮播效果，方便人工 10 秒审核拍板）。
3. `output/<batch-id>/publish-payload.json`（同时兼容 **ReelFarm API / Genviral CLI / Postiz MCP** 的标准发布载荷，含英文 Caption 与 5 个精准 Hashtag，严格遵守 PG-13 社媒红线）。

## 2. n8n 可直接导入工作流 (`n8n-workflows/`)
1. **`reddit-demand-radar.json`**（Reddit / X 精准钓鱼雷达）：
   - 定时触发（每 4 小时）→ HTTP Request 抓取 Reddit JSON API（`r/PartyGames`, `r/LongDistance`, `r/DateNight`, `r/SideProject`）→ 关键词意图过滤（`looking for party game`, `bored with gf`, `drinking game online`, `icebreaker`）→ 调用合规 LLM API（Qwen3 / DeepSeek / OpenAI）起草去广告味的地道英文回复 → 发送 **飞书交互审批卡片**（原帖链接 + 草拟回复 + 一键复制，人工 5 分钟确认发送，0 封号风险）。
2. **`feishu-daily-briefing.json`**（每日 9:00 飞书 14 天赛马红黄绿灯早报）：
   - 每日 09:00 Cron → 并行拉取 PostHog 行为漏斗 API + Paddle 昨日成交订单 API + 社媒追踪表 → 喂给 LLM 按 Spec 02 的 S/A/C 红黄绿灯规则生成诊断 → 推送结构化飞书群早报卡片。

## 3. 独立可运行运维脚本 (`automation/scripts/`)
- **`geo-audit.mjs`**：扫描 `factory/web/dist/` 全部生成页面，校验：
  - JSON-LD `@graph` 语法与必备字段（`Organization`, `SoftwareApplication`, `FAQPage`, `sameAs`）100% 覆盖；
  - `sitemap.xml` 与 `robots.txt` 放行 AI 爬虫（`GPTBot`, `PerplexityBot`, `ClaudeBot`）；
  - 合规红线扫描（确认零禁用模型引用、零法币提现违规词、零 18+ 禁词）。
- **`morning-briefing.mjs`**：可独立执行的 14 天赛马早报生成器，支持读取实时/模拟运营指标 JSON，自动输出 S/A/C 分级结论与飞书 Webhook Card Payload（支持 `--dry-run` 本地验证）。
