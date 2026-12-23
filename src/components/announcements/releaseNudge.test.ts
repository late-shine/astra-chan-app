import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVE_RELEASE_NUDGE,
  DAY_MS,
  createDismissedState,
  createSnoozedState,
  isNudgeEligible,
  nudgeStorageKey,
  parseNudgeState,
  shouldShowReleaseNudge,
  type ReleaseNudgeGates,
} from "./releaseNudge";

const NOW = 1_800_000_000_000;

const baseGates = (overrides: Partial<ReleaseNudgeGates> = {}): ReleaseNudgeGates => ({
  hydrated: true,
  tourDecided: true,
  tourPending: false,
  tourReplay: false,
  tourVisible: false,
  nudgeWaitForNextVisit: false,
  currentScreen: "menu",
  showStudyRoom: true,
  entrancePhase: "idle",
  dockPanel: null,
  showProfilePanel: false,
  isTransitioning: false,
  state: null,
  now: NOW,
  ...overrides,
});

test("parseNudgeState handles valid, corrupt, and unknown shapes safely", () => {
  assert.equal(parseNudgeState(null), null);
  assert.equal(parseNudgeState(""), null);
  assert.equal(parseNudgeState("{bad json"), null);
  assert.equal(parseNudgeState("[]"), null);
  assert.equal(parseNudgeState(JSON.stringify({ status: "other" })), null);
  assert.equal(parseNudgeState(JSON.stringify({ status: "snoozed", until: "later" })), null);
  assert.equal(parseNudgeState(JSON.stringify({ status: "snoozed", until: -5 })), null);
  assert.deepEqual(parseNudgeState(JSON.stringify({ status: "dismissed" })), { status: "dismissed" });
  assert.deepEqual(parseNudgeState(JSON.stringify({ status: "snoozed", until: NOW + 1000 })), {
    status: "snoozed",
    until: NOW + 1000,
  });
});

test("eligibility respects unseen, dismissed, and snoozed expiration", () => {
  assert.equal(isNudgeEligible(null, NOW), true);
  assert.equal(isNudgeEligible(createDismissedState(), NOW + DAY_MS * 365), false);

  const snoozed = createSnoozedState(NOW, DAY_MS);
  assert.equal(isNudgeEligible(snoozed, NOW), false);
  assert.equal(isNudgeEligible(snoozed, NOW + DAY_MS - 1), false);
  assert.equal(isNudgeEligible(snoozed, NOW + DAY_MS), true);
});

test("createSnoozedState falls back to 24h when duration is invalid", () => {
  assert.deepEqual(createSnoozedState(NOW, 0), { status: "snoozed", until: NOW + DAY_MS });
  assert.deepEqual(createSnoozedState(NOW, Number.NaN), { status: "snoozed", until: NOW + DAY_MS });
});

test("shouldShowReleaseNudge allows only calm settled Study Room state", () => {
  assert.equal(shouldShowReleaseNudge(baseGates()), true);

  const blockedCases: Array<[string, Partial<ReleaseNudgeGates>]> = [
    ["not hydrated", { hydrated: false }],
    ["tour undecided", { tourDecided: false }],
    ["tour pending", { tourPending: true }],
    ["tour replay", { tourReplay: true }],
    ["tour visible", { tourVisible: true }],
    ["right after tour in same visit", { nudgeWaitForNextVisit: true }],
    ["other screen", { currentScreen: "listening-room" }],
    ["not in study room hub", { showStudyRoom: false }],
    ["entrance animating", { entrancePhase: "leaving" }],
    ["dock panel open", { dockPanel: "atmosphere" }],
    ["profile popover open", { showProfilePanel: true }],
    ["screen transitioning", { isTransitioning: true }],
    ["dismissed", { state: createDismissedState() }],
    ["snoozed", { state: createSnoozedState(NOW, DAY_MS) }],
  ];

  for (const [label, overrides] of blockedCases) {
    assert.equal(shouldShowReleaseNudge(baseGates(overrides)), false, `expected blocked when ${label}`);
  }
});

test("active announcement config uses stable namespaced storage key", () => {
  assert.equal(ACTIVE_RELEASE_NUDGE.id, "listening-room-v1");
  assert.equal(nudgeStorageKey(ACTIVE_RELEASE_NUDGE.id), "astra_release_nudge_listening-room-v1");
  assert.equal(ACTIVE_RELEASE_NUDGE.snoozeMs, DAY_MS);
});
