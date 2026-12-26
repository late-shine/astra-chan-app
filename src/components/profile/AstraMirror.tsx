import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Volume2, X } from "lucide-react";
import astraIdle from "../../assets/images/astra-mirror.webp";
import astraWave from "../../assets/images/astra-mirror-clicked.webp";
import {
  createPokeDeck,
  pickIdleExpression,
  type AstraExpression,
  type GreetingPeriod,
  type PanelGlassMode,
  type PokeLine,
  type ProfileEffectsConfig,
  type ProfileLanguage,
  type SkyPhase,
} from "./profileGreeting";
import { stopAstraVoice, useAstraVoice } from "./astraVoice";

interface AstraMirrorProps {
  sky: SkyPhase;
  period: GreetingPeriod;
  streak: number;
  studiedToday: boolean;
  language: ProfileLanguage;
  fx: ProfileEffectsConfig;
  intensity: "low" | "medium" | "high";
  panelGlass: PanelGlassMode;
  speakJapanese: (phrase: string) => void;
  /** Incrementing this triggers a poke reaction from outside (e.g., the "Ask Astra" button). */
  pokeSignal?: number;
}

interface PortraitAsset {
  src: string;
  srcSet?: string;
  sizes?: string;
}

const PORTRAIT_ASSETS: Record<AstraExpression, PortraitAsset> = {
  mirror: { src: astraIdle },
  wave: { src: astraWave },
  welcome: {
    src: "/assets/quiz/atelier/astra-welcome-420.webp",
    srcSet: "/assets/quiz/atelier/astra-welcome-240.webp 240w, /assets/quiz/atelier/astra-welcome-420.webp 420w, /assets/quiz/atelier/astra-welcome-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  pleased: {
    src: "/assets/quiz/atelier/astra-pleased-420.webp",
    srcSet: "/assets/quiz/atelier/astra-pleased-240.webp 240w, /assets/quiz/atelier/astra-pleased-420.webp 420w, /assets/quiz/atelier/astra-pleased-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  celebrate: {
    src: "/assets/quiz/atelier/astra-celebrate-420.webp",
    srcSet: "/assets/quiz/atelier/astra-celebrate-240.webp 240w, /assets/quiz/atelier/astra-celebrate-420.webp 420w, /assets/quiz/atelier/astra-celebrate-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  encouraging: {
    src: "/assets/quiz/atelier/astra-encouraging-420.webp",
    srcSet: "/assets/quiz/atelier/astra-encouraging-240.webp 240w, /assets/quiz/atelier/astra-encouraging-420.webp 420w, /assets/quiz/atelier/astra-encouraging-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  focused: {
    src: "/assets/quiz/atelier/astra-focused-420.webp",
    srcSet: "/assets/quiz/atelier/astra-focused-240.webp 240w, /assets/quiz/atelier/astra-focused-420.webp 420w, /assets/quiz/atelier/astra-focused-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  intro: {
    src: "/assets/quiz/atelier/astra-intro-420.webp",
    srcSet: "/assets/quiz/atelier/astra-intro-240.webp 240w, /assets/quiz/atelier/astra-intro-420.webp 420w, /assets/quiz/atelier/astra-intro-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  trying: {
    src: "/assets/quiz/atelier/astra-trying-420.webp",
    srcSet: "/assets/quiz/atelier/astra-trying-240.webp 240w, /assets/quiz/atelier/astra-trying-420.webp 420w, /assets/quiz/atelier/astra-trying-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  sleepy: {
    src: "/assets/profile/astra-sleepy-420.webp",
    srcSet: "/assets/profile/astra-sleepy-240.webp 240w, /assets/profile/astra-sleepy-420.webp 420w, /assets/profile/astra-sleepy-840.webp 840w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
  morningTea: {
    src: "/assets/profile/astra-morning-tea-420.webp",
    srcSet: "/assets/profile/astra-morning-tea-240.webp 240w, /assets/profile/astra-morning-tea-420.webp 420w, /assets/profile/astra-morning-tea-768.webp 768w",
    sizes: "(max-width: 600px) 220px, 260px",
  },
};

// Fixed coordinates so the sky never reshuffles between renders.
const STARS: { x: number; y: number; size: number; delay: number; sparkle: boolean }[] = [
  { x: 14, y: 12, size: 9, delay: 0, sparkle: true },
  { x: 84, y: 10, size: 7, delay: 1.4, sparkle: true },
  { x: 8, y: 34, size: 4, delay: 0.6, sparkle: false },
  { x: 92, y: 30, size: 5, delay: 2.2, sparkle: false },
  { x: 20, y: 56, size: 6, delay: 1.1, sparkle: true },
  { x: 78, y: 52, size: 4, delay: 0.3, sparkle: false },
  { x: 50, y: 6, size: 5, delay: 1.9, sparkle: false },
  { x: 33, y: 22, size: 3, delay: 2.6, sparkle: false },
  { x: 67, y: 18, size: 3, delay: 0.9, sparkle: false },
  { x: 12, y: 74, size: 4, delay: 1.7, sparkle: false },
  { x: 90, y: 70, size: 6, delay: 0.4, sparkle: true },
  { x: 40, y: 9, size: 3, delay: 2.9, sparkle: false },
];

// Up to 12 directional burst sparkles (medium renders first 6, high renders all 12).
const BURST_STARS: { angle: number; dist: number; size: number; alt?: boolean }[] = [
  { angle: -158, dist: 84, size: 12 },
  { angle: -120, dist: 102, size: 9, alt: true },
  { angle: -82, dist: 96, size: 13 },
  { angle: -42, dist: 86, size: 9, alt: true },
  { angle: 16, dist: 72, size: 10 },
  { angle: 164, dist: 74, size: 8, alt: true },
  { angle: -175, dist: 106, size: 8, alt: true },
  { angle: -138, dist: 64, size: 7 },
  { angle: -102, dist: 118, size: 8, alt: true },
  { angle: -62, dist: 72, size: 7 },
  { angle: -14, dist: 96, size: 8 },
  { angle: 142, dist: 92, size: 7, alt: true },
];

const AMBIENT_MOTES: { left: string; bottom: string; size: number; delay: string; dur: string }[] = [
  { left: "12%", bottom: "14%", size: 4, delay: "0s", dur: "6.4s" },
  { left: "86%", bottom: "22%", size: 3, delay: "1.6s", dur: "7.2s" },
  { left: "26%", bottom: "8%", size: 3, delay: "3.1s", dur: "5.8s" },
  { left: "72%", bottom: "12%", size: 4, delay: "2.2s", dur: "6.9s" },
  { left: "6%", bottom: "46%", size: 3, delay: "0.9s", dur: "7.8s" },
];

const REACTION_MS = 5200;

// Space kept clear above the bottom edge for the floating music and palette buttons.
const DOCK_CLEARANCE_PX = 68;
// Room kept above the arch so her hat is never scrolled off.
const HAT_CLEARANCE_PX = 56;

// Lives outside the component so her line order carries on when Profile is reopened.
const drawPokeLine = createPokeDeck();

function AstraMirror({
  sky,
  period,
  streak,
  studiedToday,
  language,
  fx,
  intensity,
  panelGlass,
  speakJapanese,
  pokeSignal = 0,
}: AstraMirrorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const rapidCountRef = useRef(0);
  const lastPokeTsRef = useRef(0);
  const lastSignalRef = useRef(pokeSignal);

  const [reacting, setReacting] = useState(false);
  const [line, setLine] = useState<PokeLine | null>(null);
  const [bubblePaused, setBubblePaused] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  // True on stacked (phone) layouts, where CSS drops the speech card below the arch.
  const [docked, setDocked] = useState(false);
  const [speakingGlow, setSpeakingGlow] = useState(false);
  const { say, loadingClip } = useAstraVoice(speakJapanese);

  const idleExpression = useMemo(
    () => pickIdleExpression({ sky, period, streak, studiedToday }),
    [sky, period, streak, studiedToday],
  );
  const activeExpression: AstraExpression = reacting && line ? line.expression : idleExpression;
  const activeAsset = PORTRAIT_ASSETS[activeExpression];
  const idleAsset = PORTRAIT_ASSETS[idleExpression];

  const scheduleDismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setReacting(false);
      setLine(null);
    }, REACTION_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Pause auto-dismiss while the user hovers/focuses the speech bubble so they can read & play audio.
  useEffect(() => {
    if (!reacting || !line) return;
    if (bubblePaused) {
      window.clearTimeout(timer.current);
      return;
    }
    scheduleDismiss();
  }, [bubblePaused, reacting, line, scheduleDismiss]);

  const isDocked = () =>
    slotRef.current !== null && getComputedStyle(slotRef.current).getPropertyValue("--pf-docked").trim() === "1";

  // Phones: scroll only as far as needed to show both her and the whole reply. This covers
  // "Ask Astra" (tapped from far below her) and short screens where the card would run
  // under the floating buttons.
  const revealReply = useCallback((card: HTMLDivElement | null) => {
    const mirror = rootRef.current;
    const slot = slotRef.current;
    if (!card || !mirror || !slot || !isDocked()) return;
    // Layout height, so the card's entrance animation doesn't skew the measurement.
    const overflow = slot.getBoundingClientRect().top + card.offsetHeight - (window.innerHeight - DOCK_CLEARANCE_PX);
    const headroom = mirror.getBoundingClientRect().top - HAT_CLEARANCE_PX;
    const delta = headroom < 0 ? headroom : Math.min(Math.max(overflow, 0), headroom);
    if (Math.abs(delta) < 4) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: delta, behavior: still ? "auto" : "smooth" });
  }, []);

  const poke = useCallback(() => {
    const now = Date.now();
    rapidCountRef.current = now - lastPokeTsRef.current < 2600 ? rapidCountRef.current + 1 : 1;
    lastPokeTsRef.current = now;

    const { line: next } = drawPokeLine({
      period,
      rapidCount: rapidCountRef.current,
      showing: activeExpression,
    });
    stopAstraVoice(); // a new line shouldn't be talked over by the last one
    setDocked(isDocked());
    setLine(next);
    setReacting(true);
    setHasInteracted(true);
    setBubblePaused(false);
    if (fx.burstCount > 0) setBurstKey((n) => n + 1);
    scheduleDismiss();
  }, [period, activeExpression, fx.burstCount, scheduleDismiss]);

  // Allow the left-hand "Chat with Astra" button to trigger her seamlessly.
  useEffect(() => {
    if (pokeSignal !== lastSignalRef.current) {
      lastSignalRef.current = pokeSignal;
      poke();
    }
  }, [pokeSignal, poke]);

  const dismissLine = () => {
    stopAstraVoice();
    window.clearTimeout(timer.current);
    setReacting(false);
    setLine(null);
    setBubblePaused(false);
  };

  // rAF-throttled pointer parallax on high intensity (desktop non-touch only; zero React re-renders).
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !fx.parallax) {
      el?.style.setProperty("--pf-px", "0");
      el?.style.setProperty("--pf-py", "0");
      return;
    }
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (isTouch) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const commit = () => {
      rafId = 0;
      el.style.setProperty("--pf-px", targetX.toFixed(3));
      el.style.setProperty("--pf-py", targetY.toFixed(3));
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width * 1.4, 180));
      const ny = ((e.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height * 1.4, 220));
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
      if (!rafId) rafId = window.requestAnimationFrame(commit);
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      if (!rafId) rafId = window.requestAnimationFrame(commit);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [fx.parallax]);

  const handlePlayLine = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!line) return;
    say(line.clip, line.jp);
    setSpeakingGlow(true);
    window.setTimeout(() => setSpeakingGlow(false), 1100);
  };

  const label = language === "ja" ? "アストラに話しかける" : "Talk to Astra";
  const bubbleText = line
    ? language === "ja"
      ? line.reading
      : line.en
    : "";
  const burstSlice = fx.burstCount > 0 ? BURST_STARS.slice(0, fx.burstCount) : [];

  return (
    <div
      ref={rootRef}
      className="pf-mirror"
      data-sky={sky}
      data-fx={intensity}
      data-reacting={reacting ? "true" : "false"}
      data-interacted={hasInteracted ? "true" : "false"}
    >
      <div className="pf-mirror__halo" aria-hidden="true" />

      {/* Rotating delicate celestial astrolabe ring (high FX only) */}
      {fx.astrolabe && (
        <svg className="pf-astrolabe" viewBox="0 0 320 380" aria-hidden="true">
          <g className="pf-astrolabe__outer">
            <circle cx="160" cy="176" r="142" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 9" opacity="0.45" />
            <circle cx="160" cy="34" r="3" fill="currentColor" opacity="0.8" />
            <circle cx="302" cy="176" r="2.2" fill="currentColor" opacity="0.65" />
            <circle cx="160" cy="318" r="2" fill="currentColor" opacity="0.5" />
            <circle cx="18" cy="176" r="2.6" fill="currentColor" opacity="0.7" />
          </g>
          <g className="pf-astrolabe__inner">
            <ellipse cx="160" cy="176" rx="126" ry="152" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.28" transform="rotate(-14 160 176)" />
            <circle cx="160" cy="176" r="126" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="18 28 2 28" opacity="0.32" />
          </g>
        </svg>
      )}

      {/* Ambient rising star motes (high FX only) */}
      {fx.ambientMotes && (
        <div className="pf-motes" aria-hidden="true">
          {AMBIENT_MOTES.map((m, i) => (
            <i
              key={i}
              style={{
                left: m.left,
                bottom: m.bottom,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>
      )}

      {/* Observatory arch window onto the current sky */}
      <div className="pf-mirror__frame" aria-hidden="true">
        <div className="pf-sky">
          <span className="pf-sky__body" />
          <span className="pf-sky__cloud pf-sky__cloud--a" />
          <span className="pf-sky__cloud pf-sky__cloud--b" />
          {fx.stars &&
            STARS.map((s, i) => (
              <i
                key={i}
                className={`pf-star${s.sparkle ? " pf-star--sparkle" : ""}`}
                style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
              />
            ))}
          {fx.shootingStar && <span className="pf-sky__shoot" />}
          <span className="pf-sky__horizon" />
        </div>
      </div>

      {/* Astra stands slightly in front so her hat crown and feathers break cleanly past the arch */}
      <div className="pf-mirror__stage">
        <button type="button" className="pf-astra" onClick={poke} aria-label={label} title={label}>
          <motion.span
            className="pf-astra__rise"
            initial={fx.textBlurReveal ? { opacity: 0, y: 18, filter: "blur(6px)" } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: fx.textBlurReveal ? 0.78 : 0.25, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="pf-astra__lean">
              <span className={`pf-astra__breathe${fx.breathing ? "" : " is-still"}`}>
                <img
                  className="pf-astra__img pf-astra__img--base"
                  src={idleAsset.src}
                  srcSet={idleAsset.srcSet}
                  sizes={idleAsset.sizes}
                  alt=""
                  width={768}
                  height={1024}
                  decoding="async"
                  draggable={false}
                  style={{ opacity: reacting && activeExpression !== idleExpression ? 0 : 1 }}
                />
                {activeExpression !== idleExpression && (
                  <img
                    key={activeExpression}
                    className="pf-astra__img pf-astra__img--active"
                    src={activeAsset.src}
                    srcSet={activeAsset.srcSet}
                    sizes={activeAsset.sizes}
                    alt=""
                    width={768}
                    height={1024}
                    decoding="async"
                    draggable={false}
                  />
                )}
              </span>
            </span>
          </motion.span>
        </button>

        {burstKey > 0 && burstSlice.length > 0 && (
          <span className="pf-burst" key={burstKey} aria-hidden="true">
            {burstSlice.map((b, i) => (
              <i
                key={i}
                className={`pf-burst__star${b.alt ? " pf-burst__star--alt" : ""}`}
                style={
                  {
                    "--dx": `${Math.cos((b.angle * Math.PI) / 180) * b.dist}px`,
                    "--dy": `${Math.sin((b.angle * Math.PI) / 180) * b.dist}px`,
                    width: b.size,
                    height: b.size,
                    animationDelay: `${i * 20}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        )}
      </div>

      {/* Brass sill grounding the bottom crop */}
      <div className="pf-mirror__sill" aria-hidden="true">
        <i />
      </div>

      {/* Quiet interactive cue beneath the sill (fades away once tapped) */}
      <button
        type="button"
        onClick={poke}
        className="pf-mirror__cue"
        tabIndex={-1}
        aria-hidden="true"
      >
        <span className="pf-mirror__cue-dot" />
        <span>{language === "ja" ? "話しかけてみて" : "Tap to chat"}</span>
      </button>

      {/* Crafted speech bubble opening leftward from Astra on desktop, centered below sill on mobile */}
      <div
        ref={slotRef}
        className="pf-bubble-slot"
        aria-live="polite"
        onPointerEnter={() => setBubblePaused(true)}
        onPointerLeave={() => setBubblePaused(false)}
        onFocus={() => setBubblePaused(true)}
        onBlur={() => setBubblePaused(false)}
      >
        <AnimatePresence mode="wait">
          {line && (
            <motion.div
              ref={revealReply}
              key={`${line.jp}-${burstKey}`}
              className={`pf-bubble${panelGlass === "frosted" ? " has-blur" : ""}${speakingGlow ? " is-speaking" : ""}`}
              data-mood={line.mood}
              onClick={handlePlayLine}
              initial={
                !fx.textBlurReveal
                  ? { opacity: 0 }
                  : docked
                    ? { opacity: 0, scale: 0.97, x: 0, y: -10 }
                    : { opacity: 0, scale: 0.9, x: 10, y: 6 }
              }
              animate={fx.textBlurReveal ? { opacity: 1, scale: 1, x: 0, y: 0 } : { opacity: 1 }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
            >
              <div className="pf-bubble__head">
                <span className="pf-bubble__name" aria-hidden="true">
                  {language === "ja" ? "アストラ" : "Astra"}
                </span>
                <button
                  type="button"
                  onClick={handlePlayLine}
                  className="pf-bubble__play"
                  title={language === "ja" ? "音声を再生" : "Listen to Astra"}
                  aria-label={language === "ja" ? `発音を聞く: ${line.jp}` : `Listen to ${line.jp}`}
                >
                  {loadingClip === line.clip ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Volume2 className="w-3 h-3" />
                  )}
                  <span>{language === "ja" ? "再生" : "Listen"}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissLine();
                  }}
                  className="pf-bubble__close"
                  aria-label={language === "ja" ? "閉じる" : "Close message"}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              <motion.p
                className="pf-bubble__jp"
                initial={fx.textBlurReveal ? { opacity: 0, filter: "blur(5px)", y: 3 } : { opacity: 1 }}
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              >
                {line.jp}
              </motion.p>

              <p className="pf-bubble__sub">{bubbleText}</p>
              {language === "en" && <p className="pf-bubble__reading">{line.reading}</p>}

              {!bubblePaused && (
                <span
                  key={`timer-${burstKey}`}
                  className="pf-bubble__timer"
                  style={{ animationDuration: `${REACTION_MS}ms` }}
                  aria-hidden="true"
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default React.memo(AstraMirror);
