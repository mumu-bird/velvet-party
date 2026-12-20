/**
 * Game 3: Red Flag Meter & Couple Roast (60+ Prompts + PNG Story Card)
 */
(function initRedFlag() {
  const root = document.getElementById("vp-game-root");
  if (!root || root.dataset.engine !== "red-flag-meter") return;

  const data = window.VP_GAME_DATA;
  const defaultMode = root.dataset.defaultMode || "situationship";
  let mode = data.prompts[defaultMode] ? defaultMode : "situationship";
  let round = 0;
  let greenVotes = 0;
  let redVotes = 0;
  let card = null;
  const used = new Set();

  function pick() {
    const list = data.prompts[mode] || data.prompts.situationship;
    let pool = list.map((c, i) => ({ ...c, key: `${mode}:${i}` })).filter((c) => !used.has(c.key));
    if (pool.length === 0) {
      used.clear();
      pool = list.map((c, i) => ({ ...c, key: `${mode}:${i}` }));
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    used.add(chosen.key);
    return chosen;
  }

  function render() {
    const passActive = window.VPMonetization.hasFullPass();
    root.innerHTML = `
      <div class="vp-card vp-game-stage">
        <div class="vp-hud">
          <span>Round <strong>#${round}</strong> · 🟢 ${greenVotes} vs 🚩 ${redVotes}</span>
          <span>${passActive ? '<span class="vp-badge">PARTY PASS ACTIVE</span>' : '<span class="vp-badge">FREE INSTANT PLAY</span>'}</span>
        </div>

        <div class="vp-pills">
          <button class="vp-pill ${mode === "situationship" ? "active" : ""}" data-mode="situationship">Situationship</button>
          <button class="vp-pill ${mode === "coupleRoast" ? "active" : ""}" data-mode="coupleRoast">Couple Roast</button>
          <button class="vp-pill ${mode === "friendGroup" ? "active" : ""}" data-mode="friendGroup">Friend Group Tea</button>
        </div>

        <div class="vp-prompt-box">
          <div class="vp-prompt-tag">VERDICT TIME · ${mode.toUpperCase()}</div>
          <p class="vp-prompt-text">${card.prompt}</p>
          <div class="vp-prompt-sub">${card.roast}</div>
        </div>

        <div class="vp-actions">
          <button class="vp-btn vp-btn-ghost" data-vote="green">🟢 Green Flag</button>
          <button class="vp-btn vp-btn-primary" data-vote="red">🚩 Red Flag</button>
        </div>
        <div style="margin-top:10px;">
          <button class="vp-btn vp-btn-ghost" data-act="save-card">📸 Save Verdict Card (PNG)</button>
        </div>
        <button class="vp-link-btn" data-act="unlock">Unlock Unhinged Spicy Roast Pack ($2.99 / 48h)</button>
      </div>
    `;

    root.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        card = pick();
        render();
      });
    });

    root.querySelectorAll("[data-vote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (round === 0) window.VPTelemetry?.track("game_started", { game_id: "red-flag-meter", intensity: mode });
        if (round >= 5 && !window.VPMonetization.canAccessSpicy(round)) {
          window.VPMonetization.openPaywall({
            gameId: "red-flag-meter",
            reason: "roast_limit",
            onUnlocked: () => advance(btn.dataset.vote)
          });
          return;
        }
        advance(btn.dataset.vote);
      });
    });

    root.querySelector("[data-act='save-card']").addEventListener("click", () => {
      window.VPShareCard?.saveOrShare({
        gameId: "red-flag-meter",
        eyebrow: `RED FLAG METER · 🟢 ${greenVotes} / 🚩 ${redVotes}`,
        headline: card.prompt,
        subline: card.roast
      });
    });

    root.querySelector("[data-act='unlock']").addEventListener("click", () => {
      window.VPMonetization.openPaywall({ gameId: "red-flag-meter", reason: "manual_cta", onUnlocked: render });
    });
  }

  function advance(vote) {
    if (vote === "green") greenVotes += 1;
    else redVotes += 1;
    round += 1;
    card = pick();
    window.VPTelemetry?.track("round_completed", { game_id: "red-flag-meter", round_number: round, vote });
    render();
  }

  window.addEventListener("vp:entitlement-change", render);
  card = pick();
  render();
})();
