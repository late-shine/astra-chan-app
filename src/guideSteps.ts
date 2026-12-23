/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure data and placement/scroll maths for the Study Room guided tour.
 * No React, no DOM, no storage: GuideTour.tsx measures the page and feeds numbers in here.
 * Step order and persistence ids live in `./tips` (`TIP_IDS`) so cloud sync never breaks.
 */

import { TIP_IDS, type TipId } from "./tips";

export interface GuideStepDef {
  /** The value of the `data-guide` attribute the spotlight ring points at. */
  target: string;
  /** Short whisper label above the title. */
  eyebrow: string;
  /** Editorial step heading. */
  title: string;
  /** Warm, concise one- or two-sentence description. */
  copy: string;
  /** Optional primary CTA label override (defaults to "Next", or "Done" on the final step). */
  nextLabel?: string;
  /** Show as a centered welcome postcard with no spotlight ring and no auto-scroll. */
  centered?: boolean;
  /** Target is `position: fixed` (the dock), so the page is never scrolled to reveal it. */
  fixed?: boolean;
  /** Lift the mobile bottom sheet above the bottom-right launcher row via transform. */
  clearDockOnPhone?: boolean;
}

/** Keyed by tip id, so TypeScript fails if a tip id has no step. Order comes from `TIP_IDS`. */
export const GUIDE_STEPS: Record<TipId, GuideStepDef> = {
  room: {
    target: "room",
    eyebrow: "Astra's Study Room",
    title: "Welcome home",
    copy: "Every corner holds one calm way to learn — kana, kanji, reading, listening, and grammar. Take a quick stroll around whenever you're ready.",
    nextLabel: "Start tour",
    centered: true,
  },
  spell: {
    target: "spell",
    eyebrow: "Daily Rhythm",
    title: "Today's Spell",
    copy: "Your daily session: a few new cards plus anything due, sized so you can actually finish. Tap Begin whenever you feel like starting.",
  },
  bookshelf: {
    target: "bookshelf",
    eyebrow: "Start Learning",
    title: "The Bookshelf",
    copy: "Where hiragana, katakana, kanji, and vocabulary live. If you're just beginning, this is the coziest place to open first.",
  },
  desk: {
    target: "desk",
    eyebrow: "Test Recall",
    title: "The Writing Desk",
    copy: "Quizzes, recall drills, and timed rounds for when you want to see what stuck — with me cheering from the margin.",
  },
  dock: {
    target: "dock",
    eyebrow: "Every Screen",
    title: "Atmosphere & Sound",
    copy: "Music, scenery, lighting, and fonts stay tucked in this corner on every screen. Tune the room to match your mood anytime.",
    fixed: true,
    clearDockOnPhone: true,
  },
};

export const GUIDE_STEP_COUNT = TIP_IDS.length;

