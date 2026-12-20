/**
 * 1080x1920 Viral PNG Story Card Generator (Client-Side Canvas)
 * Inspired by Closer-Pocket's Constellation Card — lets players save/share tonight's prompt or SSR pull to IG Story / TikTok.
 */
(function initShareCard() {
  function wrapText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      const next = current ? `${current} ${w}` : w;
      if (ctx.measureText(next).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function renderCardCanvas({ eyebrow, headline, subline, footerTag = "velvetparty.app · Instant Play (No Download)" }) {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Deep velvet radial background
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.25, 80, W * 0.5, H * 0.5, H * 0.8);
    grad.addColorStop(0, "#381224");
    grad.addColorStop(0.55, "#190a11");
    grad.addColorStop(1, "#0b0408");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle constellation dots
    ctx.fillStyle = "rgba(229, 193, 123, 0.22)";
    for (let i = 0; i < 42; i += 1) {
      const x = ((i * 239) % (W - 120)) + 60;
      const y = ((i * 419) % (H - 220)) + 110;
      const r = (i % 3) + 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gold-framed card
    const pad = 76;
    const cardY = 250;
    const cardH = 1380;
    ctx.fillStyle = "rgba(25, 11, 18, 0.92)";
    ctx.strokeStyle = "rgba(229, 193, 123, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pad, cardY, W - pad * 2, cardH, 44);
    ctx.fill();
    ctx.stroke();

    // Pill badge
    ctx.fillStyle = "rgba(224, 83, 122, 0.24)";
    ctx.strokeStyle = "#e0537a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 260, cardY + 86, 520, 68, 34);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff8aad";
    ctx.font = "700 28px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(eyebrow || "VELVET PARTY").toUpperCase(), W / 2, cardY + 130);

    // Headline
    ctx.fillStyle = "#f8f0e8";
    ctx.font = "800 66px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    const hLines = wrapText(ctx, headline, W - pad * 2 - 120);
    const hStartY = cardY + 520 - (hLines.length * 86) / 2;
    hLines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, hStartY + idx * 88);
    });

    // Subline
    if (subline) {
      ctx.fillStyle = "#e5c17b";
      ctx.font = "600 38px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
      const sLines = wrapText(ctx, subline, W - pad * 2 - 140);
      const sStartY = hStartY + hLines.length * 88 + 70;
      sLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, sStartY + idx * 54);
      });
    }

    // Bottom brand watermark
    ctx.fillStyle = "#f8f0e8";
    ctx.font = "800 42px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    ctx.fillText("VELVET PARTY", W / 2, cardY + cardH - 130);

    ctx.fillStyle = "#b9a4ae";
    ctx.font = "500 30px -apple-system, BlinkMacSystemFont, Inter, sans-serif";
    ctx.fillText(footerTag, W / 2, cardY + cardH - 76);

    return canvas;
  }

  async function saveOrShare(opts) {
    const canvas = renderCardCanvas(opts);
    const filename = `velvet-party-${opts.gameId || "card"}-${Date.now()}.png`;
    window.VPTelemetry?.track("story_card_exported", { game_id: opts.gameId || "hub" });

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob && navigator.canShare) {
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "Velvet Party",
            text: "Play tonight (no download): " + window.location.href
          });
          return { method: "web-share", filename };
        } catch (_) {
          // fallback to download
        }
      }
    }

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { method: "download", filename, dataUrlLength: url.length };
  }

  window.VPShareCard = { renderCardCanvas, saveOrShare };
})();
