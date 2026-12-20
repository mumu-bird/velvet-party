/**
 * 4-Tier Monetization Engine: Paddle.js v2 Billing Adapter + Sandbox Fallback + Upsell + Share-to-Unlock
 * Enforces anti-gambling compliance (one-way entertainment tokens only) & fee-protection bundling.
 */
(function initMonetization() {
  const ENTITLEMENT_KEY = "vp_entitlements_v1";
  let paddleInitialized = false;
  let pendingCheckoutCallback = null;

  function getConfig() {
    return window.VP_STUDIO_CONFIG || { paddle: {}, posthog: {} };
  }

  function ensurePaddleInit() {
    const cfg = getConfig().paddle || {};
    if (paddleInitialized || !window.Paddle || !cfg.clientToken) return false;
    if (cfg.environment === "sandbox" && window.Paddle.Environment) {
      window.Paddle.Environment.set("sandbox");
    }
    window.Paddle.Initialize({
      token: cfg.clientToken,
      eventCallback: (ev) => {
        if (ev?.name === "checkout.completed" && pendingCheckoutCallback) {
          const cb = pendingCheckoutCallback;
          pendingCheckoutCallback = null;
          cb(ev.data);
        }
      }
    });
    paddleInitialized = true;
    return true;
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(ENTITLEMENT_KEY) || "{}");
      return {
        allAccessUntil: raw.allAccessUntil || 0,
        partyPassUntil: raw.partyPassUntil || 0,
        rerollTokens: typeof raw.rerollTokens === "number" ? raw.rerollTokens : 2,
        shareUnlocked: Boolean(raw.shareUnlocked),
        bonusDeckUnlocked: Boolean(raw.bonusDeckUnlocked)
      };
    } catch (_) {
      return { allAccessUntil: 0, partyPassUntil: 0, rerollTokens: 2, shareUnlocked: false, bonusDeckUnlocked: false };
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(ENTITLEMENT_KEY, JSON.stringify(state));
    } catch (_) {
      // ignore
    }
    window.dispatchEvent(new CustomEvent("vp:entitlement-change", { detail: state }));
  }

  function hasFullPass() {
    const s = loadState();
    const now = Date.now();
    return s.allAccessUntil > now || s.partyPassUntil > now;
  }

  function canAccessSpicy(roundsPlayed) {
    if (hasFullPass()) return true;
    const s = loadState();
    const freeAllowance = s.shareUnlocked ? 9 : 4;
    return roundsPlayed < freeAllowance;
  }

  function consumeReroll() {
    if (hasFullPass()) return true;
    const s = loadState();
    if (s.rerollTokens <= 0) return false;
    s.rerollTokens -= 1;
    saveState(s);
    return true;
  }

  function grantShareUnlock(gameId) {
    const s = loadState();
    s.shareUnlocked = true;
    s.rerollTokens += 2;
    saveState(s);
    window.VPTelemetry?.track("share_triggered", { game_id: gameId, channel: "share_to_unlock" });
    return s;
  }

  function grantRewardedReroll(gameId) {
    const s = loadState();
    s.rerollTokens += 1;
    saveState(s);
    window.VPTelemetry?.track("rewarded_ad_completed", { game_id: gameId });
    return s;
  }

  function completePurchase({ sku, amount, orderBump = false, isUpsell = false, gameId = "hub" }) {
    const s = loadState();
    const now = Date.now();
    if (sku === "party_pass_48h") {
      s.partyPassUntil = Math.max(s.partyPassUntil, now) + 48 * 3600 * 1000;
      if (orderBump) s.bonusDeckUnlocked = true;
    } else if (sku === "token_pack_5") {
      s.rerollTokens += 5;
    } else if (sku === "studio_all_access_qtr") {
      s.allAccessUntil = Math.max(s.allAccessUntil, now) + 90 * 24 * 3600 * 1000;
      s.bonusDeckUnlocked = true;
    } else if (sku === "studio_all_access_yr") {
      s.allAccessUntil = Math.max(s.allAccessUntil, now) + 365 * 24 * 3600 * 1000;
      s.bonusDeckUnlocked = true;
    }
    saveState(s);
    window.VPTelemetry?.track("purchase_completed", {
      game_id: gameId,
      sku,
      amount_usd: amount,
      order_bump: orderBump,
      is_upsell: isUpsell
    });
    return s;
  }

  function openPaywall({ gameId = "truth-or-dare", reason = "after_dark_limit", onUnlocked = null } = {}) {
    window.VPTelemetry?.track("paywall_viewed", { game_id: gameId, trigger_reason: reason });

    const existing = document.getElementById("vp-paywall-modal");
    if (existing) existing.remove();

    const cfg = getConfig().paddle || {};
    const isLivePaddle = Boolean(cfg.clientToken && cfg.priceIds?.party_pass_48h);

    const modal = document.createElement("div");
    modal.id = "vp-paywall-modal";
    modal.className = "vp-modal-backdrop";
    modal.innerHTML = `
      <div class="vp-modal" role="dialog" aria-modal="true" aria-label="Unlock Velvet Party">
        <button class="vp-modal-close" type="button" aria-label="Close">×</button>
        <div class="vp-eyebrow">NO LOGIN · HOST PAYS ONCE, EVERYONE PLAYS</div>
        <h2>Unlock After Dark Tonight</h2>
        <p class="vp-muted">Skip the app store download. Unlock 100+ spicy prompts & unlimited Rerolls across the room.</p>

        <div class="vp-tier-card vp-tier-featured">
          <div class="vp-tier-head">
            <strong>48h Party Pass</strong>
            <span class="vp-price">$2.99</span>
          </div>
          <p class="vp-small">Full access for 48 hours. One phone, unlimited friends.</p>
          <label class="vp-bump">
            <input type="checkbox" id="vp-order-bump" checked>
            <span><strong>+$0.99 Add-on:</strong> Secret Vault (+24 Unhinged Prompts)</span>
          </label>
          <button class="vp-btn vp-btn-primary" data-buy="party_pass_48h">Unlock Party Pass</button>
        </div>

        <div class="vp-tier-card">
          <div class="vp-tier-head">
            <strong>Studio All-Access (3 Months)</strong>
            <span class="vp-price">$9.99</span>
          </div>
          <p class="vp-small">Unlock ALL Velvet Party games (Truth or Dare, What If?, Red Flag Meter + future drops).</p>
          <button class="vp-btn vp-btn-gold" data-buy="studio_all_access_qtr">Get All-Access ($9.99 / qtr)</button>
        </div>

        <div class="vp-tier-row">
          <button class="vp-btn vp-btn-ghost" data-buy="token_pack_5">5x Reroll Chips · $2.99</button>
          <button class="vp-btn vp-btn-ghost" data-action="share-unlock">Share w/ 1 Friend (+5 Free)</button>
        </div>

        <button class="vp-link-btn" data-action="rewarded-ad">Or watch a 5s sponsor preview for +1 free Reroll</button>
        <div class="vp-tiny">${isLivePaddle ? "Secured by Paddle MoR (global VAT included)." : "Sandbox preview checkout (connect Paddle clientToken in studio.json for live USD billing)."} Digital entertainment pass — no cash value.</div>
      </div>
    `;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector(".vp-modal-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

    modal.querySelectorAll("[data-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sku = btn.dataset.buy;
        const bump = sku === "party_pass_48h" && modal.querySelector("#vp-order-bump")?.checked;
        const basePrice = sku === "studio_all_access_qtr" ? 9.99 : 2.99;
        const amount = Number((basePrice + (bump ? 0.99 : 0)).toFixed(2));
        window.VPTelemetry?.track("checkout_started", { game_id: gameId, sku, amount_usd: amount, order_bump: bump });

        const paddlePriceId = cfg.priceIds?.[sku];
        if (paddlePriceId && ensurePaddleInit()) {
          const items = [{ priceId: paddlePriceId, quantity: 1 }];
          if (bump && cfg.priceIds?.order_bump_spicy) {
            items.push({ priceId: cfg.priceIds.order_bump_spicy, quantity: 1 });
          }
          pendingCheckoutCallback = () => {
            completePurchase({ sku, amount, orderBump: bump, isUpsell: sku === "studio_all_access_qtr", gameId });
            close();
            if (typeof onUnlocked === "function") onUnlocked();
          };
          window.Paddle.Checkout.open({
            items,
            customData: { game_id: gameId, anon_id: window.VPTelemetry?.getAnonId(), sku, order_bump: bump }
          });
          return;
        }

        // Sandbox demo completion + All-Access upsell flow
        completePurchase({ sku, amount, orderBump: bump, isUpsell: sku === "studio_all_access_qtr", gameId });
        if (sku === "party_pass_48h") {
          showAllAccessUpsell(modal, gameId, onUnlocked);
        } else {
          close();
          if (typeof onUnlocked === "function") onUnlocked();
        }
      });
    });

    modal.querySelector("[data-action='share-unlock']").addEventListener("click", async () => {
      const shareUrl = `${window.location.origin}${window.location.pathname}?ref=share`;
      try {
        if (navigator.share) {
          await navigator.share({ title: document.title, text: "Play this spicy party game with me (no download):", url: shareUrl });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareUrl);
        }
      } catch (_) {
        // user dismissed share sheet
      }
      grantShareUnlock(gameId);
      close();
      if (typeof onUnlocked === "function") onUnlocked();
    });

    modal.querySelector("[data-action='rewarded-ad']").addEventListener("click", (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      let left = 5;
      btn.textContent = `Sponsor preview (${left}s)...`;
      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          grantRewardedReroll(gameId);
          close();
          if (typeof onUnlocked === "function") onUnlocked();
        } else {
          btn.textContent = `Sponsor preview (${left}s)...`;
        }
      }, 1000);
    });
  }

  function showAllAccessUpsell(modal, gameId, onUnlocked) {
    modal.querySelector(".vp-modal").innerHTML = `
      <div class="vp-eyebrow">PARTY PASS ACTIVE · ONE-TIME UPGRADE</div>
      <h2>Want ALL Velvet Party Games for +$7?</h2>
      <p class="vp-muted">Upgrade your $2.99 pass to <strong>Studio All-Access (3 Months)</strong> and unlock Truth or Dare, What If? Parallel Life, Red Flag Meter, plus every new drop.</p>
      <button class="vp-btn vp-btn-gold" id="vp-upsell-yes">Upgrade Now (+$7.00 · Save 65%)</button>
      <button class="vp-link-btn" id="vp-upsell-no">No thanks, take me back to my game</button>
    `;
    modal.querySelector("#vp-upsell-yes").addEventListener("click", () => {
      completePurchase({ sku: "studio_all_access_qtr", amount: 7.0, isUpsell: true, gameId });
      modal.remove();
      if (typeof onUnlocked === "function") onUnlocked();
    });
    modal.querySelector("#vp-upsell-no").addEventListener("click", () => {
      modal.remove();
      if (typeof onUnlocked === "function") onUnlocked();
    });
  }

  window.VPMonetization = {
    loadState,
    hasFullPass,
    canAccessSpicy,
    consumeReroll,
    grantShareUnlock,
    openPaywall
  };
})();
