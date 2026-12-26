import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Loader2, MessageCircle, Moon, RefreshCw, Sparkles, Sun, Sunrise, Sunset, User, Volume2 } from "lucide-react";
import AstraMirror from "./AstraMirror";
import { stopAstraVoice, useAstraVoice } from "./astraVoice";
import {
  buildGreeting,
  getGreetingPeriod,
  getPhraseForPeriod,
  getProfileEffectsConfig,
  getSkyPhase,
  PHRASE_BANKS,
  SKY_KANJI,
  SKY_LABELS,
  toLocalIso,
  type ProfileFxIntensity,
  type ProfileLanguage,
  type PanelGlassMode,
  type SkyPhase,
} from "./profileGreeting";

interface ProfileHeroProps {
  /** The saved display name. Empty is fine: the greeting gracefully omits it. */
  name: string;
  avatar: string;
  rankTitle: string;
  language: ProfileLanguage;
  streak: number;
  accuracyPct: number | null;
  studyDates: string[];
  intensity: ProfileFxIntensity;
  panelGlass: PanelGlassMode;
  speakJapanese: (phrase: string) => void;
  onOpenIdentity?: () => void;
}

const SKY_ICONS: Record<SkyPhase, React.FC<{ className?: string }>> = {
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  night: Moon,
  deepNight: Sparkles,
};

