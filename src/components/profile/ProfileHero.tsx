import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Volume2 } from "lucide-react";
import AstraMirror from "./AstraMirror";
import {
  buildGreeting,
  getGreetingPeriod,
  getSkyPhase,
  SKY_KANJI,
  toLocalIso,
  type ProfileLanguage,
} from "./profileGreeting";

interface ProfileHeroProps {
  /** The saved display name. Empty is fine: the greeting just drops the name. */
  name: string;
  language: ProfileLanguage;
  streak: number;
  studyDates: string[];
  speakJapanese: (phrase: string) => void;
}

export default function ProfileHero({ name, language, streak, studyDates, speakJapanese }: ProfileHeroProps) {
  const reduceMotion = useReducedMotion() ?? false;

  // "Now" is read when the profile opens, then re-checked each minute so the sky and
  // greeting follow the clock if the page stays open across an hour boundary.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow((prev) => {
        const next = new Date();
        return next.getHours() === prev.getHours() && toLocalIso(next) === toLocalIso(prev) ? prev : next;
      });
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const hour = now.getHours();
  const period = getGreetingPeriod(hour);
  const sky = getSkyPhase(hour);
  const studiedToday = useMemo(() => new Set(studyDates).has(toLocalIso(now)), [studyDates, now]);
  const greeting = useMemo(
    () => buildGreeting({ period, name, language, streak, studiedToday }),
    [period, name, language, streak, studiedToday],
  );

  const listenLabel = language === "ja" ? `発音を聞く: ${greeting.phrase.jp}` : `Listen to ${greeting.phrase.jp}`;

  return (
    <section className="pf-hero-wrap" aria-label={language === "ja" ? "ごあいさつ" : "Greeting"}>
      <div className="pf-hero" data-sky={sky}>
        <div className="pf-hero__bg" aria-hidden="true">
          <span className="pf-hero__kanji">{SKY_KANJI[sky]}</span>
        </div>

        <AstraMirror sky={sky} language={language} reduceMotion={reduceMotion} />

        <div className="pf-hero__copy">
          <h2 className="pf-greeting">
            {greeting.parts.map((part, i) => (
              <React.Fragment key={`${period}-${language}-${i}`}>
                <motion.span
                  className="pf-greeting__part"
                  initial={reduceMotion ? false : { opacity: 0, y: 12, filter: "blur(7px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.7, delay: 0.4 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                >
                  {part}
                </motion.span>
                {i < greeting.parts.length - 1 && language === "en" ? " " : null}
              </React.Fragment>
            ))}
          </h2>

          <motion.div
            className="pf-hero__lesson"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 + greeting.parts.length * 0.1 + 0.15 }}
          >
            <button type="button" className="pf-phrase" onClick={() => speakJapanese(greeting.phrase.jp)} aria-label={listenLabel} title={listenLabel}>
              <span className="pf-phrase__icon">
                <Volume2 className="w-3.5 h-3.5" />
              </span>
              <span className="pf-phrase__jp">{greeting.phrase.jp}</span>
              <span className="pf-phrase__reading">{greeting.phrase.reading}</span>
            </button>
            <p className="pf-phrase__gloss">{`“${greeting.phrase.gloss}”`}</p>
            <p className="pf-nudge">{greeting.nudge}</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
