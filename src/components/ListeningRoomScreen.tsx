/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Listening Room — Direction A: "Starlight Lyric Stage".
 * Pre-recorded audio lessons only (no Gemini calls). Assets live under `public/lessons/`.
 * Uses the exact translucent glass recipe from Celestial Sanctuary (Clear / Frosted synced with Profile),
 * open max-w-5xl stage framing, centered kinetic captions with soft glow and 60fps timing underline,
 * spring sliding pill indicators, and a per-lesson Completed celebration screen.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Headphones,
  Layers,
  Pause,
  Play,
  Repeat1,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import astraListenImg from "../assets/images/astra-deep-afk.webp";
import astraHintImg from "../assets/images/astra-wondering.webp";
import {
  LESSON_CATALOG,
  LESSON_UNITS,
  PLAYBACK_RATES,
  clampTime,
  cleanLessonTitle,
  findActiveCueIndex,
  formatClock,
  getChallengeReplayStart,
  getCueEndTime,
  getProgressPercent,
  isChallengeSpoilerCue,
  isJapaneseStudyCue,
  type LessonCatalogEntry,
  type ListeningLessonData,
  type ListeningPart,
  type PlaybackRate,
  type SubtitleMode,
  type SubtitleSize,
} from "./listening/listeningUtils";
import "./listening/listening.css";

type FxIntensity = "low" | "medium" | "high";
type PanelGlassMode = "clear" | "frosted";
type RoomView = "shelf" | "player" | "complete";

const PANEL_GLASS_KEY = "astra_profile_panel_glass";
const ASTRA_CELEBRATE_SRC = "/assets/quiz/atelier/astra-celebrate-420.webp";
const PILL_SPRING = { type: "spring" as const, stiffness: 460, damping: 34, mass: 0.75 };
const VIEW_EASE = [0.22, 1, 0.36, 1] as const;

function readPanelGlass(): PanelGlassMode {
  try {
    const saved = localStorage.getItem(PANEL_GLASS_KEY);
    if (saved === "clear" || saved === "frosted") return saved;
  } catch {
    /* storage blocked */
  }
  return "clear";
}

