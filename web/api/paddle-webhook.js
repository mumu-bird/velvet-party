/**
 * Production Paddle Billing Webhook Endpoint (Vercel Serverless / Node 20+ Edge-Compatible)
 * Verifies Paddle-Signature HMAC-SHA256, logs transaction.completed to PostHog, and alerts Feishu!
 *
 * Required env vars when deployed to Vercel:
 *   PADDLE_WEBHOOK_SECRET   - Webhook endpoint secret from Paddle Dashboard
 *   POSTHOG_API_KEY         - Project API key (optional)
 *   POSTHOG_HOST            - Defaults to https://us.i.posthog.com
 *   FEISHU_WEBHOOK_URL      - Feishu group bot webhook for instant order alerts (optional)
 */
import crypto from "node:crypto";

export function verifyPaddleSignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(";").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );
  if (!parts.ts || !parts.h1) return false;

  // Guard against replay attacks (>5 min skew)
  const ageSec = Math.abs(Math.floor(Date.now() / 1000) - Number(parts.ts));
  if (Number.isNaN(ageSec) || ageSec > 300) return false;

  const signedPayload = `${parts.ts}:${rawBody}`;
  const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(parts.h1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
  const sig = req.headers["paddle-signature"];
  const secret = process.env.PADDLE_WEBHOOK_SECRET || "";

  if (secret && !verifyPaddleSignature(rawBody, sig, secret)) {
    return res.status(401).json({ error: "Invalid Paddle-Signature" });
  }

  const event = typeof req.body === "string" ? JSON.parse(rawBody) : req.body;
  if (event?.event_type !== "transaction.completed") {
    return res.status(200).json({ ok: true, ignored: event?.event_type || "unknown" });
  }

  const data = event.data || {};
  const amountUsd = Number(data.details?.totals?.total || 0) / 100;
  const custom = data.custom_data || {};
  const gameId = custom.game_id || "hub";
  const anonId = custom.anon_id || data.customer_id || "paddle_buyer";
  const sku = data.items?.[0]?.price?.id || "party_pass_48h";

  // 1. Forward server-side revenue event to PostHog (100% ad-blocker-proof attribution)
  if (process.env.POSTHOG_API_KEY) {
    const host = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/+$/, "");
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: process.env.POSTHOG_API_KEY,
        event: "purchase_completed_server",
        distinct_id: anonId,
        properties: {
          transaction_id: data.id,
          game_id: gameId,
          sku,
          amount_usd: amountUsd,
          currency: data.currency_code || "USD"
        }
      })
    }).catch(() => {});
  }

  // 2. Push instant order celebration card to Feishu group
  if (process.env.FEISHU_WEBHOOK_URL) {
    await fetch(process.env.FEISHU_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msg_type: "interactive",
        card: {
          header: {
            title: { tag: "plain_text", content: `💰 新美元订单成交！+$${amountUsd.toFixed(2)} USD` },
            template: "green"
          },
          elements: [
            {
              tag: "markdown",
              content: `**产品**：${gameId}\n**SKU**：\`${sku}\`\n**订单号**：\`${data.id || "n/a"}\`\n**归因访客**：\`${anonId}\``
            }
          ]
        }
      })
    }).catch(() => {});
  }

  return res.status(200).json({ ok: true, transaction_id: data.id, amount_usd: amountUsd });
}
