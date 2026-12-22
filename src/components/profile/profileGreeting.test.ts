import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGreeting,
  getGreetingPeriod,
  getPhraseForPeriod,
  getProfileEffectsConfig,
  getSkyPhase,
  lastDays,
  PHRASE_BANKS,
  pickIdleExpression,
  pickPokeLine,
  POKE_LINES,
  rankProgress,
} from "./profileGreeting";

test("every hour maps to a greeting period and a sky phase", () => {
  const expected = (h: number) =>
    h >= 5 && h <= 10 ? "morning" : h <= 16 && h >= 11 ? "afternoon" : h >= 17 && h <= 20 ? "evening" : h >= 21 ? "night" : "lateNight";
  for (let h = 0; h < 24; h++) {
    assert.equal(getGreetingPeriod(h), expected(h), `greeting at ${h}`);
    assert.ok(["dawn", "day", "dusk", "night", "deepNight"].includes(getSkyPhase(h)));
  }
  assert.equal(getGreetingPeriod(24), "lateNight");
  assert.equal(getGreetingPeriod(-1), "night");
});

test("boundaries land where the copy says they do", () => {
  assert.equal(getGreetingPeriod(4), "lateNight");
  assert.equal(getGreetingPeriod(5), "morning");
  assert.equal(getGreetingPeriod(11), "afternoon");
  assert.equal(getGreetingPeriod(17), "evening");
  assert.equal(getGreetingPeriod(21), "night");
  assert.equal(getSkyPhase(7), "dawn");
  assert.equal(getSkyPhase(8), "day");
  assert.equal(getSkyPhase(17), "dusk");
  assert.equal(getSkyPhase(20), "night");
  assert.equal(getSkyPhase(0), "deepNight");
});

test("greeting copy handles name, no name, streak states, variants and both languages", () => {
  const base = { period: "lateNight" as const, name: "Shine", language: "en" as const, streak: 3, studiedToday: false };
  const en = buildGreeting(base);
  assert.equal(en.parts.join(" "), "Still awake, Shine?");
  assert.match(en.nudge, /3-day streak/);
  assert.equal(en.phrase.jp, "夜更かしですね");
  assert.ok(en.whisper.length > 0);

  assert.equal(buildGreeting({ ...base, name: "  " }).parts.join(" "), "Still awake?");
  assert.match(buildGreeting({ ...base, studiedToday: true }).nudge, /already/);
  assert.match(buildGreeting({ ...base, studiedToday: true, period: "afternoon" }).nudge, /already/);
  assert.match(buildGreeting({ ...base, studiedToday: true, period: "morning", accuracyPct: 92 }).nudge, /92%/);
  assert.match(buildGreeting({ ...base, streak: 0, period: "morning" }).nudge, /start a new streak/);
  assert.match(buildGreeting({ ...base, streak: 14, period: "afternoon" }).nudge, /14 days straight/);

  // Variant cycling wraps safely and returns distinct lines
  const alt = buildGreeting({ ...base, variantIndex: 1 });
  assert.notEqual(alt.parts.join(" "), en.parts.join(" "));
  assert.equal(buildGreeting({ ...base, variantIndex: 3 }).parts.join(" "), en.parts.join(" "));

  const ja = buildGreeting({ ...base, language: "ja", period: "evening" });
  assert.equal(ja.parts.join(""), "こんばんは、Shine。");
  assert.equal(ja.parts.length, 2);
});

test("phrase banks wrap safely across every period", () => {
  for (const period of Object.keys(PHRASE_BANKS) as (keyof typeof PHRASE_BANKS)[]) {
    const bank = PHRASE_BANKS[period];
    assert.ok(bank.length >= 3, `${period} has multiple phrases`);
    assert.equal(getPhraseForPeriod(period, 0).jp, bank[0].jp);
    assert.equal(getPhraseForPeriod(period, bank.length).jp, bank[0].jp);
    assert.equal(getPhraseForPeriod(period, -1).jp, bank[bank.length - 1].jp);
  }
});

