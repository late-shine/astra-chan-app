/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Study Room guided tour — A + C hybrid ("Celestial Field Guide" x "Observatory Postcard").
 *
 * - Rendered by App.tsx at root level, OUTSIDE <main>, so screen flips never trap it.
 * - Presentational: App owns `enabled` and every stored write (`onMarkSeen`, `onSkipAll`).
 * - Step 1 (`room`) opens as a serene centered Welcome Postcard with Astra's waving AFK-return portrait
 *   — no sudden ring or scroll jump on first load.
 * - Steps 2-5 glide into spotlight callouts with a 4-quad GPU cutout dim (no 100vmax box-shadow),
 *   a CSS-pinned bottom sheet on phones (zero mid-scroll bouncing), and a one-shot smooth scroll on step change.
 * - Pressing Back on a live tour steps backward visually without un-marking grow-only `stats.tips`.
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import astraWavingImg from "../assets/images/astra-excited.webp";
import { TIP_IDS, type TipId } from "../tips";
import {
  GUIDE_STEPS,
  GUIDE_STEP_COUNT,
  RING_PAD,
  SMALL_SCREEN_MAX,
  computePlacement,
  computeScrollTargetTop,
  isBoxVisibleInViewport,
  type Box,
} from "../guideSteps";
import "./guide-tour.css";

export type GuideFxIntensity = "low" | "medium" | "high";
type PanelGlassMode = "clear" | "frosted";

export interface GuideTourProps {
  /** App's gate: hydrated, on the Study Room, no modal, dock closed. */
  enabled: boolean;
  /** A Replay run: local step counter, never writes to stats. */
  replay: boolean;
  /** `stats.tips.seen`. Ignored while replaying. */
  seen: Record<string, true> | undefined;
  /** True while a screen transition is animating. Overlay hides and pauses measurement. */
  isTransitioning: boolean;
  /** Ties breathing glow and subtle foil sheen to the app's FX intensity setting. */
  bgIntensity?: GuideFxIntensity;
  /** Next on an unseen step during a real run. */
  onMarkSeen: (id: TipId) => void;
  /** Skip all or Escape on a real run. */
  onSkipAll: () => void;
  /** Skip all, Escape, or Done during a Replay. */
  onReplayDone: () => void;
}

/** Gentle pause on initial live load so the Study Room settles before the Welcome Postcard fades in. */
const INITIAL_LIVE_DELAY_MS = 180;
/** How long to wait for a missing target before falling back to a centered card with no ring. */
const TARGET_WAIT_MS = 550;
/** Mobile sheet reserve height used only for the one-shot scroll reveal on step change. */
const DEFAULT_SHEET_RESERVE = 210;
/** Panel glass preference key shared with the Profile screen. */
const PANEL_GLASS_KEY = "astra_profile_panel_glass";

const readPanelGlass = (): PanelGlassMode => {
  try {
    const saved = localStorage.getItem(PANEL_GLASS_KEY);
    if (saved === "clear" || saved === "frosted") return saved;
  } catch {
    /* localStorage can be unavailable in restricted contexts */
  }
  return "clear";
};

const readViewport = () => {
  const root = document.documentElement;
  return {
    w: root.clientWidth || window.innerWidth,
    h: root.clientHeight || window.innerHeight,
  };
};

const readIsSmall = () => {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(`(max-width: ${SMALL_SCREEN_MAX}px)`).matches;
  }
  return readViewport().w <= SMALL_SCREEN_MAX;
};

