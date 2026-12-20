/**
 * PostHog + Local 14-Day Kill-or-Scale Telemetry Module (Spec 02)
 * Zero external runtime requirement; sends to PostHog if configured, always logs to local ledger.
 */
(function initTelemetry() {
  const LEDGER_KEY = "vp_telemetry_ledger_v1";
  const ANON_KEY = "vp_anon_id_v1";

  function getAnonId() {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = "vp_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  }

  function getUtmParams() {
    const params = new URLSearchParams(window.location.search);
    return {
      utm_source: params.get("utm_source") || "direct",
      utm_medium: params.get("utm_medium") || "none",
      utm_campaign: params.get("utm_campaign") || "none"
    };
  }

  function track(eventName, props = {}) {
    const payload = {
      event: eventName,
      anon_id: getAnonId(),
      ts: new Date().toISOString(),
      path: window.location.pathname,
      ...getUtmParams(),
      ...props
    };

    try {
      const existing = JSON.parse(localStorage.getItem(LEDGER_KEY) || "[]");
      existing.push(payload);
      localStorage.setItem(LEDGER_KEY, JSON.stringify(existing.slice(-200)));
    } catch (_) {
      // Ignore storage quota errors in private browsing
    }

    if (window.posthog && typeof window.posthog.capture === "function") {
      window.posthog.capture(eventName, payload);
    }
  }

  function bindCrossGameLinks() {
    document.querySelectorAll("[data-cross-game]").forEach((el) => {
      el.addEventListener("click", () => {
        track("cross_game_click", {
          from_game: document.body.dataset.gameId || "hub",
          to_game: el.dataset.crossGame
        });
      });
    });
  }

  window.VPTelemetry = { track, getAnonId };

  document.addEventListener("DOMContentLoaded", () => {
    track("page_view", {
      game_id: document.body.dataset.gameId || "hub",
      scenario_slug: document.body.dataset.scenarioSlug || "root"
    });
    bindCrossGameLinks();
  });
})();
