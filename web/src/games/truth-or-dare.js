/**
 * Game 1: Velvet Vault — Spicy Truth or Dare (Borrowed & upgraded from Closer 2F)
 * Supports Safe / Flirty / After Dark, Truth vs Dare toggle, Chips betting, Reroll token & 48h Party Pass.
 */
(function initTruthOrDare() {
  const root = document.getElementById("vp-game-root");
  if (!root || root.dataset.engine !== "truth-or-dare") return;

  const data = window.VP_GAME_DATA;
  const defaultIntensity = root.dataset.defaultIntensity || "flirty";
  let intensity = data.decks[defaultIntensity] ? defaultIntensity : "flirty";
  let mode = "truth"; // truth | dare
  let chips = 3;
  let round = 0;
  let currentCard = null;
  const used = new Set();

  function pickCard() {
    const pool = data.decks[intensity] || data.decks.flirty;
    let candidates = pool.map((c, idx) => ({ ...c, key: `${intensity}:${idx}` })).filter((c) => !used.has(c.key));
    if (candidates.length === 0) {
      used.clear();
      candidates = pool.map((c, idx) => ({ ...c, key: `${intensity}:${idx}` }));
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    used.add(chosen.key);
    return chosen;
  }

  function render() {
    const ent = window.VPMonetization.loadState();
    const passActive = window.VPMonetization.hasFullPass();
    const text = currentCard ? (mode === "truth" ? currentCard.q : currentCard.dare) : "Tap Draw Card to start tonight's round.";
    const hint = currentCard ? `Clue: ${currentCard.hint}` : "No login required · Pass one phone around the table";

    root.innerHTML = `
      <div class="vp-card vp-game-stage">
        <div class="vp-hud">
          <span>Round <strong>#${round}</strong> · Chips: <strong>${chips}</strong></span>
          <span>${passActive ? '<span class="vp-badge">PARTY PASS ACTIVE</span>' : `Rerolls: <strong>${ent.rerollTokens}</strong>`}</span>
        </div>

        <div class="vp-pills" role="group" aria-label="Intensity">
          <button class="vp-pill ${intensity === "safe" ? "active" : ""}" data-intensity="safe">Safe</button>
          <button class="vp-pill ${intensity === "flirty" ? "active" : ""}" data-intensity="flirty">Flirty</button>
          <button class="vp-pill ${intensity === "afterDark" ? "active" : ""}" data-intensity="afterDark">After Dark 🔥</button>
        </div>

        <div class="vp-prompt-box">
          <div class="vp-prompt-tag">${mode === "truth" ? "SEALED TRUTH" : "SEALED DARE"} · ${intensity.toUpperCase()}</div>
          <p class="vp-prompt-text">${text}</p>
          <div class="vp-prompt-sub">${hint}</div>
        </div>

        <div class="vp-actions">
          <button class="vp-btn vp-btn-primary" data-act="draw-truth">Draw Truth (+1 Chip)</button>
          <button class="vp-btn vp-btn-gold" data-act="draw-dare">Draw Dare (+1 Chip)</button>
        </div>
        <div class="vp-actions" style="margin-top:10px;">
          <button class="vp-btn vp-btn-ghost" data-act="reroll">Reroll Destiny</button>
          <button class="vp-btn vp-btn-ghost" data-act="skip">Forfeit (-1 Chip)</button>
        </div>
        <button class="vp-link-btn" data-act="unlock">${passActive ? "Share tonight's result with friends" : "Unlock After Dark + Unlimited Rerolls ($2.99 / 48h)"}</button>
      </div>
    `;

    root.querySelectorAll("[data-intensity]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.intensity;
        if (next === "afterDark" && !window.VPMonetization.canAccessSpicy(round)) {
          window.VPMonetization.openPaywall({
            gameId: "truth-or-dare",
            reason: "after_dark_tab",
            onUnlocked: () => { intensity = "afterDark"; nextRound("truth"); }
          });
          return;
        }
        intensity = next;
        render();
      });
    });

    root.querySelector("[data-act='draw-truth']").addEventListener("click", () => nextRound("truth"));
    root.querySelector("[data-act='draw-dare']").addEventListener("click", () => nextRound("dare"));

    root.querySelector("[data-act='reroll']").addEventListener("click", () => {
      if (!window.VPMonetization.consumeReroll()) {
        window.VPMonetization.openPaywall({
          gameId: "truth-or-dare",
          reason: "reroll_empty",
          onUnlocked: () => { currentCard = pickCard(); render(); }
        });
        return;
      }
      currentCard = pickCard();
      render();
    });

    root.querySelector("[data-act='skip']").addEventListener("click", () => {
      chips = Math.max(0, chips - 1);
      if (chips === 0) {
        currentCard = { q: "Chips hit zero! Answer the room's wildest single question to earn 3 fresh chips.", dare: "Chips hit zero! Let the group pick your next Truth.", hint: "Bankrupt penalty" };
        chips = 3;
      } else {
        currentCard = pickCard();
      }
      render();
    });

    root.querySelector("[data-act='unlock']").addEventListener("click", () => {
      window.VPMonetization.openPaywall({ gameId: "truth-or-dare", reason: "manual_cta", onUnlocked: render });
    });
  }

  function nextRound(selectedMode) {
    if (round === 0) {
      window.VPTelemetry?.track("game_started", { game_id: "truth-or-dare", intensity });
    }
    if (intensity === "afterDark" && !window.VPMonetization.canAccessSpicy(round)) {
      window.VPMonetization.openPaywall({
        gameId: "truth-or-dare",
        reason: "after_dark_limit",
        onUnlocked: () => nextRound(selectedMode)
      });
      return;
    }
    mode = selectedMode;
    round += 1;
    chips += 1;
    currentCard = pickCard();
    window.VPTelemetry?.track("round_completed", { game_id: "truth-or-dare", round_number: round, intensity });
    render();
  }

  window.addEventListener("vp:entitlement-change", render);
  currentCard = pickCard();
  render();
})();
