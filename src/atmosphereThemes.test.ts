import test from "node:test";
import assert from "node:assert/strict";
import { THEME_IDS } from "./themeIds";
import {
  THEME_PARTICLE_PALETTES,
  computeDepthScale,
  edgeFadeAlpha,
  getThemeParticlePalette,
  normalizeDeltaFrames,
  resolveEffectiveParticles,
} from "./atmosphereThemes";

test("every app theme has a complete particle palette", () => {
  for (const id of THEME_IDS) {
    const palette = THEME_PARTICLE_PALETTES[id];
    assert.ok(palette, `missing palette for ${id}`);
    assert.equal(palette.id, id);
    assert.ok(palette.snow.length >= 3);
    assert.ok(palette.petals.length >= 3);
    assert.ok(palette.sparkles.length >= 3);
    assert.ok(palette.runes.length >= 3);
    assert.ok(palette.rainPrimary.startsWith("rgba("));
    assert.ok(palette.rainSecondary.startsWith("rgba("));
    assert.ok(palette.rainHighlight.startsWith("rgba("));
    assert.ok(palette.petalStyle === "sakura" || palette.petalStyle === "maple");
  }
  assert.equal(THEME_PARTICLE_PALETTES["dark-maple"].petalStyle, "maple");
  assert.equal(THEME_PARTICLE_PALETTES["dark-cosmic"].petalStyle, "sakura");
});

test("getThemeParticlePalette falls back gracefully for unknown themes", () => {
  const fallback = getThemeParticlePalette("unknown-theme");
  assert.equal(fallback.id, "dark-cosmic");
  assert.equal(getThemeParticlePalette("dark").id, "dark-cosmic");
});

test("resolveEffectiveParticles maps auto, both, none, and explicit modes", () => {
  assert.deepEqual(resolveEffectiveParticles("auto", 0), {
    runLetters: false,
    runRain: false,
    runSnow: true,
    runSakura: false,
    runSparkles: false,
    primaryEffect: "snow",
  });
  assert.deepEqual(resolveEffectiveParticles("auto", 1), {
    runLetters: false,
    runRain: false,
    runSnow: false,
    runSakura: true,
    runSparkles: false,
    primaryEffect: "sakura",
  });
  assert.deepEqual(resolveEffectiveParticles("both", 2), {
    runLetters: true,
    runRain: false,
    runSnow: false,
    runSakura: false,
    runSparkles: true,
    primaryEffect: "sparkles",
  });
  assert.deepEqual(resolveEffectiveParticles("none", 3), {
    runLetters: false,
    runRain: false,
    runSnow: false,
    runSakura: false,
    runSparkles: false,
    primaryEffect: "none",
  });
  assert.equal(resolveEffectiveParticles("letters", 0).runLetters, true);
});

test("edgeFadeAlpha smoothly fades near edges and stays bounded", () => {
  assert.equal(edgeFadeAlpha(-10, 900, 80), 0);
  assert.equal(edgeFadeAlpha(0, 900, 80), 0);
  assert.equal(edgeFadeAlpha(40, 900, 80), 0.5);
  assert.equal(edgeFadeAlpha(450, 900, 80), 1);
  assert.equal(edgeFadeAlpha(860, 900, 80), 0.5);
  assert.equal(edgeFadeAlpha(900, 900, 80), 0);
});

test("normalizeDeltaFrames clamps frame spikes and slows down for reduced motion", () => {
  const sixtyHz = normalizeDeltaFrames(1000 / 60, false);
  assert.ok(Math.abs(sixtyHz - 1) < 0.001);
  assert.equal(normalizeDeltaFrames(5000, false), 3);
  assert.equal(normalizeDeltaFrames(1000 / 60, true), 0.25);
  assert.equal(normalizeDeltaFrames(-5, false), 1);
});

test("computeDepthScale scales monotonically within expected bounds", () => {
  assert.ok(computeDepthScale(0.35) < computeDepthScale(1));
  assert.ok(computeDepthScale(0) >= 0.5);
  assert.ok(computeDepthScale(2) <= 1.2);
});
