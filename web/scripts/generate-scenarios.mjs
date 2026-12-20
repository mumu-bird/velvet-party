#!/usr/bin/env node
/**
 * Deterministically builds 60 high-intent pSEO scenarios (Spec 03) into data/pseo-scenarios.json
 * 30 Truth or Dare + 15 What If? Parallel Life + 15 Red Flag & Couple Roast
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.resolve(__dirname, "../data/pseo-scenarios.json");

const todAudiences = [
  { key: "couples", label: "Couples", players: "2 Players" },
  { key: "long-distance-couples", label: "Long-Distance Couples", players: "2 Players (FaceTime / Zoom)" },
  { key: "college-party", label: "College House Parties", players: "4–8 Players" },
  { key: "best-friends", label: "Best Friends", players: "2–6 Players" },
  { key: "first-date", label: "First Dates", players: "2 Players" },
  { key: "girls-night", label: "Girls' Night In", players: "3–8 Players" },
  { key: "double-date", label: "Double Dates", players: "4 Players" },
  { key: "sleepover", label: "Late-Night Sleepovers", players: "3–6 Players" },
  { key: "road-trip", label: "Road Trips", players: "2–5 Players" },
  { key: "bachelorette", label: "Bachelorette Parties", players: "4–10 Players" }
];

const todVibes = [
  { key: "clean", label: "Clean & Funny", defaultIntensity: "safe" },
  { key: "flirty", label: "Flirty & Playful", defaultIntensity: "flirty" },
  { key: "spicy", label: "Spicy After Dark", defaultIntensity: "afterDark" }
];

const scenarios = [];

// 10 * 3 = 30 Truth or Dare scenarios
for (const aud of todAudiences) {
  for (const vibe of todVibes) {
    const slug = `${vibe.key}-truth-or-dare-for-${aud.key}`;
    scenarios.push({
      slug,
      gameId: "truth-or-dare",
      defaultIntensity: vibe.defaultIntensity,
      audience: aud.label,
      vibe: vibe.label,
      players: aud.players,
      title: `${vibe.label} Truth or Dare for ${aud.label} (Play Free Online)`,
      h1: `${vibe.label} Truth or Dare for ${aud.label}`,
      description: `Play ${vibe.label.toLowerCase()} Truth or Dare for ${aud.label.toLowerCase()} right in your mobile browser. No app download, no login—just pass one phone and draw sealed cards.`,
      faqs: [
        {
          q: `How do you play ${vibe.label.toLowerCase()} Truth or Dare for ${aud.label.toLowerCase()} online?`,
          a: `Open Velvet Party on one phone, pick the ${vibe.label} deck, and pass the screen around (${aud.players}). Each player draws a sealed Truth or Dare, earns chips for completing prompts, or spends a Reroll chip to skip.`
        },
        {
          q: `Do we need to download an app or create an account?`,
          a: `No. Velvet Party is a mobile-first web game with zero download and zero login required. One host can optionally unlock the 48-hour After Dark Party Pass ($2.99) for the whole room.`
        },
        {
          q: `Is this game suitable for ${aud.label.toLowerCase()}?`,
          a: `Yes—this deck is specifically tuned for ${aud.label.toLowerCase()} (${aud.players}) with ${vibe.label.toLowerCase()} tension while staying fun and consensual.`
        }
      ]
    });
  }
}

// 15 What If? Parallel Life scenarios
const whatIfThemes = [
  { slug: "what-if-i-texted-my-ex-generator", label: "Texting Your Ex", ch: "afterDark", prompt: "What if I sent that 2 AM text to my ex?" },
  { slug: "what-if-crush-confession-game", label: "Confessing to Your Crush", ch: "afterDark", prompt: "What if I finally confessed to my crush tonight?" },
  { slug: "what-if-situationship-ending-generator", label: "Situationship Plot Twist", ch: "afterDark", prompt: "What if my situationship actually caught feelings?" },
  { slug: "what-if-elevator-kiss-story-game", label: "Midnight Elevator Moment", ch: "afterDark", prompt: "What if we kissed in the elevator?" },
  { slug: "what-if-i-quit-my-job-monday", label: "Quitting Your Job on Monday", ch: "day", prompt: "What if I quit my job on Monday morning?" },
  { slug: "what-if-i-moved-to-paris-alone", label: "Moving Abroad Overnight", ch: "day", prompt: "What if I booked a one-way flight to Paris?" },
  { slug: "what-if-bar-by-the-sea-story", label: "Opening a Bar by the Sea", ch: "afterDark", prompt: "What if I opened a late-night cocktail bar by the sea?" },
  { slug: "what-if-couples-alternate-timeline", label: "Couples Alternate Timeline", ch: "afterDark", prompt: "What if we had met five years earlier?" },
  { slug: "what-if-late-night-thoughts-game", label: "3 AM Overthinking Gacha", ch: "afterDark", prompt: "What if I didn't play it safe tonight?" },
  { slug: "what-if-office-rival-romance-game", label: "Office Rival Plot Twist", ch: "afterDark", prompt: "What if my office rival asked me to dinner?" },
  { slug: "what-if-reunion-in-the-rain-game", label: "Rainy Reunion Story", ch: "afterDark", prompt: "What if we ran into each other in the rain?" },
  { slug: "what-if-winning-the-lottery-story", label: "Sudden Windfall Fantasy", ch: "day", prompt: "What if I woke up with ten million dollars?" },
  { slug: "what-if-viral-overnight-story", label: "Going Viral Overnight", ch: "day", prompt: "What if my random song went viral overnight?" },
  { slug: "what-if-long-distance-visit-surprise", label: "Long-Distance Surprise Visit", ch: "afterDark", prompt: "What if I showed up at their door tonight?" },
  { slug: "what-if-parallel-life-card-draw", label: "Parallel Life SSR Card Draw", ch: "day", prompt: "What if I said yes to the wildest invitation?" }
];

for (const t of whatIfThemes) {
  scenarios.push({
    slug: t.slug,
    gameId: "what-if",
    defaultIntensity: t.ch,
    audience: t.label,
    vibe: t.ch === "afterDark" ? "After Dark" : "Daylight",
    players: "1–4 Players",
    title: `What If? ${t.label} — Parallel Life Story Gacha (Free Online)`,
    h1: `What If? ${t.label}`,
    description: `Spin N, R, SR, and SSR alternate-timeline endings for "${t.prompt}". Instant browser story gacha with Daylight and After Dark channels—no download needed.`,
    faqs: [
      {
        q: `How does the What If? ${t.label} parallel life generator work?`,
        a: `Type your reckless 'What if...' prompt (like "${t.prompt}"), choose Daylight or After Dark mode, and spin for a rare N, R, SR, or SSR alternate-timeline ending.`
      },
      {
        q: `Can couples or friends play What If? together?`,
        a: `Yes! Take turns typing secret 'What if...' scenarios on one phone and reacting to the SSR endings together.`
      },
      {
        q: `Is What If? Parallel Life free to play?`,
        a: `Yes, you can spin immediately in your browser with no login. Optional Reroll chips and the $2.99 48-hour Party Pass unlock unlimited After Dark spins.`
      }
    ]
  });
}

// 15 Red Flag & Couple Roast scenarios
const roastThemes = [
  { slug: "situationship-red-flag-test-online", label: "Situationship Red Flag Test", mode: "situationship", players: "2–6 Players" },
  { slug: "dating-app-red-flag-game", label: "Dating App Red Flag Game", mode: "situationship", players: "2–8 Players" },
  { slug: "first-date-red-flag-or-green-flag", label: "First Date Red Flag vs Green Flag", mode: "situationship", players: "2 Players" },
  { slug: "texting-habits-red-flag-meter", label: "Texting Habits Red Flag Meter", mode: "situationship", players: "2–8 Players" },
  { slug: "unhinged-situationship-party-game", label: "Unhinged Situationship Party Game", mode: "situationship", players: "3–8 Players" },
  { slug: "couple-roast-who-is-most-likely", label: "Couple Roast: Who's Most Likely To", mode: "coupleRoast", players: "2 Players" },
  { slug: "funny-couples-argument-game", label: "Funny Couples Debate Game", mode: "coupleRoast", players: "2 Players" },
  { slug: "long-distance-couple-roast-game", label: "Long-Distance Couple Roast", mode: "coupleRoast", players: "2 Players (Video Call)" },
  { slug: "date-night-red-flag-card-game", label: "Date Night Red Flag Card Game", mode: "coupleRoast", players: "2 Players" },
  { slug: "anniversary-roast-questions-game", label: "Anniversary Couple Roast Game", mode: "coupleRoast", players: "2 Players" },
  { slug: "best-friend-group-roast-game", label: "Best Friend Group Roast Game", mode: "friendGroup", players: "3–8 Players" },
  { slug: "college-pregame-red-flag-game", label: "College Pregame Red Flag Game", mode: "friendGroup", players: "4–10 Players" },
  { slug: "girls-night-tea-spilling-game", label: "Girls' Night Tea-Spilling Game", mode: "friendGroup", players: "3–8 Players" },
  { slug: "house-party-point-on-three-game", label: "House Party 'Point on 3' Roast", mode: "friendGroup", players: "4–10 Players" },
  { slug: "bachelorette-red-flag-party-game", label: "Bachelorette Red Flag Party Game", mode: "friendGroup", players: "4–10 Players" }
];

for (const r of roastThemes) {
  scenarios.push({
    slug: r.slug,
    gameId: "red-flag-meter",
    defaultMode: r.mode,
    audience: r.label,
    vibe: "Funny & Spicy",
    players: r.players,
    title: `${r.label} — Free Online Party Game (No Download)`,
    h1: r.label,
    description: `Play ${r.label} online with ${r.players.toLowerCase()}. Vote Green Flag vs. Red Flag, roast your situationship, and spill harmless tea—zero app download required.`,
    faqs: [
      {
        q: `How do you play ${r.label} online?`,
        a: `Read each prompt out loud, count to three, and vote Green Flag or Red Flag (or point to the guiltiest person in the room). Works instantly on one phone for ${r.players}.`
      },
      {
        q: `Is ${r.label} good for breaking the ice at a party?`,
        a: `Yes—short, relatable dating and friend-group prompts spark instant debates and laughs within 30 seconds.`
      },
      {
        q: `How do we unlock more spicy roast cards?`,
        a: `Share with 1 friend to unlock 5 extra prompts free, or grab the $2.99 48-hour Party Pass (or $9.99 Studio All-Access) for unlimited rounds.`
      }
    ]
  });
}

fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), count: scenarios.length, scenarios }, null, 2));
console.log(`Generated ${scenarios.length} pSEO scenarios -> ${outPath}`);
