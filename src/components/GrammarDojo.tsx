// src/components/GrammarDojo.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Grammar Dojo Remake — Direction A: "Ink & Starlight Folio".
// Open-stage translucent glass matching Profile (Celestial Sanctuary) &
// Listening Room (Starlight Lyric Stage):
//   1. Curriculum Atlas (hero progress + search + 5 chapter bands, zero clipping)
//   2. Focused Lesson Desk (interactive blueprint, kana/romaji/EN recall toggles,
//      hairline examples, expandable word-role ribbon, contrast, inline quick check)
//   3. Practice Stage (delegated to GrammarDojoPractice.tsx)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import {
  PREFERENCE_CHANGED_EVENT,
  notifyPreferenceChanged,
  readComponentPreferences,
} from "../preferences";
import {
  GRAMMAR_CHAPTERS,
  GRAMMAR_ROLE_META,
  readStudiedPatternIds,
  writeStudiedPatternIds,
  type GrammarExample,
  type GrammarPattern,
  type GrammarRole,
  type PracticeScopeId,
} from "../grammar/grammarTypes";
import {
  GRAMMAR_CHAPTER_BY_ID,
  GRAMMAR_PATTERNS,
  GRAMMAR_PATTERN_BY_ID,
  filterGrammarPatterns,
  getAdjacentPatterns,
  getPatternsByChapter,
} from "../grammar/grammarCurriculum";
import {
  ROLE_HINT_COPY,
  getChapterWatermarkKanji,
  getPatternAccuracy,
  getRecommendedResumePattern,
  getWeakPatternIds,
  isPatternWeak,
  readGrammarMeta,
  recordGrammarAttempt,
  writeGrammarMeta,
  type GrammarMetaState,
} from "../grammar/grammarProgress";
import GrammarDojoPractice from "./GrammarDojoPractice";
import {
  PANEL_GLASS_KEY,
  readPanelGlass,
  renderHighlightedSentence,
  writePanelGlass,
  type DojoFxIntensity,
  type PanelGlassMode,
} from "./grammar/grammarDisplay";
import "./grammar/grammar-dojo.css";

export interface GrammarDojoProps {
  onBack: () => void;
  onAwardXP: (amount: number) => void;
  speakJapanese: (phrase: string) => void;
  bgIntensity?: DojoFxIntensity;
}

type DojoView = "atlas" | "lesson" | "practice";
type AtlasFilter = "all" | "unstudied" | "studied" | "weak";

const ASTRA_FOCUSED = "/assets/quiz/atelier/astra-focused-420.webp";
const ASTRA_PLEASED = "/assets/quiz/atelier/astra-pleased-420.webp";
const ASTRA_CELEBRATE = "/assets/quiz/atelier/astra-celebrate-420.webp";

const LEGEND_ROLES: GrammarRole[] = ["topic", "context", "particle", "action"];

