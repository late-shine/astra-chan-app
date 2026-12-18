import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import astraIdle from "../../assets/images/astra-mirror.webp";
import astraClicked from "../../assets/images/astra-mirror-clicked.webp";
import { pickPokeLine, type PokeLine, type ProfileLanguage, type SkyPhase } from "./profileGreeting";

interface AstraMirrorProps {
  sky: SkyPhase;
  language: ProfileLanguage;
  reduceMotion: boolean;
}

// Fixed positions so the sky never reshuffles between renders. x/y are percentages of the arch.
const STARS: { x: number; y: number; size: number; delay: number; sparkle: boolean }[] = [
  { x: 14, y: 12, size: 9, delay: 0, sparkle: true },
  { x: 84, y: 9, size: 7, delay: 1.4, sparkle: true },
  { x: 8, y: 34, size: 4, delay: 0.6, sparkle: false },
  { x: 92, y: 30, size: 5, delay: 2.2, sparkle: false },
  { x: 22, y: 56, size: 6, delay: 1.1, sparkle: true },
  { x: 78, y: 52, size: 4, delay: 0.3, sparkle: false },
  { x: 50, y: 5, size: 5, delay: 1.9, sparkle: false },
  { x: 33, y: 22, size: 3, delay: 2.6, sparkle: false },
  { x: 67, y: 18, size: 3, delay: 0.9, sparkle: false },
  { x: 12, y: 74, size: 4, delay: 1.7, sparkle: false },
  { x: 90, y: 70, size: 6, delay: 0.4, sparkle: true },
  { x: 40, y: 8, size: 3, delay: 2.9, sparkle: false },
];

// Directions the little stars fly when she is poked (degrees, distance in px).
const BURST: { angle: number; dist: number; size: number }[] = [
  { angle: -150, dist: 74, size: 12 },
  { angle: -110, dist: 92, size: 9 },
  { angle: -70, dist: 88, size: 13 },
  { angle: -30, dist: 76, size: 9 },
  { angle: 20, dist: 62, size: 10 },
  { angle: 160, dist: 64, size: 8 },
];

const REACTION_MS = 2200;

export default function AstraMirror({ sky, language, reduceMotion }: AstraMirrorProps) {
  const [reacting, setReacting] = useState(false);
  const [line, setLine] = useState<PokeLine | null>(null);
  const [burst, setBurst] = useState(0);
  const lastLine = useRef(-1);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const poke = () => {
    const { index, line: next } = pickPokeLine(lastLine.current);
    lastLine.current = index;
    setLine(next);
    setReacting(true);
    setBurst((n) => n + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setReacting(false);
      setLine(null);
    }, REACTION_MS);
  };

  const label = language === "ja" ? "アストラをつつく" : "Poke Astra";

  return (
    <div className="pf-mirror" data-sky={sky} data-reacting={reacting ? "true" : "false"}>
      <div className="pf-mirror__halo" aria-hidden="true" />

      {/* The arch: a window onto the current sky. */}
      <div className="pf-mirror__frame" aria-hidden="true">
        <div className="pf-sky">
          <span className="pf-sky__body" />
          <span className="pf-sky__cloud pf-sky__cloud--a" />
          <span className="pf-sky__cloud pf-sky__cloud--b" />
          {STARS.map((s, i) => (
            <i
              key={i}
              className={`pf-star${s.sparkle ? " pf-star--sparkle" : ""}`}
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
            />
          ))}
          <span className="pf-sky__shoot" />
          <span className="pf-sky__horizon" />
        </div>
      </div>

      {/* Astra stands in front of the frame, so her hat and hair break out of it. */}
      <div className="pf-mirror__stage">
        <button type="button" className="pf-astra" onClick={poke} aria-label={label} title={label}>
          <motion.span
            className="pf-astra__rise"
            initial={reduceMotion ? false : { opacity: 0, y: 22, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="pf-astra__breathe">
              <img className="pf-astra__img pf-astra__img--idle" src={astraIdle} alt="" width={768} height={1024} decoding="async" draggable={false} />
              <img className="pf-astra__img pf-astra__img--clicked" src={astraClicked} alt="" width={768} height={1024} decoding="async" draggable={false} />
            </span>
          </motion.span>
        </button>

        {burst > 0 && !reduceMotion && (
          <span className="pf-burst" key={burst} aria-hidden="true">
            {BURST.map((b, i) => (
              <i
                key={i}
                className="pf-burst__star"
                style={
                  {
                    "--dx": `${Math.cos((b.angle * Math.PI) / 180) * b.dist}px`,
                    "--dy": `${Math.sin((b.angle * Math.PI) / 180) * b.dist}px`,
                    width: b.size,
                    height: b.size,
                    animationDelay: `${i * 22}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        )}
      </div>

      <div className="pf-mirror__sill" aria-hidden="true">
        <i />
      </div>

      <div className="pf-bubble-slot" aria-live="polite">
        <AnimatePresence>
          {line && (
            <motion.div
              key={line.jp}
              className="pf-bubble"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 8 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.22 } }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
            >
              <span className="pf-bubble__jp" title={line.reading}>{line.jp}</span>
              <span className="pf-bubble__sub">{line.en}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