test("poke lines never repeat back to back and respect rapid escalation", () => {
  for (let prev = 0; prev < POKE_LINES.length; prev++) {
    for (const r of [0, 0.2, 0.5, 0.99]) {
      const { index } = pickPokeLine(prev, () => r);
      assert.notEqual(index, prev);
      assert.ok(index >= 0 && index < POKE_LINES.length);
    }
  }
  const morningPick = pickPokeLine(0, () => 0.99, { period: "morning" });
  assert.ok(!morningPick.line.periods || morningPick.line.periods.includes("morning"));

  const fluster = pickPokeLine(0, () => 0, { period: "morning", rapidCount: 4 });
  assert.equal(fluster.line.expression, "trying");
  assert.equal(fluster.line.mood, "tease");
});

test("idle expression reflects study state and time of day", () => {
  assert.equal(pickIdleExpression({ sky: "day", streak: 2, studiedToday: true }), "pleased");
  assert.equal(pickIdleExpression({ sky: "night", streak: 10, studiedToday: true }), "celebrate");
  assert.equal(pickIdleExpression({ sky: "dawn", streak: 0, studiedToday: false }), "morningTea");
  assert.equal(pickIdleExpression({ sky: "day", period: "morning", streak: 0, studiedToday: false }), "morningTea");
  assert.equal(pickIdleExpression({ sky: "day", period: "afternoon", streak: 0, studiedToday: false }), "welcome");
  assert.equal(pickIdleExpression({ sky: "dusk", streak: 0, studiedToday: false }), "intro");
  assert.equal(pickIdleExpression({ sky: "night", streak: 2, studiedToday: false }), "mirror");
  assert.equal(pickIdleExpression({ sky: "deepNight", streak: 2, studiedToday: false }), "sleepy");
  assert.equal(pickIdleExpression({ sky: "deepNight", streak: 10, studiedToday: true }), "sleepy");
});

test("profile effects config scales cleanly with intensity and reduced motion", () => {
  const low = getProfileEffectsConfig("low", false);
  assert.equal(low.stars, false);
  assert.equal(low.parallax, false);
  assert.equal(low.astrolabe, false);
  assert.equal(low.burstCount, 0);
  assert.equal(low.backdropBlur, false);

  const med = getProfileEffectsConfig("medium", false);
  assert.equal(med.stars, true);
  assert.equal(med.breathing, true);
  assert.equal(med.parallax, false);
  assert.equal(med.astrolabe, false);
  assert.equal(med.burstCount, 6);

  const high = getProfileEffectsConfig("high", false);
  assert.equal(high.parallax, true);
  assert.equal(high.astrolabe, true);
  assert.equal(high.shootingStar, true);
  assert.equal(high.foilSheen, true);
  assert.equal(high.burstCount, 12);

  const reduced = getProfileEffectsConfig("high", true);
  assert.equal(reduced.stars, false);
  assert.equal(reduced.parallax, false);
  assert.equal(reduced.astrolabe, false);
  assert.equal(reduced.burstCount, 0);
});

test("lastDays spans month boundaries and flags studied days", () => {
  const today = new Date(2026, 11, 1); // 1 Dec 2026
  const days = lastDays(new Set(["2026-11-30", "2026-11-28"]), today, 7);
  assert.equal(days.length, 7);
  assert.equal(days[0].iso, "2026-11-25");
  assert.equal(days[6].iso, "2026-12-01");
  assert.equal(days[6].isToday, true);
  assert.deepEqual(days.filter((d) => d.studied).map((d) => d.iso), ["2026-11-28", "2026-11-30"]);
});

test("rankProgress matches the XP thresholds in App.tsx", () => {
  assert.deepEqual(rankProgress(0), { index: 0, next: 100, fraction: 0 });
  assert.equal(rankProgress(99).index, 0);
  assert.equal(rankProgress(100).index, 1);
  assert.equal(rankProgress(200).fraction, 0.5);
  assert.equal(rankProgress(800).index, 3);
  assert.deepEqual(rankProgress(46019), { index: 4, next: null, fraction: 1 });
});