function readSavedSeconds(saveKey: string): number {
  try {
    const n = Number(localStorage.getItem(saveKey));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function readCompleted(completedKey: string): boolean {
  try {
    return localStorage.getItem(completedKey) === "true";
  } catch {
    return false;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked */
  }
}

export interface ListeningRoomScreenProps {
  onBack: () => void;
  onPlay: () => void;
  bgIntensity?: FxIntensity;
}

export default function ListeningRoomScreen({
  onBack,
  onPlay,
  bgIntensity = "medium",
}: ListeningRoomScreenProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const effectiveFx: FxIntensity = reduceMotion ? "low" : bgIntensity;
  const tapScale = reduceMotion ? undefined : { scale: 0.95 };

  // Shared glass preference with Profile screen.
  const [panelGlass, setPanelGlass] = useState<PanelGlassMode>(readPanelGlass);
  const togglePanelGlass = useCallback(() => {
    setPanelGlass((prev) => {
      const next: PanelGlassMode = prev === "clear" ? "frosted" : "clear";
      writeStorage(PANEL_GLASS_KEY, next);
      return next;
    });
  }, []);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PANEL_GLASS_KEY) setPanelGlass(readPanelGlass());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Room navigation & loaded lesson state.
  const [view, setView] = useState<RoomView>("shelf");
  const [activeEntry, setActiveEntry] = useState<LessonCatalogEntry>(LESSON_CATALOG[0]);
  const [lesson, setLesson] = useState<ListeningLessonData | null>(null);
  const [loadPct, setLoadPct] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  // The lesson picked on the shelf; null lets the big card choose for the learner
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);

  // Playback state.
  const [part, setPart] = useState<ListeningPart>("main");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<PlaybackRate>(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [loopCue, setLoopCue] = useState(false);

  // Learning & display controls.
  const [answerMode, setAnswerMode] = useState(true);
  const [subtitleMode, setSubtitleMode] = useState<SubtitleMode>("full");
  const [subtitleSize, setSubtitleSize] = useState<SubtitleSize>("md");
  const [peekedCues, setPeekedCues] = useState<Set<string>>(() => new Set());
  const [ask, setAsk] = useState<null | "choose" | "hinted">(null);
  const [followPaused, setFollowPaused] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<null | "shelf" | "sanctuary">(null);
  const [progressRev, setProgressRev] = useState(0);

  // Refs for audio, abort, scrubbing, smart scroll, history safety, and 60fps timing sweep.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlsRef = useRef<Record<ListeningPart, string>>({ main: "", hint: "" });
  const abortRef = useRef<AbortController | null>(null);
  const askedRef = useRef(false);
  const scrubbingRef = useRef(false);
  const lastSavedSecRef = useRef(-1);
  const lyricsRef = useRef<HTMLDivElement | null>(null);
  const activeSweepRef = useRef<HTMLDivElement | null>(null);
  const followTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoScrollingRef = useRef(false);
  const pushedHistoryRef = useRef(false);
  const activeCueIndexRef = useRef(0);
  const timeRef = useRef(0);
  timeRef.current = time;
  const loopRangeRef = useRef<{ start: number; end: number } | null>(null);
  const liveRef = useRef({ onBack, view, playing });
  liveRef.current = { onBack, view, playing };

  const track = lesson?.[part] ?? null;
  const activeCueIndex = useMemo(
    () => (track ? findActiveCueIndex(track.cues, time) : 0),
    [track, time],
  );
  activeCueIndexRef.current = activeCueIndex;

  const activeCueWindow = useMemo(() => {
    if (!track || track.cues.length === 0) return null;
    const cue = track.cues[activeCueIndex];
    if (!cue) return null;
    return {
      start: cue.start,
      end: getCueEndTime(track.cues, activeCueIndex, track.duration),
    };
  }, [track, activeCueIndex]);

  // Keep loop range synced when Loop-line shadowing mode is on.
  useEffect(() => {
    loopRangeRef.current = loopCue && activeCueWindow ? activeCueWindow : null;
  }, [loopCue, activeCueWindow]);

  // 60fps GPU transform update for active-line timing underline — zero React re-renders per frame!
  useEffect(() => {
    const el = activeSweepRef.current;
    if (!el || !activeCueWindow || effectiveFx === "low") return;

    const span = Math.max(0.25, activeCueWindow.end - activeCueWindow.start);
    const paint = (nowSec: number) => {
      const p = Math.min(1, Math.max(0, (nowSec - activeCueWindow.start) / span));
      el.style.setProperty("--cue-p", p.toFixed(4));
    };

    const a = audioRef.current;
    paint(a?.src ? a.currentTime : timeRef.current);

    if (!playing || view !== "player") return;
    let raf = 0;
    const tick = () => {
      paint(audioRef.current?.currentTime ?? 0);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [activeCueWindow, playing, view, effectiveFx]);

  // Keep sweep progress in sync immediately when scrubbing while paused.
  useEffect(() => {
    if (playing || effectiveFx === "low" || !activeCueWindow || !activeSweepRef.current) return;
    const span = Math.max(0.25, activeCueWindow.end - activeCueWindow.start);
    const p = Math.min(1, Math.max(0, (time - activeCueWindow.start) / span));
    activeSweepRef.current.style.setProperty("--cue-p", p.toFixed(4));
  }, [time, playing, effectiveFx, activeCueWindow]);

  // Sync audio volume / mute / playbackRate.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = muted ? 0 : volume;
    a.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.defaultPlaybackRate = rate;
    a.playbackRate = rate;
  }, [rate]);

  const startPlayback = useCallback(
    (nextPart: ListeningPart, at: number, autoplay = true) => {
      const a = audioRef.current;
      const url = urlsRef.current[nextPart];
      if (!a || !url) return;
      if (a.src !== url) a.src = url;
      const safeAt = Math.max(0, at);
      a.currentTime = safeAt;
      a.defaultPlaybackRate = rate;
      a.playbackRate = rate;
      setPart(nextPart);
      setTime(safeAt);
      if (autoplay) {
        onPlay();
        if (!pushedHistoryRef.current && !window.history.state?.astraListening) {
          try {
            window.history.pushState({ ...window.history.state, astraListening: true }, "");
            pushedHistoryRef.current = true;
          } catch {
            /* history API restricted */
          }
        }
        a.play().catch(() => setPlaying(false));
      } else {
        a.pause();
      }
    },
    [onPlay, rate],
  );

  const togglePlay = useCallback(() => {
    const a = audioRef.current;
    if (!a || !track) return;
    if (playing) {
      a.pause();
    } else if (!a.src) {
      startPlayback(part, time, true);
    } else {
      onPlay();
      a.play().catch(() => setPlaying(false));
    }
  }, [playing, track, part, time, startPlayback, onPlay]);

  const revokeUrls = useCallback(() => {
    if (urlsRef.current.main) URL.revokeObjectURL(urlsRef.current.main);
    if (urlsRef.current.hint) URL.revokeObjectURL(urlsRef.current.hint);
    urlsRef.current = { main: "", hint: "" };
  }, []);

  const openLesson = useCallback(
    async (entry: LessonCatalogEntry, forceRestart = false) => {
      if (loadPct !== null) return;
      if (lesson && activeEntry.id === entry.id && urlsRef.current.main) {
        const resumeAt = forceRestart ? 0 : readSavedSeconds(entry.saveKey);
        if (forceRestart) writeStorage(entry.saveKey, null);
        askedRef.current = false;
        setAsk(null);
        setPeekedCues(new Set());
        setLoopCue(false);
        setFollowPaused(false);
        setView("player");
        startPlayback("main", resumeAt, false);
        setProgressRev((r) => r + 1);
        return;
      }

      setActiveEntry(entry);
      setLesson(null); // a failed load must not leave the last lesson's audio under this title
      setLoadPct(0);
      setLoadError(false);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const get = async (path: string) => {
          const res = await fetch(path, { signal: controller.signal });
          if (!res.ok) throw new Error(path);
          return res;
        };

        const data: ListeningLessonData = await (await get(entry.jsonPath)).json();
        const mainRes = await get(`/lessons/${data.main.file}`);
        const total = Number(mainRes.headers.get("content-length")) || 2_400_000;
        const reader = mainRes.body?.getReader();
        let mainBlob: Blob;

        if (reader) {
          const chunks: Uint8Array[] = [];
          let got = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            got += value.length;
            setLoadPct(Math.min(92, Math.round((got / total) * 92)));
          }
          mainBlob = new Blob(chunks, { type: "audio/mpeg" });
        } else {
          mainBlob = await mainRes.blob();
          setLoadPct(92);
        }

        const hintBlob = await (await get(`/lessons/${data.hint.file}`)).blob();
        setLoadPct(100);

        revokeUrls();
        urlsRef.current = {
          main: URL.createObjectURL(mainBlob),
          hint: URL.createObjectURL(hintBlob),
        };

        const resumeAt = forceRestart ? 0 : readSavedSeconds(entry.saveKey);
        if (forceRestart) writeStorage(entry.saveKey, null);

        askedRef.current = false;
        lastSavedSecRef.current = Math.floor(resumeAt);
        setAsk(null);
        setPeekedCues(new Set());
        setLoopCue(false);
        setFollowPaused(false);
        setPart("main");
        setTime(resumeAt);
        setLesson(data);
        setLoadPct(null);
        setView("player");
        setProgressRev((r) => r + 1);

        const a = audioRef.current;
        if (a) {
          a.src = urlsRef.current.main;
          a.currentTime = resumeAt;
          a.defaultPlaybackRate = rate;
          a.playbackRate = rate;
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(true);
          setLoadPct(null);
        }
      }
    },
    [loadPct, lesson, activeEntry.id, startPlayback, revokeUrls, rate],
  );

  // Audio lifecycle, popstate guard, and safe cleanup.
  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    audioRef.current = a;
    a.onplay = () => setPlaying(true);
    a.onpause = () => setPlaying(false);

    const onPop = () => {
      pushedHistoryRef.current = false;
      if (a.paused) {
        if (liveRef.current.view !== "shelf") setView("shelf");
        else liveRef.current.onBack();
        return;
      }
      try {
        window.history.pushState({ ...window.history.state, astraListening: true }, "");
        pushedHistoryRef.current = true;
      } catch {
        /* ignore */
      }
      a.pause();
      setLeaveTarget("sanctuary");
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!a.paused) event.preventDefault();
    };

    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
      if (followTimerRef.current) clearTimeout(followTimerRef.current);
      abortRef.current?.abort();
      a.onplay = null;
      a.onpause = null;
      a.ontimeupdate = null;
      a.onended = null;
      a.pause();
      revokeUrls();
    };
  }, [revokeUrls]);

  // Attach timeupdate / ended handlers.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !lesson) return;

    a.ontimeupdate = () => {
      const t = a.currentTime;
      if (!scrubbingRef.current) setTime(t);

      const lr = loopRangeRef.current;
      if (lr && !scrubbingRef.current && t >= lr.end) {
        a.currentTime = lr.start;
        setTime(lr.start);
        return;
      }

      if (part !== "main") return;

      const stop = lesson.main.challengePauseAt;
      if (t < stop - 1) {
        askedRef.current = false;
        setAsk((prev) => (prev ? null : prev));
      } else if (answerMode && !askedRef.current && t >= stop && t < stop + 1.5) {
        askedRef.current = true;
        a.pause();
        setAsk("choose");
      } else if (t >= lesson.main.answerAt) {
        setAsk((prev) => (prev ? null : prev));
      }

      const sec = Math.floor(t);
      if (sec !== lastSavedSecRef.current && sec >= 0 && t < lesson.main.duration - 1) {
        lastSavedSecRef.current = sec;
        writeStorage(activeEntry.saveKey, String(sec));
      }
    };

    a.onended = () => {
      if (part === "hint") {
        setAsk("hinted");
        return;
      }
      writeStorage(activeEntry.saveKey, null);
      writeStorage(activeEntry.completedKey, "true");
      setSelectedId(null); // finished: let the big card move on
      lastSavedSecRef.current = -1;
      setAsk(null);
      setLoopCue(false);
      setPlaying(false);
      setProgressRev((r) => r + 1);
      setView("complete");
    };
  }, [lesson, part, answerMode, activeEntry.saveKey, activeEntry.completedKey]);

  // Smoothly center the active line in the stage — unless the learner manually scrolled.
  useEffect(() => {
    if (view !== "player" || followPaused || !track) return;
    const box = lyricsRef.current;
    const el = box?.children[activeCueIndex] as HTMLElement | undefined;
    if (!box || !el) return;
    autoScrollingRef.current = true;
    const centerTop = Math.max(0, el.offsetTop - (box.clientHeight - el.offsetHeight) * 0.44);
    box.scrollTo({ top: centerTop, behavior: reduceMotion ? "auto" : "smooth" });
    const clear = window.setTimeout(() => {
      autoScrollingRef.current = false;
    }, reduceMotion ? 60 : 720);
    return () => window.clearTimeout(clear);
  }, [activeCueIndex, part, lesson, view, followPaused, reduceMotion, track]);

  const pauseAutoFollow = useCallback(() => {
    setFollowPaused(true);
    if (followTimerRef.current) clearTimeout(followTimerRef.current);
    followTimerRef.current = setTimeout(() => setFollowPaused(false), 5500);
  }, []);

  const resumeAutoFollow = useCallback(() => {
    if (followTimerRef.current) clearTimeout(followTimerRef.current);
    setFollowPaused(false);
  }, []);

  const seekBy = useCallback(
    (delta: number) => {
      const a = audioRef.current;
      if (!a || !track) return;
      const next = clampTime((a.src ? a.currentTime : time) + delta, track.duration);
      setTime(next);
      if (a.src) a.currentTime = next;
    },
    [track, time],
  );

  const jumpCue = useCallback(
    (delta: number) => {
      if (!track || track.cues.length === 0) return;
      const nextIdx = Math.min(Math.max(0, activeCueIndexRef.current + delta), track.cues.length - 1);
      const cue = track.cues[nextIdx];
      if (!cue) return;
      resumeAutoFollow();
      setTime(cue.start);
      const a = audioRef.current;
      if (a?.src) a.currentTime = cue.start;
    },
    [track, resumeAutoFollow],
  );

  // Keyboard shortcuts while listening.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && leaveTarget) {
        event.preventDefault();
        setLeaveTarget(null);
        return;
      }
      if (view !== "player" || leaveTarget) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      const interactive = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || target?.isContentEditable;
      if (event.code === "Space" && !interactive) {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowLeft" && tag !== "INPUT") {
        event.preventDefault();
        if (event.shiftKey) seekBy(-5);
        else jumpCue(-1);
      } else if (event.key === "ArrowRight" && tag !== "INPUT") {
        event.preventDefault();
        if (event.shiftKey) seekBy(5);
        else jumpCue(1);
      } else if ((event.key === "r" || event.key === "R") && !interactive) {
        event.preventDefault();
        setLoopCue((v) => !v);
      } else if ((event.key === "m" || event.key === "M") && !interactive) {
        event.preventDefault();
        setMuted((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, leaveTarget, togglePlay, seekBy, jumpCue]);

  const confirmLeave = useCallback(
    (dest: "shelf" | "sanctuary") => {
      setLeaveTarget(null);
      audioRef.current?.pause();
      if (dest === "shelf") {
        setView("shelf");
        setProgressRev((r) => r + 1);
      } else {
        if (pushedHistoryRef.current && window.history.state?.astraListening) {
          pushedHistoryRef.current = false;
          try {
            window.history.replaceState({ ...window.history.state, astraListening: undefined }, "");
          } catch {
            /* ignore */
          }
        }
        onBack();
      }
    },
    [onBack],
  );

  const requestLeave = (dest: "shelf" | "sanctuary") => {
    if (view === "player" && playing) {
      audioRef.current?.pause();
      setLeaveTarget(dest);
      return;
    }
    confirmLeave(dest);
  };

  const togglePeek = (cueKey: string) => {
    setPeekedCues((prev) => {
      const next = new Set(prev);
      if (next.has(cueKey)) next.delete(cueKey);
      else next.add(cueKey);
      return next;
    });
  };

  const replayChallengeClip = () => {
    if (!lesson) return;
    const startAt = getChallengeReplayStart(lesson);
    if (startAt === null) return;
    askedRef.current = false;
    setAsk(null);
    startPlayback("main", startAt, true);
  };

  const returnFromHint = () => {
    if (!lesson) return;
    askedRef.current = true;
    startPlayback("main", lesson.main.challengePauseAt, false);
    setAsk("hinted");
  };

  const handleRestartFromComplete = () => {
    writeStorage(activeEntry.saveKey, null);
    askedRef.current = false;
    setAsk(null);
    setPeekedCues(new Set());
    setLoopCue(false);
    setFollowPaused(false);
    setView("player");
    startPlayback("main", 0, true);
  };

  // Big card: the picked lesson, else a half-heard one, else the first unheard one, else the latest
  const featured =
    LESSON_CATALOG.find((item) => item.id === selectedId) ??
    LESSON_CATALOG.find((item) => readSavedSeconds(item.saveKey) > 0) ??
    LESSON_CATALOG.find((item) => !readCompleted(item.completedKey)) ??
    LESSON_CATALOG[LESSON_CATALOG.length - 1];
  const featuredSaved = useMemo(() => readSavedSeconds(featured.saveKey), [featured.saveKey, progressRev]);
  const featuredDone = useMemo(() => readCompleted(featured.completedKey), [featured.completedKey, progressRev]);
  const featuredPct = getProgressPercent(featuredSaved, featured.durationSec);
  const displayTitle = lesson ? cleanLessonTitle(lesson.title) : activeEntry.title;
  const duration = track?.duration ?? activeEntry.durationSec;
  const scrubPct = duration > 0 ? Math.min(100, Math.max(0, (time / duration) * 100)) : 0;
  const challengeMarkerPct =
    lesson && part === "main" && lesson.main.duration > 0
      ? Math.min(98, Math.max(2, (lesson.main.challengePauseAt / lesson.main.duration) * 100))
      : null;

  const portraitSrc = part === "hint" ? astraHintImg : activeEntry.cover ?? astraListenImg;
  const portraitAlt = part === "hint" ? "Astra leaning in with a gentle hint" : "Astra quietly listening to the stars";
  const completeMessage = lesson?.completeMessage ?? activeEntry.completeMessage;
  const challengePrompt = lesson?.challengePrompt ?? activeEntry.challengePrompt;

  return (
    <div className="lr-shell" data-fx={effectiveFx} data-glass={panelGlass}>
      {/* Top Bar */}
      <header className="lr-topbar">
        <div className="lr-topbar__left">
          <motion.button
            type="button"
            className="lr-nav-pill"
            whileTap={tapScale}
            onClick={() => requestLeave(view === "shelf" ? "sanctuary" : "shelf")}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{view === "shelf" ? "Sanctuary" : "Lessons"}</span>
          </motion.button>
          <span className="lr-topbar__divider" aria-hidden="true" />
          <h2 className="lr-topbar__title">Listening Room</h2>
        </div>

        <motion.button
          type="button"
          className={`lr-glass-chip${panelGlass === "frosted" ? " is-frosted" : ""}`}
          whileTap={tapScale}
          onClick={togglePanelGlass}
          aria-pressed={panelGlass === "frosted"}
          title="Panel transparency (shared with Profile)"
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="lr-glass-chip__word">{panelGlass === "frosted" ? "Frosted Blur" : "Clear Glass"}</span>
        </motion.button>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {/* ───────── VIEW 1: LESSON SHELF (Profile Hero Rhythm) ───────── */}
        {view === "shelf" && (
          <motion.section
            key="shelf"
            className="lr-shelf"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0.14 : 0.28, ease: VIEW_EASE }}
          >
            <div ref={heroRef} className="lr-glass-hero lr-hero lr-sheen">
              <div className="lr-panel-bg" aria-hidden="true">
                <div className="lr-aurora" />
                <span className="lr-watermark">聴</span>
              </div>

              <div className="lr-hero__copy">
                <div className="lr-eyebrow-row">
                  <p className="lr-eyebrow">Audio Lesson</p>
                  <span className="lr-chip">{featured.durationLabel}</span>
                  {featuredDone && (
                    <span className="lr-chip lr-chip--done">
                      <Check className="w-3 h-3" aria-hidden="true" /> Listened
                    </span>
                  )}
                </div>

                <h3 className="lr-hero__title">{featured.title}</h3>
                <p className="lr-hero__jp">{featured.jpSubtitle}</p>
                <p className="lr-hero__desc">{featured.description}</p>

                {featuredSaved > 0 && loadPct === null && (
                  <div className="lr-resume">
                    <div className="lr-resume__track">
                      <div className="lr-resume__fill" style={{ width: `${featuredPct}%` }} />
                    </div>
                    <span className="lr-resume__label">
                      Saved at {formatClock(featuredSaved)} · {featuredPct}% complete
                    </span>
                  </div>
                )}

                {loadPct !== null ? (
                  <div className="lr-loader" role="status" aria-live="polite">
                    <div className="lr-loader__track">
                      <div className="lr-loader__fill" style={{ width: `${loadPct}%` }} />
                    </div>
                    <span className="lr-loader__text">Preparing lesson audio… {loadPct}%</span>
                  </div>
                ) : (
                  <div className="lr-hero__actions">
                    <motion.button
                      type="button"
                      className="lr-btn-primary"
                      whileTap={tapScale}
                      onClick={() => openLesson(featured, false)}
                    >
                      <Headphones className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {featuredSaved > 0
                          ? `Continue from ${formatClock(featuredSaved)}`
                          : featuredDone
                            ? "Listen again"
                            : "Start listening"}
                      </span>
                    </motion.button>

                    {featuredSaved > 0 && (
                      <motion.button
                        type="button"
                        className="lr-btn-ghost"
                        whileTap={tapScale}
                        onClick={() => openLesson(featured, true)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Start over</span>
                      </motion.button>
                    )}
                  </div>
                )}

                {loadError && (
                  <p role="alert" className="lr-error">
                    The lesson didn’t load. Check your connection and try again.
                  </p>
                )}
              </div>

              <div className="lr-hero__arch">
                <img src={featured.cover ?? astraListenImg} alt="Astra in the Listening Room" decoding="async" />
              </div>
            </div>

            {LESSON_UNITS.map((unit) => {
              const lessons = LESSON_CATALOG.filter((item) => unit.lessonIds.includes(item.id));
              const heard = lessons.filter((item) => readCompleted(item.completedKey)).length;
              return (
                <section key={unit.id} className="lr-glass-card lr-unit" aria-labelledby={`${unit.id}-title`}>
                  <header className="lr-unit__head">
                    <div>
                      <h3 id={`${unit.id}-title`} className="lr-unit__title">{unit.title}</h3>
                      <p className="lr-unit__summary">{unit.summary}</p>
                    </div>
                    <p className="lr-unit__count">{heard} of {lessons.length} heard</p>
                    {/* One star per lesson; it lights once that lesson has been heard */}
                    <div className="lr-unit__stars" role="img" aria-label={`${heard} of ${lessons.length} lessons heard`}>
                      {lessons.map((item) => (
                        <span key={item.id} className={readCompleted(item.completedKey) ? "is-lit" : ""} aria-hidden="true">★</span>
                      ))}
                    </div>
                  </header>

                  <ol className="lr-unit__list">
                    {lessons.map((item) => {
                      const saved = readSavedSeconds(item.saveKey);
                      const done = readCompleted(item.completedKey);
                      const loading = loadPct !== null && activeEntry.id === item.id;
                      const [number, name] = item.title.split(": ");
                      return (
                        <li key={item.id}>
                          {/* Wide screens: this lesson's star in the constellation above its card */}
                          <span className={`lr-unit__star${done ? " is-lit" : ""}`} aria-hidden="true">★</span>
                          <motion.button
                            type="button"
                            whileTap={tapScale}
                            className={`lr-unit__row${item.id === featured.id ? " is-next" : ""}`}
                            aria-pressed={item.id === featured.id}
                            onClick={() => {
                              if (loadPct !== null) return; // the big card is busy loading
                              setSelectedId(item.id);
                              setLoadError(false);
                              heroRef.current?.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
                            }}
                          >
                            <span className="lr-unit__num" aria-label={number}>{number.replace("Lesson ", "")}</span>
                            <span className="lr-unit__name">
                              <strong>{name}</strong>
                              <span>{item.jpSubtitle}</span>
                            </span>
                            <span className="lr-unit__meta">
                              {done && <Check className="w-3.5 h-3.5 lr-unit__check" aria-label="Listened" />}
                              {loading ? `${loadPct}%` : !done && saved > 0 ? `at ${formatClock(saved)}` : item.durationLabel}
                            </span>
                          </motion.button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}

            <p className="lr-shelf-credit">Voices crafted with ElevenLabs</p>
          </motion.section>
        )}

        {/* ───────── VIEW 2: STARLIGHT LYRIC STAGE ───────── */}
        {view === "player" && track && (
          <motion.section
            key="player"
            className="lr-player-layout"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0.14 : 0.3, ease: VIEW_EASE }}
          >
            {/* Layer 1: Floating Now-Playing Header Bar */}
            <div className="lr-glass-card lr-nowbar">
              <div className="lr-nowbar__track">
                <div className={`lr-mini-arch-wrap${playing ? " is-playing" : ""}`}>
                  <div className="lr-mini-halo" aria-hidden="true" />
                  <div className="lr-mini-arch">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.img
                        key={part}
                        src={portraitSrc}
                        alt={portraitAlt}
                        decoding="async"
                        initial={{ opacity: 0, scale: 1.05 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: reduceMotion ? 0.1 : 0.28 }}
                      />
                    </AnimatePresence>
                  </div>
                </div>

                <div className="lr-nowbar__meta">
                  <h3 className="lr-nowbar__title">{displayTitle}</h3>
                  <div className="lr-nowbar__sub">
                    <span>{activeEntry.jpSubtitle}</span>
                    <div className={`lr-eq${playing ? " is-playing" : ""}`} aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                    <span className={`lr-chip${part === "hint" ? " lr-chip--hint" : ""}`}>
                      {part === "hint" ? "Astra's Hint" : playing ? "Listening" : "Paused"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lr-nowbar__controls">
                {/* Sliding Subtitle Mode Control */}
                <div className="lr-seg" role="group" aria-label="Subtitle mode">
                  {(
                    [
                      { id: "full", label: "Full" },
                      { id: "script", label: "Script" },
                      { id: "ear", label: "Ear" },
                    ] as const
                  ).map((opt) => {
                    const active = subtitleMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        className={`lr-seg__btn${active ? " is-active" : ""}`}
                        onClick={() => setSubtitleMode(opt.id)}
                      >
                        {active && (
                          <motion.span
                            layoutId="lr-sub-mode-pill"
                            className="lr-seg__pill"
                            transition={reduceMotion ? { duration: 0 } : PILL_SPRING}
                          />
                        )}
                        <span className="lr-seg__label">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  whileTap={tapScale}
                  className="lr-size-pill"
                  aria-pressed={subtitleSize === "lg"}
                  aria-label="Toggle larger lyrics"
                  onClick={() => setSubtitleSize((s) => (s === "md" ? "lg" : "md"))}
                >
                  {subtitleSize === "lg" ? "A+" : "A"}
                </motion.button>

                <motion.button
                  type="button"
                  role="switch"
                  whileTap={tapScale}
                  aria-checked={answerMode}
                  title="Automatically pause at the challenge so you can try answering"
                  className="lr-switch-pill"
                  onClick={() => setAnswerMode((v) => !v)}
                >
                  <span>Challenge pause</span>
                  <span className="lr-switch__track" aria-hidden="true">
                    <span className="lr-switch__thumb" />
                  </span>
                </motion.button>
              </div>
            </div>

            {/* Layer 2: Wide Centerpiece Kinetic Lyric Stage */}
            <div className={`lr-glass-hero lr-stage${playing ? " is-playing" : ""}`}>
              <div className="lr-panel-bg" aria-hidden="true">
                <div className="lr-aurora lr-aurora--stage" />
                <span className="lr-watermark lr-watermark--stage">音</span>
              </div>

              <AnimatePresence initial={false}>
                {part === "hint" && (
                  <motion.div
                    className="lr-hint-strip"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-natural-clay" aria-hidden="true" />
                      Astra’s hint clip
                    </span>
                    <motion.button
                      type="button"
                      whileTap={tapScale}
                      className="lr-btn-ghost"
                      style={{ minHeight: 32, padding: "0 12px", fontSize: "0.72rem" }}
                      onClick={returnFromHint}
                    >
                      Back to lesson
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="lr-lyrics-wrap">
                <div
                  ref={lyricsRef}
                  className="lr-lyrics"
                  data-size={subtitleSize}
                  onWheel={pauseAutoFollow}
                  onTouchMove={pauseAutoFollow}
                  onScroll={() => {
                    if (!autoScrollingRef.current) pauseAutoFollow();
                  }}
                >
                  {track.cues.map((cue, i) => {
                    const distance = Math.abs(i - activeCueIndex);
                    const isActive = distance === 0;
                    const stateClass =
                      isActive ? "is-active" : distance === 1 ? "is-near" : distance === 2 ? "is-mid" : "is-far";
                    const study = isJapaneseStudyCue(cue);
                    const cueKey = `${part}-${i}`;
                    const isPeeked = peekedCues.has(cueKey);
                    const spoilerLocked =
                      lesson !== null &&
                      isChallengeSpoilerCue(
                        cue,
                        track,
                        part,
                        lesson.main.challengePauseAt,
                        lesson.main.answerAt,
                        time,
                      );
                    const earVeiled = subtitleMode === "ear" && !isPeeked;
                    const showSub =
                      cue.sub.trim().length > 0 &&
                      subtitleMode === "full" &&
                      (!spoilerLocked || isPeeked);

                    return (
                      <div
                        key={cueKey}
                        className={`lr-cue ${stateClass}${study ? " is-study" : ""}${earVeiled ? " is-veiled" : ""}`}
                      >
                        <button
                          type="button"
                          className="lr-cue__btn"
                          onClick={() => {
                            if (subtitleMode === "ear" && !isPeeked) {
                              togglePeek(cueKey);
                              return;
                            }
                            resumeAutoFollow();
                            startPlayback(part, cue.start, true);
                          }}
                        >
                          <span className="lr-cue__text">
                            {study && (
                              <span className="lr-cue__bracket lr-cue__bracket--l" aria-hidden="true">
                                「
                              </span>
                            )}
                            {cue.text}
                            {study && (
                              <span className="lr-cue__bracket lr-cue__bracket--r" aria-hidden="true">
                                」
                              </span>
                            )}
                          </span>
                          {showSub && <span className="lr-cue__sub">{cue.sub}</span>}
                        </button>

                        {/* 60fps kinetic timing underline (only active line mounts the sweep ref) */}
                        <div className="lr-cue__sweep" aria-hidden="true">
                          <div
                            ref={isActive ? activeSweepRef : null}
                            className="lr-cue__sweep-fill"
                          />
                        </div>

                        {spoilerLocked && !isPeeked && subtitleMode === "full" && (
                          <motion.button
                            type="button"
                            whileTap={tapScale}
                            className="lr-spoiler-chip"
                            onClick={() => togglePeek(cueKey)}
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            <span>Challenge · tap to peek</span>
                          </motion.button>
                        )}
                        {spoilerLocked && isPeeked && subtitleMode === "full" && (
                          <motion.button
                            type="button"
                            whileTap={tapScale}
                            className="lr-spoiler-chip"
                            onClick={() => togglePeek(cueKey)}
                          >
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                            <span>Hide hint</span>
                          </motion.button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <AnimatePresence>
                  {followPaused && (
                    <motion.button
                      type="button"
                      className="lr-follow-pill"
                      initial={{ opacity: 0, y: 8, x: "-50%" }}
                      animate={{ opacity: 1, y: 0, x: "-50%" }}
                      exit={{ opacity: 0, y: 6, x: "-50%" }}
                      transition={{ duration: 0.2 }}
                      onClick={resumeAutoFollow}
                    >
                      Follow along
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Animated Challenge Banner (appears smoothly between stage and deck) */}
            <AnimatePresence initial={false}>
              {ask && lesson && (
                <motion.div
                  className="lr-glass-card lr-challenge"
                  role="status"
                  aria-live="polite"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
                  transition={{ duration: reduceMotion ? 0.12 : 0.26, ease: VIEW_EASE }}
                >
                  <p className="lr-challenge__text">
                    <span className="lr-challenge__eyebrow">Your Turn</span>
                    {challengePrompt}
                  </p>
                  <div className="lr-challenge__actions">
                    <motion.button
                      type="button"
                      whileTap={tapScale}
                      className="lr-btn-primary"
                      onClick={() => {
                        setAsk(null);
                        startPlayback("main", lesson.main.answerAt, true);
                      }}
                    >
                      Got it — hear answer
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={tapScale}
                      className="lr-btn-ghost"
                      onClick={replayChallengeClip}
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Replay clip</span>
                    </motion.button>
                    {ask === "choose" && part === "main" && (
                      <motion.button
                        type="button"
                        whileTap={tapScale}
                        className="lr-btn-ghost"
                        onClick={() => startPlayback("hint", 0, true)}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-natural-clay" aria-hidden="true" />
                        <span>Ask Astra for a hint</span>
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Layer 3: Floating Glass Transport Deck */}
            <div className="lr-glass-card lr-deck">
              <div className="lr-scrub">
                <span>{formatClock(time)}</span>
                <div className="lr-scrub__rail">
                  <input
                    type="range"
                    aria-label="Lesson position"
                    className="lr-range"
                    style={{ "--lr-pct": `${scrubPct}%` } as React.CSSProperties}
                    min={0}
                    max={duration}
                    step={0.1}
                    value={Math.min(time, duration)}
                    onPointerDown={() => {
                      scrubbingRef.current = true;
                    }}
                    onPointerUp={() => {
                      scrubbingRef.current = false;
                    }}
                    onPointerCancel={() => {
                      scrubbingRef.current = false;
                    }}
                    onBlur={() => {
                      scrubbingRef.current = false;
                    }}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setTime(next);
                      if (audioRef.current?.src) audioRef.current.currentTime = next;
                    }}
                  />
                  {challengeMarkerPct !== null && (
                    <span
                      className="lr-marker"
                      style={{ left: `${challengeMarkerPct}%` }}
                      title="Challenge pause point"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span>{formatClock(duration)}</span>
              </div>

              <div className="lr-deck-row">
                <div className="lr-deck-left">
                  <motion.button
                    type="button"
                    whileTap={tapScale}
                    className="lr-icon-btn"
                    aria-pressed={loopCue}
                    aria-label="Repeat current line"
                    title="Repeat current line (R)"
                    onClick={() => setLoopCue((v) => !v)}
                  >
                    <Repeat1 className="w-4 h-4" aria-hidden="true" />
                    <span>Loop line</span>
                  </motion.button>
                </div>

                <div className="lr-transport">
                  <motion.button
                    type="button"
                    whileTap={tapScale}
                    className="lr-icon-btn"
                    aria-label="Previous line"
                    onClick={() => jumpCue(-1)}
                  >
                    <SkipBack className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={tapScale}
                    className="lr-icon-btn"
                    aria-label="Back 10 seconds"
                    onClick={() => seekBy(-10)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>10</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={reduceMotion ? undefined : { scale: 0.92 }}
                    className="lr-play-btn"
                    aria-label={playing ? "Pause" : "Play"}
                    onClick={togglePlay}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={playing ? "pause" : "play"}
                        initial={{ opacity: 0, scale: 0.72 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.72 }}
                        transition={{ duration: reduceMotion ? 0.08 : 0.14 }}
                        style={{ display: "grid", placeItems: "center" }}
                      >
                        {playing ? (
                          <Pause className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Play className="w-5 h-5 translate-x-[1px]" aria-hidden="true" />
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={tapScale}
                    className="lr-icon-btn"
                    aria-label="Forward 10 seconds"
                    onClick={() => seekBy(10)}
                  >
                    <span>10</span>
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={tapScale}
                    className="lr-icon-btn"
                    aria-label="Next line"
                    onClick={() => jumpCue(1)}
                  >
                    <SkipForward className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                </div>

                <div className="lr-deck-right">
                  {/* Sliding Speed Selector */}
                  <div className="lr-seg" role="group" aria-label="Playback speed">
                    {PLAYBACK_RATES.map((r) => {
                      const active = rate === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          aria-pressed={active}
                          className={`lr-seg__btn${active ? " is-active" : ""}`}
                          style={{ paddingInline: 10 }}
                          onClick={() => setRate(r)}
                        >
                          {active && (
                            <motion.span
                              layoutId="lr-rate-pill"
                              className="lr-seg__pill"
                              transition={reduceMotion ? { duration: 0 } : PILL_SPRING}
                            />
                          )}
                          <span className="lr-seg__label">{r}×</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lr-vol">
                    <motion.button
                      type="button"
                      whileTap={tapScale}
                      className="lr-icon-btn"
                      style={{ minWidth: 34, height: 34, padding: 0 }}
                      aria-label={muted ? "Unmute" : "Mute"}
                      onClick={() => setMuted((v) => !v)}
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </motion.button>
                    <input
                      type="range"
                      aria-label="Volume"
                      className="lr-range lr-vol__range"
                      style={{ "--lr-pct": `${(muted ? 0 : volume) * 100}%` } as React.CSSProperties}
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(event) => {
                        const v = Number(event.target.value);
                        setVolume(v);
                        if (v > 0 && muted) setMuted(false);
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* ───────── VIEW 3: COMPLETED LESSON CELEBRATION ───────── */}
        {view === "complete" && (
          <motion.section
            key="complete"
            className="lr-glass-hero lr-complete lr-sheen"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0.14 : 0.34, ease: VIEW_EASE }}
          >
            <div className="lr-panel-bg" aria-hidden="true">
              <div className="lr-aurora" />
              <span className="lr-watermark">完</span>
            </div>

            <div className="lr-complete__stage">
              <img src={ASTRA_CELEBRATE_SRC} alt="Astra celebrating your completed lesson" decoding="async" />
            </div>

            <div className="lr-complete__ornament" aria-hidden="true">
              <span className="lr-complete__line" />
              <span className="text-xs">✦</span>
              <span className="lr-complete__line" />
            </div>

            <p className="lr-eyebrow">Lesson Complete</p>
            <h3 className="lr-complete__title">Well listened, scholar.</h3>
            <p className="lr-complete__message">{completeMessage}</p>

            <div className="lr-complete__meta">
              <span className="lr-chip">{displayTitle}</span>
              <span className="lr-chip">{activeEntry.durationLabel}</span>
              <span className="lr-chip lr-chip--done">
                <Check className="w-3 h-3" aria-hidden="true" /> Listened
              </span>
            </div>

            <div className="lr-complete__actions">
              <motion.button
                type="button"
                whileTap={tapScale}
                className="lr-btn-primary"
                onClick={handleRestartFromComplete}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Listen again</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={tapScale}
                className="lr-btn-ghost"
                onClick={() => setView("shelf")}
              >
                Back to lessons
              </motion.button>
              <motion.button
                type="button"
                whileTap={tapScale}
                className="lr-btn-ghost"
                onClick={() => confirmLeave("sanctuary")}
              >
                Return to Sanctuary
              </motion.button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Leave Confirmation Dialog */}
      <AnimatePresence>
        {leaveTarget && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Leave the lesson?"
            className="lr-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.2 }}
          >
            <motion.div
              className="lr-modal"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: reduceMotion ? 0.1 : 0.24, ease: VIEW_EASE }}
            >
              <h3 className="lr-modal__title">Leave the lesson?</h3>
              <p className="lr-modal__body">
                Your place at {formatClock(time)} is saved automatically so you can pick right back up.
              </p>
              <div className="lr-modal__actions">
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  className="lr-btn-primary"
                  onClick={() => {
                    setLeaveTarget(null);
                    togglePlay();
                  }}
                >
                  Keep listening
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  className="lr-btn-ghost"
                  onClick={() => confirmLeave(leaveTarget)}
                >
                  Leave
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
