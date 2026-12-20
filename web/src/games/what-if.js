/**
 * Game 2: What If? Parallel Life Gacha (N/R/SR/SSR + PNG Story Card)
 */
(function initWhatIf() {
  const root = document.getElementById("vp-game-root");
  if (!root || root.dataset.engine !== "what-if") return;

  const data = window.VP_GAME_DATA;
  let afterDark = root.dataset.defaultIntensity === "afterDark";
  let spins = 0;
  let wishInput = data.wishes[0];
  let result = null;

  function spin(wish) {
    const reel = data.reels.find((r) => new RegExp(r.pattern, "i").test(String(wish || ""))) || data.reels[data.reels.length - 1];
    const roll = Math.random();
    const index = roll < 0.30 ? 0 : roll < 0.62 ? 1 : roll < 0.88 ? 2 : 3;
    const [title, story] = (afterDark ? reel.night : reel.day)[index];
    return { rank: data.ranks[index], title, story };
  }

  function render() {
    const ent = window.VPMonetization.loadState();
    const passActive = window.VPMonetization.hasFullPass();

    root.innerHTML = `
      <div class="vp-card vp-game-stage">
        <div class="vp-hud">
          <span>Timeline Spins: <strong>#${spins}</strong></span>
          <span>${passActive ? '<span class="vp-badge">ALL-ACCESS ACTIVE</span>' : `Rerolls: <strong>${ent.rerollTokens}</strong>`}</span>
        </div>

        <div class="vp-pills">
          <button class="vp-pill ${!afterDark ? "active" : ""}" data-ch="day">Daylight Timeline</button>
          <button class="vp-pill ${afterDark ? "active" : ""}" data-ch="night">After Dark Timeline 🔥</button>
        </div>

        <input class="vp-input" id="vp-wish-input" type="text" maxlength="120" value="${wishInput.replace(/"/g, "&quot;")}" placeholder="What if I sent that text?" />

        <div class="vp-pills">
          ${data.wishes.slice(0, 4).map((w) => `<button class="vp-pill" data-preset="${w.replace(/"/g, "&quot;")}">${w}</button>`).join("")}
        </div>

        <div class="vp-prompt-box">
          <div class="vp-prompt-tag">${result ? `RARITY: ${result.rank} · ${result.title}` : "PARALLEL TIMELINE READY"}</div>
          <p class="vp-prompt-text">${result ? result.story : "Type a reckless 'What if...' above and spin your alternate universe ending."}</p>
        </div>

        <div class="vp-actions">
          <button class="vp-btn vp-btn-primary" data-act="spin">Spin Timeline</button>
          <button class="vp-btn vp-btn-gold" data-act="reroll">Reroll for SSR</button>
        </div>
        <div style="margin-top:10px;">
          <button class="vp-btn vp-btn-ghost" data-act="save-card">📸 Save SSR Story Card (PNG)</button>
        </div>
        <button class="vp-link-btn" data-act="unlock">${passActive ? "All-Access Active" : "Unlock After Dark Timelines ($2.99 / 48h)"}</button>
      </div>
    `;

    const inputEl = root.querySelector("#vp-wish-input");
    inputEl.addEventListener("input", () => { wishInput = inputEl.value; });

    root.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wishInput = btn.dataset.preset;
        doSpin();
      });
    });

    root.querySelectorAll("[data-ch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wantNight = btn.dataset.ch === "night";
        if (wantNight && !window.VPMonetization.canAccessSpicy(spins)) {
          window.VPMonetization.openPaywall({
            gameId: "what-if",
            reason: "after_dark_timeline",
            onUnlocked: () => { afterDark = true; doSpin(); }
          });
          return;
        }
        afterDark = wantNight;
        render();
      });
    });

    root.querySelector("[data-act='spin']").addEventListener("click", doSpin);
    root.querySelector("[data-act='reroll']").addEventListener("click", () => {
      if (!window.VPMonetization.consumeReroll()) {
        window.VPMonetization.openPaywall({ gameId: "what-if", reason: "reroll_ssr", onUnlocked: doSpin });
        return;
      }
      doSpin();
    });
    root.querySelector("[data-act='save-card']").addEventListener("click", () => {
      const r = result || spin(wishInput);
      window.VPShareCard?.saveOrShare({
        gameId: "what-if",
        eyebrow: `PARALLEL LIFE · ${r.rank} PULL`,
        headline: r.title,
        subline: r.story.slice(0, 140)
      });
    });
    root.querySelector("[data-act='unlock']").addEventListener("click", () => {
      window.VPMonetization.openPaywall({ gameId: "what-if", reason: "manual_cta", onUnlocked: render });
    });
  }

  function doSpin() {
    if (spins === 0) window.VPTelemetry?.track("game_started", { game_id: "what-if", intensity: afterDark ? "afterDark" : "day" });
    if (afterDark && !window.VPMonetization.canAccessSpicy(spins)) {
      window.VPMonetization.openPaywall({ gameId: "what-if", reason: "after_dark_limit", onUnlocked: doSpin });
      return;
    }
    spins += 1;
    result = spin(wishInput);
    window.VPTelemetry?.track("round_completed", { game_id: "what-if", round_number: spins, rank: result.rank });
    render();
  }

  window.addEventListener("vp:entitlement-change", render);
  render();
})();