function ProfileHero({
  name,
  avatar,
  rankTitle,
  language,
  streak,
  accuracyPct,
  studyDates,
  intensity,
  panelGlass,
  speakJapanese,
  onOpenIdentity,
}: ProfileHeroProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const fx = useMemo(() => getProfileEffectsConfig(intensity, reduceMotion), [intensity, reduceMotion]);

  // Keep sky and greeting synced across hour boundaries when the profile stays open.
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

  // Start greeting/phrase variation deterministically from the calendar day so each visit feels fresh.
  const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
  const [phraseOffset, setPhraseOffset] = useState(0);
  const [pokeSignal, setPokeSignal] = useState(0);
  const [playingPhrase, setPlayingPhrase] = useState(false);

  const greeting = useMemo(
    () =>
      buildGreeting({
        period,
        name,
        language,
        streak,
        studiedToday,
        variantIndex: daySeed % 3,
        accuracyPct,
      }),
    [period, name, language, streak, studiedToday, daySeed, accuracyPct],
  );

  const phraseBankSize = PHRASE_BANKS[period].length;
  const activePhraseIndex = (daySeed + phraseOffset) % phraseBankSize;
  const activePhrase = useMemo(
    () => getPhraseForPeriod(period, activePhraseIndex),
    [period, activePhraseIndex],
  );

  const SkyIcon = SKY_ICONS[sky];
  const listenLabel =
    language === "ja" ? `発音を聞く: ${activePhrase.jp}` : `Listen to ${activePhrase.jp}`;

  const { say, loadingClip } = useAstraVoice(speakJapanese);
  useEffect(() => stopAstraVoice, []); // leaving Profile cuts her off

  const handlePlayPhrase = () => {
    say(activePhrase.clip, activePhrase.jp);
    setPlayingPhrase(true);
    window.setTimeout(() => setPlayingPhrase(false), 950);
  };

  return (
    <section
      className="pf-hero-wrap"
      data-fx={intensity}
      aria-label={language === "ja" ? "ごあいさつ" : "Greeting"}
    >
      <div className="pf-hero" data-sky={sky} data-fx={intensity}>
        {/* Ambient open-air sky horizon glow + subtle kanji watermark */}
        <div className="pf-hero__bg" aria-hidden="true">
          <span className="pf-hero__aurora" />
          <span className="pf-hero__kanji">{SKY_KANJI[sky]}</span>
        </div>

        {/* LEFT: Editorial greeting, whisper quote, playable daily phrase, quick chat trigger */}
        <div className="pf-hero__copy">
          <div className="pf-hero__eyebrow">
            <span className="pf-sky-chip">
              <SkyIcon className="w-3.5 h-3.5" />
              <span>{SKY_LABELS[sky][language]}</span>
              <span className="pf-sky-chip__kanji" aria-hidden="true">{SKY_KANJI[sky]}</span>
            </span>

            {onOpenIdentity && (
              <button
                type="button"
                className="pf-identity-chip"
                onClick={onOpenIdentity}
                title={language === "ja" ? "アカウント・名前を編集" : "Edit identity & account"}
              >
                <span className="pf-identity-chip__avatar">
                  {avatar ? (
                    <img src={avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-3 h-3" />
                  )}
                </span>
                <span className="pf-identity-chip__name">
                  {name || (language === "ja" ? "学習者" : "Scholar")}
                </span>
                <span className="pf-identity-chip__dot" aria-hidden="true">·</span>
                <span className="pf-identity-chip__rank">{rankTitle}</span>
              </button>
            )}
          </div>

          <h2 className="pf-greeting">
            {greeting.parts.map((part, i) => (
              <React.Fragment key={`${period}-${language}-${i}`}>
                <motion.span
                  className="pf-greeting__part"
                  initial={fx.textBlurReveal ? { opacity: 0, y: 12, filter: "blur(6px)" } : { opacity: 0 }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    duration: fx.textBlurReveal ? 0.65 : 0.2,
                    delay: fx.textBlurReveal ? 0.16 + i * 0.08 : 0,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {part}
                </motion.span>
                {i < greeting.parts.length - 1 && language === "en" ? " " : null}
              </React.Fragment>
            ))}
          </h2>

          <motion.p
            className="pf-whisper"
            initial={fx.textBlurReveal ? { opacity: 0, x: -6 } : { opacity: 0 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: fx.textBlurReveal ? 0.55 : 0.2, delay: fx.textBlurReveal ? 0.42 : 0 }}
          >
            {greeting.whisper}
          </motion.p>

          <motion.div
            className="pf-hero__lesson"
            initial={fx.textBlurReveal ? { opacity: 0, y: 8 } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: fx.textBlurReveal ? 0.55 : 0.2, delay: fx.textBlurReveal ? 0.5 : 0 }}
          >
            <div className={`pf-phrase-card${playingPhrase ? " is-playing" : ""}`}>
              <button
                type="button"
                className="pf-phrase-card__play"
                onClick={handlePlayPhrase}
                aria-label={listenLabel}
                title={listenLabel}
              >
                <span className="pf-phrase__icon">
                  {loadingClip === activePhrase.clip ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="pf-phrase-card__text">
                  <span className="pf-phrase__jp">{activePhrase.jp}</span>
                  <span className="pf-phrase__meta">
                    <span className="pf-phrase__reading">{activePhrase.reading}</span>
                    {activePhrase.note && (
                      <span className="pf-phrase__note">{activePhrase.note}</span>
                    )}
                  </span>
                </span>
              </button>

              <button
                type="button"
                className="pf-phrase-card__cycle"
                onClick={() => setPhraseOffset((n) => n + 1)}
                title={language === "ja" ? "別の表現を見る" : "Another phrase"}
                aria-label={language === "ja" ? "別の表現を見る" : "Show another phrase"}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="pf-phrase-card__count">
                  {activePhraseIndex + 1}/{phraseBankSize}
                </span>
              </button>
            </div>
            <p className="pf-phrase__gloss">{`“${activePhrase.gloss}”`}</p>
          </motion.div>

          <div className="pf-hero__footer">
            <p className="pf-nudge">{greeting.nudge}</p>
            <button
              type="button"
              className="pf-chat-btn"
              onClick={() => setPokeSignal((n) => n + 1)}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{language === "ja" ? "アストラに話す" : "Ask Astra"}</span>
            </button>
          </div>
        </div>

        {/* RIGHT: Astra gazes inward toward the greeting, phrase, and learner */}
        <AstraMirror
          sky={sky}
          period={period}
          streak={streak}
          studiedToday={studiedToday}
          language={language}
          fx={fx}
          intensity={intensity}
          panelGlass={panelGlass}
          speakJapanese={speakJapanese}
          pokeSignal={pokeSignal}
        />
      </div>
    </section>
  );
}

export default React.memo(ProfileHero);