function ExampleRow({
  example,
  patternId,
  index,
  showKana,
  showRomaji,
  showEnglish,
  englishRevealed,
  isExpanded,
  highlightedRole,
  onToggleExpand,
  onRevealEnglish,
  onToggleRole,
  speakJapanese,
}: {
  example: GrammarExample;
  patternId: string;
  index: number;
  showKana: boolean;
  showRomaji: boolean;
  showEnglish: boolean;
  englishRevealed: boolean;
  isExpanded: boolean;
  highlightedRole: GrammarRole | null;
  onToggleExpand: () => void;
  onRevealEnglish: () => void;
  onToggleRole: (role: GrammarRole) => void;
  speakJapanese: (phrase: string) => void;
  key?: React.Key;
}) {
  const prefersReducedMotion = useReducedMotion();
  const hasDistinctKana = example.reading.trim() !== example.japanese.trim();
  const meaningVisible = showEnglish || englishRevealed;

  return (
    <div className="gd-ex-row">
      <div className="gd-ex-main">
        <div className="gd-ex-copy">
          <span className="gd-ex-num">0{index + 1}</span>
          <div className="gd-ex-lines">
            <p className="gd-ex-jp select-text">
              {renderHighlightedSentence(example.japanese, patternId)}
            </p>
            {showKana && hasDistinctKana && (
              <p className="gd-ex-kana select-text">{example.reading}</p>
            )}
            {showRomaji && (
              <p className="gd-ex-romaji select-text">{example.romaji}</p>
            )}
            {meaningVisible ? (
              <p className="gd-ex-en">{example.english}</p>
            ) : (
              <button
                type="button"
                className="gd-peek-btn"
                onClick={onRevealEnglish}
              >
                <Eye size={11} style={{ display: "inline", marginRight: 5, verticalAlign: -1 }} aria-hidden="true" />
                Tap to reveal meaning
              </button>
            )}
          </div>
        </div>

        <div className="gd-ex-controls">
          <button
            type="button"
            className="gd-btn-ghost"
            style={{ minHeight: 36, padding: "0 12px", fontSize: "0.74rem" }}
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
          >
            <span>Break down</span>
            <ChevronDown
              size={14}
              style={{
                transform: isExpanded ? "rotate(180deg)" : "none",
                transition: prefersReducedMotion ? "none" : "transform 160ms ease",
              }}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            className="gd-icon-btn"
            style={{ width: 36, height: 36 }}
            onClick={() => speakJapanese(example.japanese)}
            title={`Listen: ${example.japanese}`}
            aria-label={`Listen to ${example.japanese}`}
          >
            <Volume2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: "hidden" }}
          >
            <div className="gd-seg-ribbon">
              {example.segments.map((seg, segIdx) => {
                const roleMeta = GRAMMAR_ROLE_META[seg.role];
                const isMatch = highlightedRole === seg.role;
                const isDim = highlightedRole !== null && !isMatch;
                return (
                  <button
                    key={`${seg.text}-${segIdx}`}
                    type="button"
                    data-role={seg.role}
                    className={`gd-seg-chip${isMatch ? " is-active" : ""}${isDim ? " is-dim" : ""}`}
                    onClick={() => {
                      speakJapanese(seg.text);
                      onToggleRole(seg.role);
                    }}
                    title={`Listen to "${seg.text}" · ${roleMeta.label}`}
                  >
                    <span className="gd-seg-chip__role">{roleMeta.shortLabel}</span>
                    <span className="gd-seg-chip__text select-text">{seg.text}</span>
                    {showRomaji && (
                      <span className="gd-seg-chip__romaji select-text">{seg.romaji}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GrammarDojo({
  onBack,
  onAwardXP,
  speakJapanese,
  bgIntensity = "medium",
}: GrammarDojoProps) {
  const prefersReducedMotion = useReducedMotion();
  const effectiveFx: DojoFxIntensity = prefersReducedMotion ? "low" : bgIntensity;
  const topRef = useRef<HTMLDivElement | null>(null);

  // ── Shared glass mode (synced with Profile & Listening Room) ───────────────
  const [panelGlass, setPanelGlass] = useState<PanelGlassMode>(() => readPanelGlass());

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PANEL_GLASS_KEY) setPanelGlass(readPanelGlass());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const togglePanelGlass = () => {
    setPanelGlass((prev) => {
      const next: PanelGlassMode = prev === "clear" ? "frosted" : "clear";
      writePanelGlass(next);
      return next;
    });
  };

  // ── Progress & Preferences ─────────────────────────────────────────────────
  const [studiedIds, setStudiedIds] = useState<Set<string>>(() =>
    readStudiedPatternIds()
  );
  const [meta, setMeta] = useState<GrammarMetaState>(() => readGrammarMeta());
  const [showRomaji, setShowRomaji] = useState<boolean>(
    () => readComponentPreferences().showRomaji
  );

  useEffect(() => {
    const syncRomaji = () => setShowRomaji(readComponentPreferences().showRomaji);
    window.addEventListener(PREFERENCE_CHANGED_EVENT, syncRomaji);
    return () => window.removeEventListener(PREFERENCE_CHANGED_EVENT, syncRomaji);
  }, []);

  const updateMeta = useCallback((updater: (prev: GrammarMetaState) => GrammarMetaState) => {
    setMeta((prev) => {
      const next = updater(prev);
      writeGrammarMeta(next);
      return next;
    });
  }, []);

  const handleToggleRomaji = () => {
    setShowRomaji((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("astra_show_romaji", String(next));
      } catch {
        /* Ignore storage errors; in-memory state still updates. */
      }
      notifyPreferenceChanged();
      return next;
    });
  };

  const handleToggleKana = () => {
    updateMeta((prev) => ({ ...prev, showKana: !prev.showKana }));
  };

  const handleToggleEnglish = () => {
    updateMeta((prev) => ({ ...prev, showEnglish: !prev.showEnglish }));
    setRevealedEnglish(new Set());
  };

  const handleToggleStudied = (patternId: string) => {
    setStudiedIds((prev) => {
      const next = new Set<string>(prev);
      if (next.has(patternId)) next.delete(patternId);
      else next.add(patternId);
      writeStudiedPatternIds(next);
      return next;
    });
  };

  const handleMarkStudied = useCallback((patternId: string) => {
    setStudiedIds((prev) => {
      if (prev.has(patternId)) return prev;
      const next = new Set<string>(prev);
      next.add(patternId);
      writeStudiedPatternIds(next);
      return next;
    });
  }, []);

  const handleRecordAttempt = useCallback(
    (patternId: string, isCorrect: boolean) => {
      updateMeta((prev) => recordGrammarAttempt(prev, patternId, isCorrect, Date.now()));
    },
    [updateMeta]
  );

  // ── Navigation & Lesson Interactive State ──────────────────────────────────
  const [view, setView] = useState<DojoView>("atlas");
  const [activePatternId, setActivePatternId] = useState<string>(
    () => getRecommendedResumePattern(GRAMMAR_PATTERNS, studiedIds, meta.lastPatternId).id
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [atlasFilter, setAtlasFilter] = useState<AtlasFilter>("all");

  const [expandedExamples, setExpandedExamples] = useState<Set<number>>(() => new Set());
  const [revealedEnglish, setRevealedEnglish] = useState<Set<number>>(() => new Set());
  const [highlightedRole, setHighlightedRole] = useState<GrammarRole | null>(null);

  // Inline Quick Check state (resets on pattern change)
  const [qcIndex, setQcIndex] = useState(0);
  const [qcAnswer, setQcAnswer] = useState<string | null>(null);

  // Practice launch target
  const [practiceScope, setPracticeScope] = useState<PracticeScopeId>("all");
  const [practicePatternId, setPracticePatternId] = useState<string | null>(null);
  const [practicePatternIds, setPracticePatternIds] = useState<readonly string[] | null>(null);
  const [practiceReturnView, setPracticeReturnView] = useState<"atlas" | "lesson">("atlas");

  const scrollToTop = () => {
    topRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const resetLessonTransientState = () => {
    setExpandedExamples(new Set());
    setRevealedEnglish(new Set());
    setHighlightedRole(null);
    setQcIndex(0);
    setQcAnswer(null);
  };

  const openLesson = useCallback(
    (patternId: string, shouldScroll = true) => {
      const target = GRAMMAR_PATTERN_BY_ID[patternId];
      if (!target) return;
      setActivePatternId(target.id);
      resetLessonTransientState();
      updateMeta((prev) =>
        prev.lastPatternId === target.id ? prev : { ...prev, lastPatternId: target.id }
      );
      setView("lesson");
      if (shouldScroll) scrollToTop();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateMeta, prefersReducedMotion]
  );

  const launchPractice = (
    scope: PracticeScopeId,
    options?: { singlePatternId?: string | null; patternIds?: readonly string[] | null }
  ) => {
    setPracticeReturnView(view === "lesson" ? "lesson" : "atlas");
    setPracticeScope(scope);
    setPracticePatternId(options?.singlePatternId ?? null);
    setPracticePatternIds(options?.patternIds ?? null);
    setView("practice");
    scrollToTop();
  };

  // ── Derived Data ───────────────────────────────────────────────────────────
  const activePattern = GRAMMAR_PATTERN_BY_ID[activePatternId] ?? GRAMMAR_PATTERNS[0];
  const activeChapter = GRAMMAR_CHAPTER_BY_ID[activePattern.chapterId];
  const activeChapterPatterns = useMemo(
    () => getPatternsByChapter(activePattern.chapterId),
    [activePattern.chapterId]
  );
  const { prev: prevPattern, next: nextPattern } = useMemo(
    () => getAdjacentPatterns(activePattern.id),
    [activePattern.id]
  );

  const weakIds = useMemo(() => getWeakPatternIds(meta), [meta]);
  const studiedCount = studiedIds.size;
  const totalCount = GRAMMAR_PATTERNS.length;
  const resumePattern = useMemo(
    () => getRecommendedResumePattern(GRAMMAR_PATTERNS, studiedIds, meta.lastPatternId),
    [studiedIds, meta.lastPatternId]
  );

  const searchResults = useMemo(() => {
    const base = filterGrammarPatterns(searchQuery);
    if (atlasFilter === "studied") return base.filter((p) => studiedIds.has(p.id));
    if (atlasFilter === "unstudied") return base.filter((p) => !studiedIds.has(p.id));
    if (atlasFilter === "weak") return base.filter((p) => weakIds.has(p.id));
    return base;
  }, [searchQuery, atlasFilter, studiedIds, weakIds]);

  const isFiltering = searchQuery.trim().length > 0 || atlasFilter !== "all";
  const allExamplesExpanded = expandedExamples.size === activePattern.examples.length;
  const isActiveStudied = studiedIds.has(activePattern.id);
  const activeAccuracy = getPatternAccuracy(meta.attempts[activePattern.id]);
  const qcItem = activePattern.clozeItems[qcIndex % activePattern.clozeItems.length];
  // Shuffle Quick Check choices per pattern/drill because dataset arrays list the answer first.
  const qcChoices = useMemo(() => {
    if (!qcItem) return [];
    const copy = [...qcItem.choices];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePattern.id, qcIndex]);

  // Safe Lesson Desk keyboard shortcuts
  useEffect(() => {
    if (view !== "lesson") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (event.key === "Escape") {
        setView("atlas");
        return;
      }
      if (event.key === "ArrowLeft" && prevPattern) {
        event.preventDefault();
        openLesson(prevPattern.id);
      } else if (event.key === "ArrowRight" && nextPattern) {
        event.preventDefault();
        openLesson(nextPattern.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, prevPattern, nextPattern, openLesson]);

  const toggleRole = (role: GrammarRole) => {
    setHighlightedRole((prev) => (prev === role ? null : role));
  };

  const toggleAllExamples = () => {
    if (allExamplesExpanded) {
      setExpandedExamples(new Set());
    } else {
      setExpandedExamples(new Set(activePattern.examples.map((_, idx) => idx)));
    }
  };

  const handleQuickCheckChoice = (choice: string) => {
    if (qcAnswer !== null || !qcItem) return;
    setQcAnswer(choice);
    const isCorrect = choice === qcItem.blank;
    handleRecordAttempt(activePattern.id, isCorrect);
    if (isCorrect) handleMarkStudied(activePattern.id);
  };

  const motionProps = prefersReducedMotion
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.14 } }
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -8 },
        transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
      };

  const renderPatternCard = (pat: GrammarPattern) => {
    const studied = studiedIds.has(pat.id);
    const stat = meta.attempts[pat.id];
    const accuracy = getPatternAccuracy(stat);
    const weak = isPatternWeak(stat);
    const isLast = meta.lastPatternId === pat.id;

    return (
      <button
        key={pat.id}
        type="button"
        onClick={() => openLesson(pat.id)}
        className={`gd-pattern-card${studied ? " is-studied" : ""}${isLast ? " is-last" : ""}`}
      >
        <div className="gd-pattern-card__top">
          <span className="gd-pattern-card__jp">{pat.pattern}</span>
          {weak ? (
            <span className="gd-status-dot gd-status-dot--weak" title="Needs review" aria-label="Needs review" />
          ) : studied ? (
            <Check size={14} strokeWidth={2.5} style={{ color: "var(--gd-ink)", flexShrink: 0, marginTop: 3 }} aria-label="Studied" />
          ) : isLast ? (
            <span className="gd-status-dot gd-status-dot--gold" title="Last opened" aria-label="Last opened" />
          ) : null}
        </div>
        <span className="gd-pattern-card__meaning">{pat.meaning}</span>
        <div className="gd-pattern-card__foot">
          <span>{String(pat.orderInChapter).padStart(2, "0")}</span>
          {accuracy && (
            <span style={{ color: weak ? "var(--gd-err)" : "var(--gd-ink)" }}>
              · {accuracy.percent}% ({accuracy.correct}/{accuracy.total})
            </span>
          )}
          {isLast && !studied && (
            <span style={{ color: "var(--gd-gold)" }}>· Resume</span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div ref={topRef} className="gd-shell" data-fx={effectiveFx} data-glass={panelGlass}>
      {/* ─── TOP BAR (Shared Profile / Listening Room rhythm) ─────────────── */}
      <div className="gd-topbar">
        <div className="gd-topbar__left">
          <button
            type="button"
            className="gd-nav-pill"
            onClick={() => {
              if (view === "lesson") setView("atlas");
              else if (view === "practice") setView(practiceReturnView);
              else onBack();
            }}
          >
            <ChevronLeft size={15} aria-hidden="true" />
            <span>
              {view === "lesson"
                ? "Chapters"
                : view === "practice"
                  ? practiceReturnView === "lesson"
                    ? "Lesson"
                    : "Chapters"
                  : "Sanctuary"}
            </span>
          </button>

          <span className="gd-wordmark">Grammar Dojo</span>

          {view === "lesson" && (
            <span className="gd-crumb hidden sm:inline">
              Ch {activeChapter.number} · {activePattern.orderInChapter}/{activeChapterPatterns.length}
            </span>
          )}
        </div>

        <div className="gd-topbar__right">
          {view !== "atlas" && (
            <div className="gd-seg" role="group" aria-label="Reading display toggles">
              <button
                type="button"
                className={`gd-toggle-btn${meta.showKana ? " is-active" : ""}`}
                onClick={handleToggleKana}
                aria-pressed={meta.showKana}
                title="Show or hide pure hiragana readings"
              >
                Kana
              </button>
              <button
                type="button"
                className={`gd-toggle-btn${showRomaji ? " is-active" : ""}`}
                onClick={handleToggleRomaji}
                aria-pressed={showRomaji}
                title="Show or hide romaji readings"
              >
                Romaji
              </button>
              {view === "lesson" && (
                <button
                  type="button"
                  className={`gd-toggle-btn is-gold${meta.showEnglish ? " is-active" : ""}`}
                  onClick={handleToggleEnglish}
                  aria-pressed={meta.showEnglish}
                  title="Hide English translations for active recall"
                >
                  EN
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            className="gd-nav-pill"
            onClick={togglePanelGlass}
            title="Switch panel transparency (shared with Profile & Listening Room)"
            aria-label={`Panel style: ${panelGlass === "clear" ? "Clear Glass" : "Frosted Blur"}`}
          >
            <Layers size={13} aria-hidden="true" />
            <span>{panelGlass === "clear" ? "Clear Glass" : "Frosted Blur"}</span>
          </button>
        </div>
      </div>

      {/* ─── MAIN STAGE ────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {view === "atlas" && (
          <motion.div key="atlas" className="flex flex-col gap-4" {...motionProps}>
            {/* Editorial Atlas Hero */}
            <section className="gd-glass-hero gd-sheen gd-atlas-hero">
              <div className="gd-panel-bg" aria-hidden="true">
                <div className="gd-aurora gd-aurora--breathe" />
                <div className="gd-watermark gd-watermark--wide">文法</div>
              </div>

              <div className="gd-atlas-hero__content">
                <span className="gd-eyebrow">
                  <span className="gd-eyebrow-rule" />
                  N5 Grammar Folio · 5 Chapters
                </span>
                <h1 className="gd-atlas-title">Learn how sentences fit together.</h1>
                <p className="gd-atlas-sub">
                  28 essential patterns across five calm chapters — with interactive sentence slots,
                  pure kana readings, confusing-pair notes, and built-in drills.
                </p>

                <div className="gd-progress-wrap">
                  <div className="gd-progress-meta">
                    <span>
                      <strong>{studiedCount}</strong> of {totalCount} patterns studied
                    </span>
                    <span>
                      {weakIds.size > 0
                        ? `${weakIds.size} to review`
                        : `${Math.round((studiedCount / totalCount) * 100)}% complete`}
                    </span>
                  </div>
                  <div className="gd-progress-track" aria-hidden="true">
                    <div
                      className="gd-progress-fill"
                      style={{ transform: `scaleX(${Math.max(0.02, studiedCount / totalCount)})` }}
                    />
                  </div>
                </div>

                <div className="gd-atlas-actions">
                  <button
                    type="button"
                    className="gd-btn-primary"
                    onClick={() => openLesson(resumePattern.id)}
                  >
                    <span>
                      {meta.lastPatternId ? "Continue:" : studiedCount > 0 ? "Next:" : "Begin:"}{" "}
                      {resumePattern.pattern}
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    className="gd-btn-ghost"
                    onClick={() => launchPractice("all")}
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    <span>Practice Arena</span>
                  </button>

                  {weakIds.size > 0 && (
                    <button
                      type="button"
                      className="gd-btn-ghost"
                      style={{ borderColor: "color-mix(in oklab, var(--gd-err) 45%, transparent)", color: "var(--gd-err)" }}
                      onClick={() => launchPractice("weak")}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>Review Weak ({weakIds.size})</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="gd-arch-frame" aria-hidden="true">
                <img
                  src={studiedCount >= totalCount ? ASTRA_CELEBRATE : ASTRA_FOCUSED}
                  alt=""
                  decoding="async"
                />
              </div>
            </section>

            {/* Search & Filter Strip */}
            <div className="gd-toolbar">
              <div className="gd-search">
                <Search size={15} className="gd-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="gd-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patterns, particles, or English meaning…"
                  aria-label="Search grammar patterns"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="gd-search-clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="gd-filters" role="group" aria-label="Filter grammar patterns">
                {(
                  [
                    { id: "all", label: `All (${totalCount})` },
                    { id: "unstudied", label: `To Study (${totalCount - studiedCount})` },
                    { id: "studied", label: `Studied (${studiedCount})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`gd-filter-pill${atlasFilter === item.id ? " is-active" : ""}`}
                    onClick={() => setAtlasFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
                {weakIds.size > 0 && (
                  <button
                    type="button"
                    className={`gd-filter-pill is-weak${atlasFilter === "weak" ? " is-active" : ""}`}
                    onClick={() => setAtlasFilter("weak")}
                  >
                    Needs Review ({weakIds.size})
                  </button>
                )}
              </div>
            </div>

            {/* Filtered Ledger OR Full 5-Chapter Atlas */}
            {isFiltering ? (
              <section className="gd-glass-card gd-ledger">
                {searchResults.length === 0 ? (
                  <div className="py-10 text-center flex flex-col items-center gap-3">
                    <p style={{ color: "var(--gd-soft)", fontSize: "0.88rem" }}>
                      No grammar patterns match this filter yet.
                    </p>
                    <button
                      type="button"
                      className="gd-btn-ghost"
                      onClick={() => {
                        setSearchQuery("");
                        setAtlasFilter("all");
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  searchResults.map((pat) => {
                    const ch = GRAMMAR_CHAPTER_BY_ID[pat.chapterId];
                    const studied = studiedIds.has(pat.id);
                    const acc = getPatternAccuracy(meta.attempts[pat.id]);
                    const weak = isPatternWeak(meta.attempts[pat.id]);
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        className="gd-ledger-row"
                        onClick={() => openLesson(pat.id)}
                      >
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: "var(--gd-gold)" }}>
                              Ch {ch.number}
                            </span>
                            <span className="font-serif font-bold text-base" style={{ color: "var(--gd-ink)" }}>
                              {pat.pattern}
                            </span>
                            {studied && (
                              <Check size={13} strokeWidth={2.6} style={{ color: "var(--gd-ink)" }} aria-label="Studied" />
                            )}
                          </div>
                          <span className="text-xs truncate" style={{ color: "var(--gd-soft)" }}>
                            {pat.meaning}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {acc && (
                            <span
                              className="font-mono text-[11px]"
                              style={{ color: weak ? "var(--gd-err)" : "var(--gd-soft)" }}
                            >
                              {acc.percent}%
                            </span>
                          )}
                          <ArrowRight size={14} style={{ color: "var(--gd-faint)" }} aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })
                )}
              </section>
            ) : (
              <div className="gd-chapters">
                {GRAMMAR_CHAPTERS.map((chapter) => {
                  const patterns = getPatternsByChapter(chapter.id);
                  const done = patterns.filter((p) => studiedIds.has(p.id)).length;
                  const watermark = getChapterWatermarkKanji(chapter.japaneseTitle);

                  return (
                    <section key={chapter.id} className="gd-glass-card gd-chapter">
                      <div className="gd-panel-bg" aria-hidden="true">
                        <div className="gd-watermark gd-watermark--chapter">{watermark}</div>
                      </div>

                      <div className="gd-chapter__head">
                        <div className="gd-chapter__meta">
                          <div className="gd-chapter__kicker">
                            <span>Chapter {chapter.number}</span>
                            <span className="gd-chapter__jp">{chapter.japaneseTitle}</span>
                          </div>
                          <h2 className="gd-chapter__title">{chapter.title}</h2>
                          <p className="gd-chapter__sub">{chapter.subtitle}</p>
                        </div>

                        <div className="gd-chapter__right">
                          <span className="gd-chapter__count">
                            {done}/{patterns.length} studied
                          </span>
                          <button
                            type="button"
                            className="gd-btn-ghost"
                            style={{ minHeight: 36, padding: "0 13px", fontSize: "0.75rem" }}
                            onClick={() => launchPractice(chapter.id)}
                          >
                            <Sparkles size={12} aria-hidden="true" />
                            <span>Practice</span>
                          </button>
                        </div>
                      </div>

                      <div className="gd-pattern-grid">{patterns.map(renderPatternCard)}</div>
                    </section>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {view === "lesson" && (
          <motion.article
            key={`lesson-${activePattern.id}`}
            className="flex flex-col gap-4"
            {...motionProps}
          >
            {/* Wrapping Chapter Pattern Rail (zero clipping) */}
            <nav
              className="gd-chapter-rail"
              aria-label={`Patterns in Chapter ${activeChapter.number}`}
            >
              {activeChapterPatterns.map((pat) => {
                const isSelected = pat.id === activePattern.id;
                const isDone = studiedIds.has(pat.id);
                return (
                  <button
                    key={pat.id}
                    type="button"
                    aria-current={isSelected ? "page" : undefined}
                    className={`gd-rail-pill${isSelected ? " is-active" : ""}`}
                    onClick={() => openLesson(pat.id, false)}
                  >
                    <span>{pat.pattern}</span>
                    {isDone && <Check size={12} strokeWidth={2.8} aria-hidden="true" />}
                  </button>
                );
              })}
            </nav>

            {/* Monumental Pattern Hero + Interactive Blueprint */}
            <section className="gd-glass-hero gd-sheen gd-lesson-hero">
              <div className="gd-panel-bg" aria-hidden="true">
                <div className="gd-aurora gd-aurora--breathe" />
                <div className="gd-watermark">
                  {getChapterWatermarkKanji(activeChapter.japaneseTitle)}
                </div>
              </div>

              <div className="gd-lesson-head">
                <div className="min-w-0 flex-1">
                  <span className="gd-eyebrow">
                    <span className="gd-eyebrow-rule" />
                    Chapter {activeChapter.number} · {activeChapter.japaneseTitle} ·{" "}
                    {activePattern.orderInChapter} of {activeChapterPatterns.length}
                  </span>
                  <h1 className="gd-lesson-pattern select-text">{activePattern.pattern}</h1>
                  {showRomaji && (
                    <p className="gd-lesson-romaji select-text">{activePattern.romaji}</p>
                  )}
                  <p className="gd-lesson-meaning">{activePattern.meaning}</p>
                  <p className="gd-lesson-summary">{activePattern.summary}</p>
                </div>

                <div className="gd-lesson-actions">
                  <button
                    type="button"
                    className={`gd-btn-ghost${isActiveStudied ? " is-done" : ""}`}
                    onClick={() => handleToggleStudied(activePattern.id)}
                    aria-pressed={isActiveStudied}
                  >
                    <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                    <span>{isActiveStudied ? "Studied" : "Mark Studied"}</span>
                  </button>

                  {activeAccuracy && (
                    <span
                      className={`gd-acc-badge${isPatternWeak(meta.attempts[activePattern.id]) ? " is-weak" : ""}`}
                    >
                      Practice {activeAccuracy.correct}/{activeAccuracy.total} ·{" "}
                      {activeAccuracy.percent}%
                    </span>
                  )}
                </div>
              </div>

              {/* Interactive Sentence Blueprint */}
              <div className="gd-blueprint">
                <div className="gd-blueprint__top">
                  <h2 className="gd-section-title">Sentence Blueprint</h2>
                  <span className="gd-structure-line">{activePattern.structure}</span>
                </div>

                <div className="gd-bp-track">
                  {activePattern.blueprint.map((blk, idx) => {
                    const isMatch = highlightedRole === blk.role;
                    const isDim = highlightedRole !== null && !isMatch;
                    return (
                      <React.Fragment key={`${blk.label}-${idx}`}>
                        {idx > 0 && (
                          <span className="gd-bp-plus" aria-hidden="true">
                            +
                          </span>
                        )}
                        <button
                          type="button"
                          data-role={blk.role}
                          className={`gd-bp-slot${isMatch ? " is-active" : ""}${isDim ? " is-dim" : ""}`}
                          onClick={() => toggleRole(blk.role)}
                          aria-pressed={isMatch}
                          title={`Highlight all ${GRAMMAR_ROLE_META[blk.role].label} segments`}
                        >
                          <span className="gd-bp-slot__label">{blk.label}</span>
                          <span className="gd-bp-slot__sample">{blk.sample}</span>
                          {showRomaji && blk.romaji && (
                            <span className="gd-bp-slot__romaji">{blk.romaji}</span>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="gd-role-legend">
                  {LEGEND_ROLES.map((role) => (
                    <button
                      key={role}
                      type="button"
                      data-role={role}
                      className={`gd-role-pill${highlightedRole === role ? " is-active" : ""}`}
                      onClick={() => toggleRole(role)}
                      aria-pressed={highlightedRole === role}
                    >
                      {GRAMMAR_ROLE_META[role].shortLabel}
                    </button>
                  ))}
                  <span className="gd-role-hint">
                    {highlightedRole
                      ? ROLE_HINT_COPY[highlightedRole]
                      : "Tap any slot to highlight its role across examples."}
                  </span>
                </div>
              </div>
            </section>

            {/* Hairline-Divided Everyday Examples Ledger */}
            <section className="gd-glass-card gd-examples-panel">
              <div className="gd-examples-head">
                <div>
                  <h2 className="gd-section-title">Everyday Examples</h2>
                </div>
                <button type="button" className="gd-text-btn" onClick={toggleAllExamples}>
                  <span>{allExamplesExpanded ? "Collapse all" : "Expand all breakdowns"}</span>
                  <ChevronDown
                    size={13}
                    style={{
                      transform: allExamplesExpanded ? "rotate(180deg)" : "none",
                      transition: prefersReducedMotion ? "none" : "transform 160ms ease",
                    }}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {activePattern.examples.map((ex, idx) => (
                <ExampleRow
                  key={`${activePattern.id}-ex-${idx}`}
                  example={ex}
                  patternId={activePattern.id}
                  index={idx}
                  showKana={meta.showKana}
                  showRomaji={showRomaji}
                  showEnglish={meta.showEnglish}
                  englishRevealed={revealedEnglish.has(idx)}
                  isExpanded={expandedExamples.has(idx)}
                  highlightedRole={highlightedRole}
                  onToggleExpand={() => {
                    setExpandedExamples((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    });
                  }}
                  onRevealEnglish={() => {
                    setRevealedEnglish((prev) => {
                      const next = new Set(prev);
                      next.add(idx);
                      return next;
                    });
                  }}
                  onToggleRole={toggleRole}
                  speakJapanese={speakJapanese}
                />
              ))}
            </section>

            {/* Contrast Pair & Astra Memory Note */}
            <div className="gd-dual-grid">
              <section className="gd-glass-card gd-contrast-card">
                <div>
                  <span className="gd-eyebrow">Watch Out · Contrast</span>
                  <h2 className="gd-section-title" style={{ marginTop: 4 }}>
                    {activePattern.contrast.title}
                  </h2>
                </div>

                <div className="gd-contrast-sides">
                  {([activePattern.contrast.left, activePattern.contrast.right] as const).map(
                    (side, idx) => {
                      const sideHasKana = side.reading.trim() !== side.japanese.trim();
                      return (
                        <div key={idx} className="gd-contrast-side">
                          <div className="min-w-0 flex-1">
                            <span className="gd-contrast-label">{side.label}</span>
                            <p className="gd-contrast-jp select-text">{side.japanese}</p>
                            {meta.showKana && sideHasKana && (
                              <p className="gd-ex-kana" style={{ marginTop: 2 }}>
                                {side.reading}
                              </p>
                            )}
                            {showRomaji && (
                              <p className="gd-ex-romaji" style={{ marginTop: 2 }}>
                                {side.romaji}
                              </p>
                            )}
                            <p className="gd-ex-en" style={{ fontSize: "0.8rem", marginTop: 4 }}>
                              {side.english}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="gd-icon-btn"
                            style={{ width: 34, height: 34 }}
                            onClick={() =>
                              speakJapanese(side.japanese.split("→").pop()?.trim() ?? side.japanese)
                            }
                            aria-label={`Listen to ${side.japanese}`}
                          >
                            <Volume2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>

                <p className="gd-contrast-takeaway">
                  <strong>Key takeaway:</strong> {activePattern.contrast.takeaway}
                </p>
              </section>

              <section className="gd-glass-card gd-note-card">
                <div className="gd-note-head">
                  <div className="gd-note-avatar" aria-hidden="true">
                    <img
                      src={isActiveStudied ? ASTRA_PLEASED : ASTRA_FOCUSED}
                      alt=""
                      decoding="async"
                    />
                  </div>
                  <div>
                    <span className="gd-eyebrow">Astra’s Note</span>
                    <p
                      style={{
                        margin: "2px 0 0",
                        fontSize: "0.78rem",
                        color: "var(--gd-soft)",
                      }}
                    >
                      {isActiveStudied ? "Nice work locking this in." : "A shortcut worth keeping."}
                    </p>
                  </div>
                </div>
                <p className="gd-note-text">“{activePattern.tip}”</p>
              </section>
            </div>

            {/* Inline Quick Recall Check */}
            {qcItem && (
              <section className="gd-glass-card gd-quickcheck-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="gd-eyebrow">Quick Check · Lock it in</span>
                    <p className="gd-ex-en" style={{ marginTop: 4, color: "var(--gd-soft)" }}>
                      “{qcItem.english}”
                    </p>
                  </div>
                  {activePattern.clozeItems.length > 1 && (
                    <button
                      type="button"
                      className="gd-text-btn"
                      onClick={() => {
                        setQcIndex((i) => (i + 1) % activePattern.clozeItems.length);
                        setQcAnswer(null);
                      }}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>Try another</span>
                    </button>
                  )}
                </div>

                <div>
                  <p className="gd-qc-prompt">
                    {qcItem.sentence.split("＿＿＿")[0]}
                    <span
                      className={`gd-cloze-blank${
                        qcAnswer === null
                          ? ""
                          : qcAnswer === qcItem.blank
                            ? " is-correct"
                            : " is-wrong"
                      }`}
                    >
                      {qcAnswer ?? "　　"}
                    </span>
                    {qcItem.sentence.split("＿＿＿")[1]}
                  </p>
                  {showRomaji && (
                    <p className="gd-ex-romaji" style={{ marginTop: 4 }}>
                      {qcItem.sentenceRomaji.replace(
                        "___",
                        qcAnswer ? qcItem.choiceRomaji[qcAnswer] ?? qcAnswer : "___"
                      )}
                    </p>
                  )}
                </div>

                <div className="gd-qc-choices">
                  {qcChoices.map((choice) => {
                    const isChosen = qcAnswer === choice;
                    const isRight = choice === qcItem.blank;
                    let cls = "gd-choice-btn";
                    if (qcAnswer !== null) {
                      if (isRight) cls += " is-correct";
                      else if (isChosen) cls += " is-wrong";
                      else cls += " is-muted";
                    }
                    return (
                      <button
                        key={choice}
                        type="button"
                        className={cls}
                        disabled={qcAnswer !== null}
                        style={{ minHeight: 50, padding: "8px 12px" }}
                        onClick={() => handleQuickCheckChoice(choice)}
                      >
                        <span>{choice}</span>
                        {showRomaji && qcItem.choiceRomaji[choice] && (
                          <span className="gd-choice-romaji">{qcItem.choiceRomaji[choice]}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {qcAnswer !== null && (
                  <div className="gd-qc-feedback">
                    <span
                      style={{
                        color: qcAnswer === qcItem.blank ? "var(--gd-ink)" : "var(--gd-err)",
                        fontWeight: 600,
                      }}
                    >
                      {qcAnswer === qcItem.blank
                        ? "正 — Marked as studied."
                        : `誤 — Natural answer: ${qcItem.blank}. (${qcItem.hint})`}
                    </span>
                    <button
                      type="button"
                      className="gd-icon-btn"
                      style={{ width: 34, height: 34 }}
                      onClick={() =>
                        speakJapanese(qcItem.sentence.replace("＿＿＿", qcItem.blank))
                      }
                      aria-label="Listen to solved sentence"
                    >
                      <Volume2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Lesson Footer */}
            <footer className="gd-lesson-footer">
              <div className="gd-lesson-footer__group">
                <button
                  type="button"
                  className="gd-btn-primary gd-btn-primary--gold"
                  onClick={() =>
                    launchPractice(activePattern.chapterId, { singlePatternId: activePattern.id })
                  }
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>Practice This Pattern</span>
                </button>
                <button
                  type="button"
                  className="gd-btn-ghost"
                  onClick={() => launchPractice(activePattern.chapterId)}
                >
                  Practice Ch {activeChapter.number}
                </button>
              </div>

              <div className="gd-lesson-footer__group">
                <button
                  type="button"
                  className="gd-btn-ghost"
                  disabled={!prevPattern}
                  onClick={() => prevPattern && openLesson(prevPattern.id)}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  className="gd-btn-primary"
                  disabled={!nextPattern}
                  onClick={() => nextPattern && openLesson(nextPattern.id)}
                >
                  <span>Next Pattern</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </footer>

            <p className="gd-kbd-hint">← / → switch patterns · Esc returns to chapters</p>
          </motion.article>
        )}

        {view === "practice" && (
          <motion.div key="practice" {...motionProps}>
            <GrammarDojoPractice
              initialScope={practiceScope}
              initialPatternId={practicePatternId}
              initialPatternIds={practicePatternIds}
              studiedIds={studiedIds}
              weakIds={weakIds}
              showKana={meta.showKana}
              showRomaji={showRomaji}
              speakJapanese={speakJapanese}
              onAwardXP={onAwardXP}
              onMarkPatternStudied={handleMarkStudied}
              onRecordAttempt={handleRecordAttempt}
              onInspectPattern={(patternId) => openLesson(patternId)}
              onExitToStudy={() => setView(practiceReturnView)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