/** A measured rectangle in viewport coordinates (what `getBoundingClientRect()` returns). */
export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function sameBox(a: Box | null, b: Box | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

/** Phones and small tablets get a CSS-pinned bottom sheet; wider screens get a floating card. */
export const SMALL_SCREEN_MAX = 640;
/** Space kept between the card and the screen edge. */
export const CARD_MARGIN = 12;
/** Space between the spotlight ring and the floating card. */
export const CARD_GAP = 14;
/** The spotlight ring is drawn this many px outside the target. */
export const RING_PAD = 6;
/** Wide-screen floating card width cap. */
export const CARD_MAX_WIDTH = 368;
/** The dock's closed launcher row height from viewport bottom: 12 px offset + 44 px button. */
export const DOCK_ROW_HEIGHT = 56;
/** Extra vertical lift applied to the mobile bottom sheet when highlighting the dock. */
export const DOCK_SHEET_LIFT = 58;
/** Roughly the height reserved for a floating card above or below a target on desktop. */
const DESKTOP_CARD_ROOM = 216;
/** Minimum top breathing room when revealing a target via one-shot smooth scroll. */
const SCROLL_TOP_PAD = 18;

export interface Placement {
  top: number;
  left: number;
  width: number;
  /** False when no non-overlapping spot exists (or there is no target): centered card, no ring. */
  showRing: boolean;
}

export function cardWidthFor(viewportWidth: number): number {
  return viewportWidth <= SMALL_SCREEN_MAX
    ? Math.max(0, viewportWidth - CARD_MARGIN * 2)
    : Math.min(CARD_MAX_WIDTH, viewportWidth - CARD_MARGIN * 2);
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/**
 * True when any meaningful portion of the target ring overlaps the visible viewport.
 * When false (e.g., the learner manually scrolled far away), the spotlight hides gracefully.
 */
export function isBoxVisibleInViewport(
  box: Box,
  viewportWidth: number,
  viewportHeight: number,
  pad = RING_PAD,
): boolean {
  const top = box.top - pad;
  const bottom = box.top + box.height + pad;
  const left = box.left - pad;
  const right = box.left + box.width + pad;
  return bottom > 8 && top < viewportHeight - 8 && right > 8 && left < viewportWidth - 8;
}

/**
 * Compute a single calm scroll destination (`window.scrollTo({ top })`) to reveal `box`
 * on a step change, or `null` when it is already comfortably clear of the card.
 * Never called on scroll, resize, or mobile address-bar changes.
 */
export function computeScrollTargetTop(
  box: Box,
  scrollY: number,
  viewportHeight: number,
  maxScrollY: number,
  isSmall: boolean,
  sheetReservePx = 228,
): number | null {
  if (viewportHeight <= 0 || maxScrollY <= 0) return null;

  if (isSmall) {
    // Keep the target comfortably inside the upper clear band above the pinned bottom sheet.
    const safeBottom = Math.max(120, viewportHeight - sheetReservePx - CARD_GAP);
    if (box.top >= SCROLL_TOP_PAD && box.top + box.height <= safeBottom) return null;
    const idealTop = clamp(viewportHeight * 0.16, 20, 96);
    const desired = clamp(Math.round(scrollY + box.top - idealTop), 0, Math.round(maxScrollY));
    return Math.abs(desired - scrollY) < 4 ? null : desired;
  }

  // Desktop: leave room below or above the target so the floating card does not cover it.
  const clearInViewport = box.top >= SCROLL_TOP_PAD && box.top + box.height <= viewportHeight - SCROLL_TOP_PAD;
  const hasCardRoom =
    box.top + box.height + DESKTOP_CARD_ROOM <= viewportHeight || box.top >= DESKTOP_CARD_ROOM;
  if (clearInViewport && hasCardRoom) return null;

  const idealTop = clamp(Math.round((viewportHeight - box.height) * 0.24), 28, 128);
  const desired = clamp(Math.round(scrollY + box.top - idealTop), 0, Math.round(maxScrollY));
  return Math.abs(desired - scrollY) < 4 ? null : desired;
}

/**
 * Where the floating desktop card goes (phones use a CSS-pinned fixed bottom sheet instead,
 * so mobile scrolling can never flip or bounce the card).
 * Order of preference on desktop:
 *   1. below the target (aligned to its center, clamped to screen margins)
 *   2. above the target
 *   3. pinned to the right above the dock
 *   4. centered card with no ring if every slot would overlap the target (or target missing)
 */
export function computePlacement(
  box: Box | null,
  cardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  safeTop = 0,
  safeBottom = 0,
): Placement {
  const small = viewportWidth <= SMALL_SCREEN_MAX;
  const width = cardWidthFor(viewportWidth);
  const minTop = CARD_MARGIN + safeTop;
  const maxBottom = viewportHeight - CARD_MARGIN - safeBottom;

  const centered: Placement = {
    top: Math.max(minTop, (viewportHeight - cardHeight) / 2),
    left: Math.max(CARD_MARGIN, (viewportWidth - width) / 2),
    width,
    showRing: false,
  };
  if (!box) return centered;

  const ringTop = box.top - RING_PAD;
  const ringBottom = box.top + box.height + RING_PAD;
  const overlapsTarget = (top: number) => top < ringBottom + 4 && top + cardHeight > ringTop - 4;
  const fits = (top: number) => top >= minTop && top + cardHeight <= maxBottom && !overlapsTarget(top);
  const centerX = box.left + box.width / 2;
  const leftNear = small ? CARD_MARGIN : clamp(centerX - width / 2, CARD_MARGIN, viewportWidth - width - CARD_MARGIN);

  const below = ringBottom + CARD_GAP;
  const above = ringTop - CARD_GAP - cardHeight;
  const sheet = maxBottom - cardHeight;

  const candidates = small
    ? [{ top: sheet, left: leftNear }]
    : [
        { top: below, left: leftNear },
        { top: above, left: leftNear },
        { top: maxBottom - cardHeight - DOCK_ROW_HEIGHT, left: viewportWidth - width - CARD_MARGIN },
      ];

  for (const candidate of candidates) {
    if (fits(candidate.top)) return { top: candidate.top, left: candidate.left, width, showRing: true };
  }
  return centered;
}
