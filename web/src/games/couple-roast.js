/**
 * Game 3: Red Flag Meter & Couple Roast (Spec 01)
 * Fast-paced pass-the-phone voting & situationship roast game.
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

  function pick() {
    const list = data.prompts[mode] || data.prompts.situationship;
    return list[Math.floor(Math.random() * list.length)];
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