const findTarget = (name: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-guide="${name}"]`);

const readBox = (el: Element | null): Box | null => {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  const style = window.getComputedStyle(el);
  if (style.visibility === "hidden" || style.display === "none") return null;
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** Small 5-star constellation showing progress without raw "Step N of 5" chrome. */
function ConstellationProgress({ activeIndex }: { activeIndex: number }) {
  return (
    <div className="gt-constellation" aria-hidden="true">
      {TIP_IDS.map((id, i) => (
        <React.Fragment key={id}>
          {i > 0 && <span className={`gt-star-link${i <= activeIndex ? " is-done" : ""}`} />}
          <span
            className={`gt-star-node${i < activeIndex ? " is-done" : i === activeIndex ? " is-current" : ""}`}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

export default function GuideTour({
  enabled,
  replay,
  seen,
  isTransitioning,
  bgIntensity = "medium",
  onMarkSeen,
  onSkipAll,
  onReplayDone,
}: GuideTourProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const effectiveFx: GuideFxIntensity = reduceMotion ? "low" : bgIntensity;

  // Step cursor: Replay owns its own counter; live runs resume at `firstUnseen` and allow local Back browsing.
  const [replayIndex, setReplayIndex] = useState(0);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const firstUnseen = TIP_IDS.findIndex((id) => !(seen && seen[id] === true));
  const activeIndex = replay ? replayIndex : reviewIndex !== null ? reviewIndex : firstUnseen;
  const currentId: TipId | null = activeIndex >= 0 && activeIndex < TIP_IDS.length ? TIP_IDS[activeIndex] : null;
  const active = enabled && currentId !== null;
  const step = currentId ? GUIDE_STEPS[currentId] : null;

  const [isSmall, setIsSmall] = useState(readIsSmall);
  const [panelGlass, setPanelGlass] = useState<PanelGlassMode>(readPanelGlass);
  const [hasEntered, setHasEntered] = useState(false);
  /** True once a non-centered step finished checking for its target (found, or timed out to centered fallback). */
  const [targetState, setTargetState] = useState<{ id: TipId; mode: "spotlight" | "missing" } | null>(null);
  const [spotlightVisible, setSpotlightVisible] = useState(false);
  const [insets, setInsets] = useState({ top: 0, bottom: 0 });

  // Refs for direct GPU transform updates — zero React re-renders during scroll!
  const cardLayerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const quadLayerRef = useRef<HTMLDivElement | null>(null);
  const quadTopRef = useRef<HTMLDivElement | null>(null);
  const quadBottomRef = useRef<HTMLDivElement | null>(null);
  const quadLeftRef = useRef<HTMLDivElement | null>(null);
  const quadRightRef = useRef<HTMLDivElement | null>(null);
  const ringWrapRef = useRef<HTMLDivElement | null>(null);

  const paintedRef = useRef<TipId | null>(null);
  const actedRef = useRef<TipId | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const visibleSpotlightRef = useRef(false);
  const callbacksRef = useRef({ replay, onSkipAll, onReplayDone });
  callbacksRef.current = { replay, onSkipAll, onReplayDone };
  const layoutModeRef = useRef<"center" | "sheet" | "floating">("center");
  const insetsRef = useRef(insets);
  insetsRef.current = insets;

  const stepReady =
    active &&
    !isTransitioning &&
    currentId !== null &&
    (step?.centered === true || (targetState !== null && targetState.id === currentId));
  const layout: "center" | "sheet" | "floating" =
    !step || step.centered || (targetState?.id === currentId && targetState.mode === "missing")
      ? "center"
      : isSmall
        ? "sheet"
        : "floating";
  layoutModeRef.current = layout;

  const cardShown = active && !isTransitioning && hasEntered && stepReady;

  // Keep media query and panel glass preference synced.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(`(max-width: ${SMALL_SCREEN_MAX}px)`);
    const update = () => setIsSmall(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  useEffect(() => {
    if (!active) return;
    setPanelGlass(readPanelGlass());
    const onStorage = (event: StorageEvent) => {
      if (event.key === PANEL_GLASS_KEY) setPanelGlass(readPanelGlass());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [active]);

  // Read safe-area insets cleanly from hidden probe.
  useLayoutEffect(() => {
    if (!active) return;
    const el = probeRef.current;
    if (!el) return;
    const style = window.getComputedStyle(el);
    const top = parseFloat(style.paddingTop) || 0;
    const bottom = parseFloat(style.paddingBottom) || 0;
    setInsets((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, [active, isSmall]);

  // Reset transient state when the tour hides/finishes.
  useEffect(() => {
    if (!active) {
      setHasEntered(false);
      setTargetState(null);
      setSpotlightVisible(false);
      visibleSpotlightRef.current = false;
      paintedRef.current = null;
      actedRef.current = null;
      lastSizeRef.current = { w: 0, h: 0 };
      if (!replay) setReviewIndex(null);
    }
  }, [active, replay]);

  // Calm entrance gate: gentle settle delay on first live load; snappy on Replay.
  useEffect(() => {
    if (!active || isTransitioning) {
      setHasEntered(false);
      return;
    }
    if (replay || reduceMotion) {
      setHasEntered(true);
      return;
    }
    const timer = window.setTimeout(() => setHasEntered(true), INITIAL_LIVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [active, isTransitioning, replay, reduceMotion]);

  // Direct DOM updater for the 4 cutout quads, rounded ring frame, and desktop floating card transform.
  const applyGeometry = useCallback((id: TipId) => {
    const def = GUIDE_STEPS[id];
    const mode = layoutModeRef.current;
    if (def.centered || mode === "center") return;

    const targetBox = readBox(findTarget(def.target));
    const vp = readViewport();
    const boxVisible = targetBox !== null && isBoxVisibleInViewport(targetBox, vp.w, vp.h, RING_PAD);

    let visible = boxVisible;
    if (mode === "floating" && cardLayerRef.current && cardRef.current) {
      const cardH = cardRef.current.offsetHeight || 190;
      const placement = computePlacement(
        boxVisible ? targetBox : null,
        cardH,
        vp.w,
        vp.h,
        insetsRef.current.top,
        insetsRef.current.bottom,
      );
      visible = boxVisible && placement.showRing;
      cardLayerRef.current.style.transform = `translate3d(${Math.round(placement.left)}px, ${Math.round(placement.top)}px, 0)`;
    }

    if (visible !== visibleSpotlightRef.current) {
      visibleSpotlightRef.current = visible;
      setSpotlightVisible(visible);
    }

    if (visible && targetBox) {
      const x1 = clamp(Math.round(targetBox.left - RING_PAD), 0, vp.w);
      const y1 = clamp(Math.round(targetBox.top - RING_PAD), 0, vp.h);
      const x2 = clamp(Math.round(targetBox.left + targetBox.width + RING_PAD), 0, vp.w);
      const y2 = clamp(Math.round(targetBox.top + targetBox.height + RING_PAD), 0, vp.h);
      const cw = Math.max(0, x2 - x1);
      const ch = Math.max(0, y2 - y1);

      if (quadTopRef.current) {
        quadTopRef.current.style.transform = `translate3d(0, 0, 0) scaleY(${y1})`;
      }
      if (quadBottomRef.current) {
        quadBottomRef.current.style.transform = `translate3d(0, ${y2}px, 0) scaleY(${Math.max(0, vp.h - y2)})`;
      }
      if (quadLeftRef.current) {
        quadLeftRef.current.style.transform = `translate3d(0, ${y1}px, 0) scale3d(${x1}, ${ch}, 1)`;
      }
      if (quadRightRef.current) {
        quadRightRef.current.style.transform = `translate3d(${x2}px, ${y1}px, 0) scale3d(${Math.max(0, vp.w - x2)}, ${ch}, 1)`;
      }
      if (ringWrapRef.current) {
        ringWrapRef.current.style.transform = `translate3d(${x1}px, ${y1}px, 0)`;
        if (lastSizeRef.current.w !== cw || lastSizeRef.current.h !== ch) {
          lastSizeRef.current = { w: cw, h: ch };
          ringWrapRef.current.style.width = `${cw}px`;
          ringWrapRef.current.style.height = `${ch}px`;
        }
      }
    }
  }, []);

  // Step activation: resolve target and run ONE calm smooth scroll if needed (never on resize or scroll!).
  useEffect(() => {
    if (!active || isTransitioning || currentId === null) return;
    const def = GUIDE_STEPS[currentId];
    if (def.centered) {
      setSpotlightVisible(false);
      visibleSpotlightRef.current = false;
      setTargetState({ id: currentId, mode: "spotlight" });
      return;
    }

    let cancelled = false;
    let raf = 0;
    const started = performance.now();

    const probe = () => {
      if (cancelled) return;
      const el = findTarget(def.target);
      const box = readBox(el);
      if (el && box) {
        setTargetState({ id: currentId, mode: "spotlight" });
        // One-shot calm scroll ONLY for non-fixed steps on step entry.
        if (!def.fixed) {
          const vp = readViewport();
          const maxScrollY = Math.max(0, document.documentElement.scrollHeight - vp.h);
          const smallNow = readIsSmall();
          const sheetReserve =
            smallNow && cardRef.current && cardRef.current.offsetHeight > 40
              ? cardRef.current.offsetHeight + 24
              : DEFAULT_SHEET_RESERVE;
          const dest = computeScrollTargetTop(box, window.scrollY, vp.h, maxScrollY, smallNow, sheetReserve);
          if (dest !== null) {
            window.scrollTo({ top: dest, behavior: reduceMotion ? "auto" : "smooth" });
          }
        }
        return;
      }

      if (performance.now() - started >= TARGET_WAIT_MS) {
        setSpotlightVisible(false);
        visibleSpotlightRef.current = false;
        setTargetState({ id: currentId, mode: "missing" });
        return;
      }
      raf = window.requestAnimationFrame(probe);
    };

    // Hide previous spotlight briefly while resolving the new target so it glides cleanly instead of warping.
    setSpotlightVisible(false);
    visibleSpotlightRef.current = false;
    raf = window.requestAnimationFrame(probe);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [active, isTransitioning, currentId, reduceMotion]);

  // Measure and place right before paint on spotlight entry or layout switch.
  useLayoutEffect(() => {
    if (!active || isTransitioning || currentId === null || !stepReady) return;
    if (layout === "sheet" && cardLayerRef.current) {
      // Clear any desktop inline transform when switching down to mobile sheet.
      cardLayerRef.current.style.transform = "";
    }
    if (layout === "center" && cardLayerRef.current) {
      cardLayerRef.current.style.transform = "";
    }
    applyGeometry(currentId);
  }, [active, isTransitioning, currentId, stepReady, layout, applyGeometry]);

  // Passive rAF tracking on scroll / resize — updates DOM transforms directly, ZERO scrollTo calls!
  useEffect(() => {
    if (!active || isTransitioning || currentId === null || !stepReady || layout === "center") return;
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        applyGeometry(currentId);
      });
    };

    // Track scroll and desktop resize only; ignore mobile address-bar jitter so the sheet stays rock-solid.
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("orientationchange", schedule);
    window.addEventListener("resize", schedule, { passive: true });

    const def = GUIDE_STEPS[currentId];
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(schedule);
      const targetEl = findTarget(def.target);
      if (targetEl) observer.observe(targetEl);
      if (layout === "floating" && cardRef.current) observer.observe(cardRef.current);
    }

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule, { capture: true } as EventListenerOptions);
      window.removeEventListener("orientationchange", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [active, isTransitioning, currentId, stepReady, layout, applyGeometry]);

  // Mark "painted" two frames after a card becomes visible so early/double taps can't skip steps.
  useEffect(() => {
    paintedRef.current = null;
    actedRef.current = null;
    if (!cardShown || currentId === null) return;
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        paintedRef.current = currentId;
      });
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [cardShown, currentId]);

  // Save focus across the entire active session and restore cleanly when the tour closes.
  const previousFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!active) return;
    const current = document.activeElement as HTMLElement | null;
    previousFocusRef.current =
      current && current !== document.body && !cardRef.current?.contains(current) ? current : null;
    return () => {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      const now = document.activeElement;
      if (prev && document.contains(prev) && (!now || now === document.body)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          /* focus may fail on detached or disabled elements */
        }
      }
    };
  }, [active]);

  // Move focus softly onto primary button on reveal or step change when focus isn't already inside the dialog.
  useEffect(() => {
    if (!cardShown) return;
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === document.body || !cardRef.current?.contains(activeEl)) {
      primaryBtnRef.current?.focus({ preventScroll: true });
    }
  }, [cardShown, currentId]);

  // Escape skips the tour (or closes Replay).
  useEffect(() => {
    if (!cardShown) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (callbacksRef.current.replay) callbacksRef.current.onReplayDone();
      else callbacksRef.current.onSkipAll();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [cardShown]);

  const handleBack = () => {
    if (currentId === null || activeIndex <= 0 || paintedRef.current !== currentId) return;
    if (actedRef.current === currentId) return;
    actedRef.current = currentId;
    if (replay) {
      setReplayIndex(Math.max(0, activeIndex - 1));
      return;
    }
    setReviewIndex(Math.max(0, activeIndex - 1));
  };

  const handleNext = () => {
    if (currentId === null || paintedRef.current !== currentId) return;
    if (actedRef.current === currentId) return;
    actedRef.current = currentId;

    if (replay) {
      if (activeIndex >= TIP_IDS.length - 1) onReplayDone();
      else setReplayIndex(activeIndex + 1);
      return;
    }

    // If reviewing an already-seen step after pressing Back, just step forward locally without rewriting stats.
    if (reviewIndex !== null && seen && seen[currentId] === true) {
      const nextIdx = activeIndex + 1;
      if (nextIdx >= TIP_IDS.length) {
        setReviewIndex(null);
      } else if (firstUnseen >= 0 && nextIdx >= firstUnseen) {
        setReviewIndex(null);
      } else {
        setReviewIndex(nextIdx);
      }
      return;
    }

    setReviewIndex(null);
    onMarkSeen(currentId);
  };

  const handleSkip = () => {
    if (replay) onReplayDone();
    else onSkipAll();
  };

  if (!active || !currentId || !step) return null;

  const isLast = activeIndex === TIP_IDS.length - 1;
  const isPostcard = step.centered === true;
  const showFullScrim = cardShown && (layout === "center" || !spotlightVisible);
  const showQuadSpotlight = cardShown && layout !== "center" && spotlightVisible;
  const primaryLabel = step.nextLabel ?? (isLast ? "Done" : "Next");
  const titleId = "guide-tour-title";
  const bodyId = "guide-tour-copy";
  const stepAnnouncementId = "guide-tour-step";

  return (
    <div
      className="gt-root"
      data-fx={effectiveFx}
      data-glass={panelGlass}
      aria-hidden={isTransitioning ? true : undefined}
    >
      {/* Hidden safe-area probe. */}
      <div
        ref={probeRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          width: 0,
          height: 0,
          visibility: "hidden",
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      />

      {/* Full dusk scrim for Step 1 Welcome Postcard, missing target, or target scrolled out of view. */}
      <div
        aria-hidden="true"
        className={`gt-scrim-full${showFullScrim ? (layout === "center" ? " is-visible" : " is-soft") : ""}`}
      />

      {/* 4 GPU-positioned scrim strips carving a clean spotlight cutout around the active target. */}
      <div
        ref={quadLayerRef}
        aria-hidden="true"
        className={`gt-quad-layer${showQuadSpotlight ? " is-visible" : ""}`}
      >
        <div ref={quadTopRef} className="gt-quad gt-quad--h" />
        <div ref={quadBottomRef} className="gt-quad gt-quad--h" />
        <div ref={quadLeftRef} className="gt-quad" />
        <div ref={quadRightRef} className="gt-quad" />
      </div>

      {/* Rounded cutout corners + luminous gold spotlight ring. */}
      <div
        ref={ringWrapRef}
        aria-hidden="true"
        className={`gt-ring-wrap${showQuadSpotlight ? " is-visible" : ""}`}
      >
        <div className="gt-ring-corners" />
        <div className="gt-ring-frame" />
        <span className="gt-bracket gt-bracket--tl" />
        <span className="gt-bracket gt-bracket--tr" />
        <span className="gt-bracket gt-bracket--bl" />
        <span className="gt-bracket gt-bracket--br" />
      </div>

      {/* Tour Card Layer: flex-centered (Welcome), CSS-pinned bottom sheet (mobile), or GPU-positioned floating (desktop). */}
      <div
        ref={cardLayerRef}
        className="gt-card-layer"
        data-layout={layout}
        data-clear-dock={layout === "sheet" && step.clearDockOnPhone ? "true" : undefined}
      >
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-describedby={`${stepAnnouncementId} ${bodyId}`}
          className={`gt-card ${isPostcard ? "gt-card--postcard" : "gt-card--callout"}${cardShown ? " is-visible" : " is-hidden"}`}
        >
          <span id={stepAnnouncementId} className="sr-only">
            Step {activeIndex + 1} of {GUIDE_STEP_COUNT}.
          </span>

          {isPostcard ? (
            <>
              <div className="gt-postcard-media">
                <img src={astraWavingImg} alt="Astra waving warmly from her Study Room desk" decoding="async" />
              </div>
              <div className="gt-postcard-body">
                <div key={currentId} className="gt-step-body">
                  <div className="gt-postcard-ornament" aria-hidden="true">
                    <span className="gt-postcard-ornament__line" />
                    <span className="gt-postcard-ornament__star">✦</span>
                    <span className="gt-postcard-ornament__line" />
                  </div>
                  <p className="gt-eyebrow">{step.eyebrow}</p>
                  <h2 id={titleId} className="gt-title">
                    {step.title}
                  </h2>
                  <p id={bodyId} className="gt-copy">
                    {step.copy}
                  </p>
                </div>

                <ConstellationProgress activeIndex={activeIndex} />

                <div className="gt-footer">
                  <button type="button" onClick={handleSkip} className="gt-btn gt-btn--skip">
                    Skip all
                  </button>
                  <div className="gt-footer__nav">
                    <button
                      ref={primaryBtnRef}
                      type="button"
                      onClick={handleNext}
                      className="gt-btn gt-btn--primary"
                    >
                      <span>{primaryLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div key={currentId} className="gt-step-body">
                <div className="gt-callout-head">
                  <div className="gt-avatar" aria-hidden="true">
                    <img src={astraWavingImg} alt="" decoding="async" />
                  </div>
                  <div className="gt-callout-meta">
                    <div className="gt-callout-top">
                      <p className="gt-eyebrow">{step.eyebrow}</p>
                      <ConstellationProgress activeIndex={activeIndex} />
                    </div>
                    <h2 id={titleId} className="gt-title">
                      {step.title}
                    </h2>
                  </div>
                </div>
                <p id={bodyId} className="gt-copy">
                  {step.copy}
                </p>
              </div>

              <div className="gt-footer">
                <button type="button" onClick={handleSkip} className="gt-btn gt-btn--skip">
                  Skip all
                </button>
                <div className="gt-footer__nav">
                  {activeIndex > 0 && (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="gt-btn gt-btn--back"
                      aria-label="Previous step"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  )}
                  <button
                    ref={primaryBtnRef}
                    type="button"
                    onClick={handleNext}
                    className="gt-btn gt-btn--primary"
                  >
                    <span>{primaryLabel}</span>
                    {!isLast && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
