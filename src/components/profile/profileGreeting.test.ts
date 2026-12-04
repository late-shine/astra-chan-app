import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGreeting,
  getGreetingPeriod,
  getSkyPhase,
  lastDays,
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

test("greeting copy handles name, no name, streak states and both languages", () => {
  const base = { period: "lateNight" as const, name: "Shine", language: "en" as const, streak: 3, studiedToday: false };
  const en = buildGreeting(base);
  assert.equal(en.parts.join(" "), "Still awake, Shine?");
  assert.match(en.nudge, /3-day streak/);
  assert.equal(en.phrase.jp, "夜更かしですね");

  assert.equal(buildGreeting({ ...base, name: "  " }).parts.join(" "), "Still awake?");
  assert.match(buildGreeting({ ...base, studiedToday: true }).nudge, /already/);
  assert.match(buildGreeting({ ...base, streak: 0, period: "morning" }).nudge, /start a new streak/);

  const ja = buildGreeting({ ...base, language: "ja", period: "evening" });
  assert.equal(ja.parts.join(""), "こんばんは、Shine。");
  assert.equal(ja.parts.length, 2);
});

test("poke lines never repeat back to back", () => {
  for (let prev = 0; prev < POKE_LINES.length; prev++) {
    for (const r of [0, 0.2, 0.5, 0.99]) {
      const { index } = pickPokeLine(prev, () => r);
      assert.notEqual(index, prev);
      assert.ok(index >= 0 && index < POKE_LINES.length);
    }
  }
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
