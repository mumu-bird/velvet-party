# Spec 02: 四层变现引擎、Paddle 支付适配与 14 天赛马埋点

## 1. 四层变现与防费率侵蚀设计

基于 2026 年 12 月 Paddle Billing (5% + \$0.50) 费率结构，具体 SKU 如下：

| SKU ID | 名称 | 售价 (USD) | 权益说明 | 手续费占比 |
| --- | --- | --- | --- | --- |
| `party_pass_48h` | **Weekend / Party Pass** | \$2.99 | 48 小时解锁当前游戏全部 After Dark / Spicy 题库 + 无限 Reroll（房主 1 人买单，全场共享） | 21.7%（毛利 78.3%） |
| `token_pack_5` | **5x Reroll & Peek Pack** | \$2.99 | 5 枚命运重掷/透视线索筹码（跨局有效，避免 \$0.99 单笔被 \$0.50 吃掉 55% 费率） | 21.7% |
| `order_bump_spicy` | **Checkout Add-on: Secret Pack** | +\$0.99 | 仅在结账 `party_pass_48h` 时以捆绑加购项出现（合单 \$3.98），新增边际手续费仅 5%！ | 5.0%（边际毛利 95%） |
| `studio_all_access_qtr` | **Studio All-Access (Quarter)** | \$9.99 / 季 | 解锁 Velvet Party 旗下全部现有与未来新上线游戏（在结账 \$2.99 时触发「再加 \$7 升级全家桶」加购弹窗） | 10.0%（毛利 90%） |
| `studio_all_access_yr` | **Studio All-Access (Annual)** | \$19.99 / 年 | 全家桶年票，锚定对比季票性价比 | 7.5%（毛利 92.5%） |

### 免费层兜底机制
1. **Share-to-Unlock**：点击分享链接给 1 位好友（调用 `navigator.share` 或一键复制带 `?ref=share` 邀请链接），立即解锁 5 道免费高能题 + 2 次 Reroll。
2. **Rewarded Ad Slot**：提供标准 H5 激励广告位抽象（支持接入 AdSense/AppLovin/Unity Web Ads，测试模式提供 5 秒模拟倒计时），看完换取 1 次 Reroll。

## 2. Paddle Billing Adapter 与本地沙盒模式
- `src/lib/monetization.js` 封装 `CheckoutAdapter`：
  - **生产模式**：检测到 `window.Paddle` 且配置 `paddleClientToken` 时，拉起 Paddle Overlay Checkout，并传递 `customData: { game_id, scenario_slug, anon_id }` 供 Webhook 回传与归因。
  - **沙盒/本地演示模式**：当未配置生产 Token 时，弹出逼真的模拟结账 Modal（含 Order Bump 勾选框 + All-Access 升级弹窗），写入带 TTL 过期时间的本地加密权益凭证，便于完整端到端测试与录屏做短视频素材。

## 3. PostHog 埋点与 14 天赛马指标体系
`src/lib/telemetry.js` 同时支持 **PostHog JS SDK** 上报与 **本地事件账本（localStorage）** 记录，统一上报 7 大核心事件：
1. `page_view` (`game_id`, `scenario_slug`, `utm_source`, `utm_medium`, `utm_campaign`)
2. `game_started` (`game_id`, `intensity`)
3. `round_completed` (`game_id`, `round_number`, `intensity`)
4. `share_triggered` (`game_id`, `channel`)
5. `paywall_viewed` (`game_id`, `trigger_reason`)
6. `checkout_started` / `purchase_completed` (`sku`, `amount_usd`, `order_bump`, `is_upsell`)
7. `cross_game_click` (`from_game`, `to_game`)

### 14 天自动分级规则（供每日飞书早报脚本执行）
- **Day 1–7 达标线**：首局完局率 (`round_completed >= 3 / game_started`) ≥ 45%，或单条社媒自然流 ≥ 5,000 播放。
- **Day 8–14 达标线**：付费转化率 (`purchase_completed / unique_visitors`) ≥ 1.5%，且累计真实订单 ≥ 10 笔。
- **S 级（绿灯）**：同时满足 Day 7 & Day 14 达标线 → 建议开 Spark Ads + 上架 App Store。
- **A 级（黄灯）**：完局率达标但付费 < 1.5%，或社媒难爆但搜索稳定 → 留作 pSEO/GEO 长尾输血。
- **C 级（红灯）**：满 14 天完局率 < 25% 且零付费 → 停止分发，301 重定向至同类 S 级产品。
