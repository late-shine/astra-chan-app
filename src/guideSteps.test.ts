import assert from "node:assert/strict";
import test from "node:test";
import { TIP_IDS, hasProgress, mergeTips, sanitizeTips } from "./tips";
import {
  CARD_MARGIN,
  CARD_MAX_WIDTH,
  GUIDE_STEPS,
  GUIDE_STEP_COUNT,
  cardWidthFor,
  computePlacement,
  computeScrollTargetTop,
  isBoxVisibleInViewport,
  sameBox,
} from "./guideSteps";

test("TIP_IDS stay stable and grow-only merge/sanitize semantics remain intact", () => {
  assert.deepEqual([...TIP_IDS], ["room", "spell", "bookshelf", "desk", "dock"]);
  assert.equal(GUIDE_STEP_COUNT, 5);

  assert.equal(sanitizeTips(null), undefined);
  assert.equal(sanitizeTips({ seen: { unknown: true, room: false } }), undefined);
  assert.deepEqual(sanitizeTips({ seen: { dock: true, room: true, bogus: true } }), {
    seen: { room: true, dock: true },
  });

  const a = { seen: { room: true } as const };
  const b = { seen: { spell: true } as const, skipped: true as const };
  assert.deepEqual(mergeTips(a, b), mergeTips(b, a));
  assert.deepEqual(mergeTips(a, b), {
    seen: { room: true, spell: true },
    skipped: true,
  });

  assert.equal(hasProgress({ xp: 0, studyDates: [], srsCards: {} }), false);
  assert.equal(hasProgress({ xp: 10 }), true);
  assert.equal(hasProgress({ studyDates: ["2026-12-23"] }), true);
  assert.equal(hasProgress({ srsCards: { hiragana_a: {} } }), true);
});

test("every TIP_ID has complete step metadata with centered welcome and fixed dock", () => {
  for (const id of TIP_IDS) {
    const step = GUIDE_STEPS[id];
    assert.ok(step.target.length > 0, `missing target for ${id}`);
    assert.ok(step.eyebrow.length > 0, `missing eyebrow for ${id}`);
    assert.ok(step.title.length > 0, `missing title for ${id}`);
    assert.ok(step.copy.length > 0, `missing copy for ${id}`);
  }
  assert.equal(GUIDE_STEPS.room.centered, true);
  assert.equal(GUIDE_STEPS.dock.fixed, true);
  assert.equal(GUIDE_STEPS.dock.clearDockOnPhone, true);
  assert.equal(GUIDE_STEPS.spell.centered, undefined);
});

test("sameBox and cardWidthFor respect tolerances and viewport caps", () => {
  assert.equal(sameBox(null, null), true);
  assert.equal(sameBox(null, { top: 0, left: 0, width: 10, height: 10 }), false);
  assert.equal(
    sameBox({ top: 10, left: 20, width: 100, height: 40 }, { top: 10.2, left: 20.1, width: 100, height: 40 }),
    true,
  );
  assert.equal(
    sameBox({ top: 10, left: 20, width: 100, height: 40 }, { top: 12, left: 20, width: 100, height: 40 }),
    false,
  );

  assert.equal(cardWidthFor(390), 390 - CARD_MARGIN * 2);
  assert.equal(cardWidthFor(1280), CARD_MAX_WIDTH);
});

test("isBoxVisibleInViewport hides spotlight when scrolled away", () => {
  assert.equal(isBoxVisibleInViewport({ top: 100, left: 40, width: 200, height: 80 }, 390, 844), true);
  assert.equal(isBoxVisibleInViewport({ top: -150, left: 40, width: 200, height: 80 }, 390, 844), false);
  assert.equal(isBoxVisibleInViewport({ top: 900, left: 40, width: 200, height: 80 }, 390, 844), false);
  assert.equal(isBoxVisibleInViewport({ top: 100, left: 450, width: 120, height: 80 }, 390, 844), false);
});

test("computeScrollTargetTop returns null when clear and clamps otherwise", () => {
  // Mobile: already clear above bottom sheet -> no scroll.
  assert.equal(
    computeScrollTargetTop({ top: 80, left: 16, width: 358, height: 120 }, 0, 800, 900, true, 220),
    null,
  );
  // Mobile: tucked behind bottom sheet -> calm one-shot scroll destination.
  const mobileDest = computeScrollTargetTop({ top: 620, left: 16, width: 358, height: 120 }, 0, 800, 900, true, 220);
  assert.ok(mobileDest !== null && mobileDest > 400 && mobileDest <= 900);

  // Mobile: clamped at maxScrollY near bottom of page.
  assert.equal(
    computeScrollTargetTop({ top: 760, left: 16, width: 358, height: 120 }, 500, 800, 620, true, 220),
    620,
  );

  // Desktop: clear with card room below -> no scroll.
  assert.equal(
    computeScrollTargetTop({ top: 140, left: 100, width: 420, height: 120 }, 0, 900, 800, false),
    null,
  );
  // Desktop: near bottom without card room -> scroll gently to reveal.
  const desktopDest = computeScrollTargetTop({ top: 780, left: 100, width: 420, height: 120 }, 0, 900, 800, false);
  assert.ok(desktopDest !== null && desktopDest > 500 && desktopDest <= 800);

  // Non-scrollable page -> always null.
  assert.equal(
    computeScrollTargetTop({ top: 620, left: 16, width: 358, height: 120 }, 0, 800, 0, true, 220),
    null,
  );
});

test("computePlacement chooses below, above, dock-side, or centered fallback cleanly", () => {
  // Missing target -> centered without ring.
  const missing = computePlacement(null, 180, 1280, 800);
  assert.equal(missing.showRing, false);
  assert.equal(missing.width, CARD_MAX_WIDTH);

  // Target near top on desktop -> card sits below target with ring shown.
  const below = computePlacement({ top: 80, left: 200, width: 320, height: 100 }, 180, 1280, 800);
  assert.equal(below.showRing, true);
  assert.ok(below.top > 180);

  // Fixed dock at bottom-right on desktop -> card sits above it with ring shown.
  const aboveDock = computePlacement({ top: 744, left: 1180, width: 88, height: 44 }, 180, 1280, 800);
  assert.equal(aboveDock.showRing, true);
  assert.ok(aboveDock.top + 180 < 744);
  assert.ok(aboveDock.left + aboveDock.width <= 1280 - CARD_MARGIN);

  // Huge target filling viewport -> centered card with no ring.
  const crowded = computePlacement({ top: 20, left: 20, width: 1240, height: 760 }, 240, 1280, 800);
  assert.equal(crowded.showRing, false);
});
