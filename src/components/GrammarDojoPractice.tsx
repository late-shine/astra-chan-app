// src/components/GrammarDojoPractice.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Grammar Dojo Practice Stage — Calm centered glass stage matching
// "Ink & Starlight Folio" & "Starlight Lyric Stage".
// Supports chapter / studied / weak / single-pattern scopes, Cloze & Sentence
// Tiles, keyboard shortcuts (1-4, H, R, Enter), post-submit role underlines,
// and a missed-pattern review list with one-tap retry.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  GRAMMAR_CHAPTERS,
  type PracticeFormatId,
  type PracticeScopeId,
} from "../grammar/grammarTypes";
import {
  buildPracticeSession,
  isTileSubmissionCorrect,
  resolvePracticeScopePatterns,
  type PracticeClozeQuestion,
  type PracticeQuestion,
  type ShuffledTileInstance,
} from "../grammar/grammarCurriculum";

const ASTRA_CELEBRATE = "/assets/quiz/atelier/astra-celebrate-420.webp";

export interface GrammarDojoPracticeProps {
  initialScope: PracticeScopeId;
  initialPatternId?: string | null;
  initialPatternIds?: readonly string[] | null;
  studiedIds: ReadonlySet<string>;
  weakIds?: ReadonlySet<string>;
  showKana: boolean;
  showRomaji: boolean;
  speakJapanese: (phrase: string) => void;
  onAwardXP: (amount: number) => void;
  onMarkPatternStudied: (patternId: string) => void;
  onRecordAttempt?: (patternId: string, isCorrect: boolean) => void;
  onInspectPattern: (patternId: string) => void;
  onExitToStudy: () => void;
}

interface MissedEntry {
  questionId: string;
  patternId: string;
  patternLabel: string;
  english: string;
  solvedSentence: string;
}

function getSolvedSentence(q: PracticeQuestion): string {
  return q.kind === "cloze" ? q.sentence.replace("＿＿＿", q.blank) : q.japanese;
}

function getSolvedRomaji(q: PracticeQuestion): string {
  return q.kind === "cloze"
    ? q.sentenceRomaji.replace("___", q.choiceRomaji[q.blank] ?? q.blank)
    : q.romaji;
}

function ClozeSentenceDisplay({
  question,
  answeredChoice,
  showRomaji,
}: {
  question: PracticeClozeQuestion;
  answeredChoice: string | null;
  showRomaji: boolean;
}) {
  const parts = question.sentence.split("＿＿＿");
  const romajiParts = question.sentenceRomaji.split("___");
  const isCorrect = answeredChoice !== null && answeredChoice === question.blank;
  const answeredRomaji =
    answeredChoice !== null
      ? question.choiceRomaji[answeredChoice] ?? answeredChoice
      : null;

  return (
    <div style={{ position: "relative", zIndex: 2 }} className="flex flex-col gap-2">
      <p className="gd-cloze-sentence select-text">
        {parts[0]}
        <span
          className={`gd-cloze-blank${
            answeredChoice === null ? "" : isCorrect ? " is-correct" : " is-wrong"
          }`}
        >
          {answeredChoice ?? "　　"}
        </span>
        {parts[1]}
      </p>

      {showRomaji && (
        <p className="gd-ex-romaji select-text">
          {romajiParts[0]}
          {answeredRomaji === null ? (
            <span style={{ opacity: 0.65, paddingInline: 4 }}>___</span>
          ) : (
            <span
              style={{
                fontWeight: 700,
                paddingInline: 4,
                color: isCorrect ? "var(--gd-ink)" : "var(--gd-err)",
              }}
            >
              {answeredRomaji}
            </span>
          )}
          {romajiParts[1]}
        </p>
      )}
    </div>
  );
}

export default function GrammarDojoPractice({
  initialScope,
  initialPatternId = null,
  initialPatternIds = null,
  studiedIds,
  weakIds = new Set(),
  showKana,
  showRomaji,
  speakJapanese,
  onAwardXP,
  onMarkPatternStudied,
  onRecordAttempt,
  onInspectPattern,
  onExitToStudy,
}: GrammarDojoPracticeProps) {
  const prefersReducedMotion = useReducedMotion();

  const [scope, setScope] = useState<PracticeScopeId>(initialScope);
  const [focusedPatternId, setFocusedPatternId] = useState<string | null>(initialPatternId);
  const [focusedPatternIds, setFocusedPatternIds] = useState<readonly string[] | null>(
    initialPatternIds
  );
  const [format, setFormat] = useState<PracticeFormatId>("mixed");

  const [questions, setQuestions] = useState<PracticeQuestion[]>(() =>
    buildPracticeSession({
      scope: initialScope,
      format: "mixed",
      studiedIds,
      weakIds,
      singlePatternId: initialPatternId,
      patternIds: initialPatternIds,
    })
  );
  const [qIdx, setQIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const [clozeAnswered, setClozeAnswered] = useState<string | null>(null);
  const [placedTiles, setPlacedTiles] = useState<ShuffledTileInstance[]>([]);
  const [tileSubmitted, setTileSubmitted] = useState(false);

  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [missed, setMissed] = useState<MissedEntry[]>([]);
  const [quizDone, setQuizDone] = useState(false);

  const resetRound = useCallback(() => {
    setQIdx(0);
    setShowHint(false);
    setClozeAnswered(null);
    setPlacedTiles([]);
    setTileSubmitted(false);
    setScore(0);
    scoreRef.current = 0;
    setMissed([]);
    setQuizDone(false);
  }, []);

  // Re-seed when parent explicitly relaunches a target scope/pattern.
  useEffect(() => {
    setScope(initialScope);
    setFocusedPatternId(initialPatternId);
    setFocusedPatternIds(initialPatternIds);
    setQuestions(
      buildPracticeSession({
        scope: initialScope,
        format,
        studiedIds,
        weakIds,
        singlePatternId: initialPatternId,
        patternIds: initialPatternIds,
      })
    );
    resetRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialScope, initialPatternId, initialPatternIds]);

  const startNewSession = (
    nextScope: PracticeScopeId,
    nextFormat: PracticeFormatId,
    options?: { singlePatternId?: string | null; patternIds?: readonly string[] | null }
  ) => {
    const nextSingle = options?.singlePatternId ?? null;
    const nextIds = options?.patternIds ?? null;
    setScope(nextScope);
    setFormat(nextFormat);
    setFocusedPatternId(nextSingle);
    setFocusedPatternIds(nextIds);
    setQuestions(
      buildPracticeSession({
        scope: nextScope,
        format: nextFormat,
        studiedIds,
        weakIds,
        singlePatternId: nextSingle,
        patternIds: nextIds,
      })
    );
    resetRound();
  };

  const currentQ = questions[qIdx] ?? null;
  const isLastQ = qIdx + 1 >= questions.length;

  const isAnswered =
    currentQ?.kind === "cloze"
      ? clozeAnswered !== null
      : currentQ?.kind === "tiles"
        ? tileSubmitted
        : false;

  const isCurrentCorrect =
    currentQ?.kind === "cloze"
      ? clozeAnswered !== null && clozeAnswered === currentQ.blank
      : currentQ?.kind === "tiles"
        ? tileSubmitted && isTileSubmissionCorrect(currentQ, placedTiles)
        : false;

  const handleSelectCloze = useCallback(
    (choice: string) => {
      if (!currentQ || currentQ.kind !== "cloze" || clozeAnswered !== null) return;
      setClozeAnswered(choice);
      const ok = choice === currentQ.blank;
      onRecordAttempt?.(currentQ.patternId, ok);
      if (ok) {
        scoreRef.current += 1;
        setScore(scoreRef.current);
        onMarkPatternStudied(currentQ.patternId);
      } else {
        setMissed((prev) => [
          ...prev,
          {
            questionId: currentQ.id,
            patternId: currentQ.patternId,
            patternLabel: currentQ.patternLabel,
            english: currentQ.english,
            solvedSentence: getSolvedSentence(currentQ),
          },
        ]);
      }
    },
    [currentQ, clozeAnswered, onRecordAttempt, onMarkPatternStudied]
  );

  const handlePlaceTile = (tile: ShuffledTileInstance) => {
    if (!currentQ || currentQ.kind !== "tiles" || tileSubmitted) return;
    if (placedTiles.some((t) => t.instanceId === tile.instanceId)) return;
    setPlacedTiles((prev) => [...prev, tile]);
  };

  const handleRemovePlacedTile = (instanceId: string) => {
    if (tileSubmitted) return;
    setPlacedTiles((prev) => prev.filter((t) => t.instanceId !== instanceId));
  };

  const handleSubmitTiles = useCallback(() => {
    if (!currentQ || currentQ.kind !== "tiles" || tileSubmitted) return;
    if (placedTiles.length !== currentQ.bankTiles.length) return;
    setTileSubmitted(true);
    const ok = isTileSubmissionCorrect(currentQ, placedTiles);
    onRecordAttempt?.(currentQ.patternId, ok);
    if (ok) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      onMarkPatternStudied(currentQ.patternId);
    } else {
      setMissed((prev) => [
        ...prev,
        {
          questionId: currentQ.id,
          patternId: currentQ.patternId,
          patternLabel: currentQ.patternLabel,
          english: currentQ.english,
          solvedSentence: getSolvedSentence(currentQ),
        },
      ]);
    }
  }, [currentQ, tileSubmitted, placedTiles, onRecordAttempt, onMarkPatternStudied]);

  const handleAdvance = useCallback(() => {
    if (qIdx + 1 >= questions.length) {
      const earnedXP = scoreRef.current * 8 + (questions.length - scoreRef.current) * 2;
      onAwardXP(earnedXP);
      setQuizDone(true);
      return;
    }
    setQIdx((prev) => prev + 1);
    setShowHint(false);
    setClozeAnswered(null);
    setPlacedTiles([]);
    setTileSubmitted(false);
  }, [qIdx, questions.length, onAwardXP]);

  const solvedSentence = currentQ ? getSolvedSentence(currentQ) : "";
  const solvedRomaji = currentQ ? getSolvedRomaji(currentQ) : "";
  const scopeInfo = resolvePracticeScopePatterns(scope, studiedIds, weakIds);
  const uniqueMissedPatternIds = useMemo(
    () => Array.from(new Set(missed.map((m) => m.patternId))),
    [missed]
  );

  // Calm keyboard shortcuts: 1-4 (cloze), H (hint), R (audio after answer), Enter (check/next)
  useEffect(() => {
    if (quizDone || !currentQ) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }

      if (event.key === "h" || event.key === "H") {
        event.preventDefault();
        setShowHint((v) => !v);
        return;
      }
      if ((event.key === "r" || event.key === "R") && isAnswered && solvedSentence) {
        event.preventDefault();
        speakJapanese(solvedSentence);
        return;
      }
      if (currentQ.kind === "cloze" && !isAnswered && ["1", "2", "3", "4"].includes(event.key)) {
        const idx = Number(event.key) - 1;
        const choice = currentQ.choices[idx];
        if (choice !== undefined) {
          event.preventDefault();
          handleSelectCloze(choice);
        }
        return;
      }
      if (event.key === "Enter" && tag !== "BUTTON") {
        if (isAnswered) {
          event.preventDefault();
          handleAdvance();
        } else if (
          currentQ.kind === "tiles" &&
          placedTiles.length === currentQ.bankTiles.length
        ) {
          event.preventDefault();
          handleSubmitTiles();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    quizDone,
    currentQ,
    isAnswered,
    solvedSentence,
    placedTiles.length,
    speakJapanese,
    handleSelectCloze,
    handleAdvance,
    handleSubmitTiles,
  ]);

  const progressRatio = questions.length > 0 ? (qIdx + (isAnswered ? 1 : 0)) / questions.length : 0;

  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Scope & Format Bar */}
      <div className="gd-glass-card gd-practice-bar">
        <div className="gd-scope-strip" role="group" aria-label="Practice scope">
          {(
            [
              { id: "all" as PracticeScopeId, label: "All N5" },
              { id: "studied" as PracticeScopeId, label: `Studied (${studiedIds.size})` },
              ...(weakIds.size > 0
                ? [{ id: "weak" as PracticeScopeId, label: `Weak (${weakIds.size})` }]
                : []),
              ...GRAMMAR_CHAPTERS.map((ch) => ({
                id: ch.id as PracticeScopeId,
                label: `Ch ${ch.number}`,
              })),
            ] as const
          ).map((opt) => {
            const active = !focusedPatternId && !focusedPatternIds && scope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`gd-filter-pill${opt.id === "weak" ? " is-weak" : ""}${active ? " is-active" : ""}`}
                onClick={() => startNewSession(opt.id, format)}
              >
                {opt.label}
              </button>
            );
          })}
          {focusedPatternId && (
            <span className="gd-filter-pill is-active" style={{ cursor: "default" }}>
              Focused Pattern
            </span>
          )}
          {focusedPatternIds && focusedPatternIds.length > 0 && (
            <span className="gd-filter-pill is-weak is-active" style={{ cursor: "default" }}>
              Missed Retry ({focusedPatternIds.length})
            </span>
          )}
        </div>

        <div className="gd-seg" role="group" aria-label="Exercise format">
          {(
            [
              { id: "mixed", label: "Mixed" },
              { id: "cloze", label: "Cloze" },
              { id: "tiles", label: "Tiles" },
            ] as const
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              className={`gd-toggle-btn is-gold${format === fmt.id ? " is-active" : ""}`}
              onClick={() =>
                startNewSession(scope, fmt.id, {
                  singlePatternId: focusedPatternId,
                  patternIds: focusedPatternIds,
                })
              }
            >
              {fmt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty Pool State */}
      {questions.length === 0 ? (
        <section className="gd-glass-hero gd-summary-hero">
          <BookOpen size={34} style={{ color: "var(--gd-ink)", opacity: 0.72 }} aria-hidden="true" />
          <h2 className="gd-atlas-title" style={{ fontSize: "1.9rem" }}>
            {scope === "weak" ? "No weak patterns right now." : "No studied patterns marked yet."}
          </h2>
          <p className="gd-atlas-sub" style={{ maxWidth: "28rem" }}>
            {scope === "weak"
              ? "Every pattern you have practiced is at 75% or better. Try another chapter or review all N5."
              : "Mark patterns studied in the Lesson Desk — or start a chapter drill to build your deck."}
          </p>
          <div className="gd-atlas-actions">
            <button
              type="button"
              className="gd-btn-primary"
              onClick={() => startNewSession("ch1-identity", format)}
            >
              Start Chapter 01
            </button>
            <button type="button" className="gd-btn-ghost" onClick={onExitToStudy}>
              Return to Lessons
            </button>
          </div>
        </section>
      ) : quizDone ? (
        /* Completion Celebration Stage */
        <div className="flex flex-col gap-4">
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="gd-glass-hero gd-sheen gd-summary-hero"
          >
            <div className="gd-panel-bg" aria-hidden="true">
              <div className="gd-aurora gd-aurora--center gd-aurora--breathe" />
              <div className="gd-watermark">完</div>
            </div>

            <div className="gd-summary-art" aria-hidden="true">
              <img src={ASTRA_CELEBRATE} alt="" decoding="async" />
            </div>

            <span className="gd-eyebrow" style={{ position: "relative", zIndex: 2 }}>
              Practice Complete ·{" "}
              {focusedPatternIds ? "Missed Patterns Retry" : scopeInfo.scopeLabel}
            </span>

            <h2 className="gd-atlas-title" style={{ position: "relative", zIndex: 2, fontSize: "clamp(1.8rem, 3.6vw, 2.5rem)" }}>
              {score >= Math.ceil(questions.length * 0.8)
                ? "素晴らしい — Clean mastery."
                : score >= Math.ceil(questions.length * 0.5)
                  ? "Steady rhythm — keep going."
                  : "Good warm-up — review the misses below."}
            </h2>

            <div className="gd-summary-score">
              {score} / {questions.length}
            </div>

            <div className="gd-xp-row">
              <div className="gd-xp-line">
                <span>Correct answers ({score} × 8 XP)</span>
                <strong>+{score * 8} XP</strong>
              </div>
              <div className="gd-xp-line">
                <span>Practice effort ({questions.length - score} × 2 XP)</span>
                <strong>+{(questions.length - score) * 2} XP</strong>
              </div>
              <div
                className="gd-xp-line"
                style={{
                  paddingTop: 6,
                  borderTop: "1px solid var(--gd-hair)",
                  color: "var(--color-natural-charcoal)",
                  fontWeight: 700,
                }}
              >
                <span>Total Dojo XP</span>
                <strong>+{score * 8 + (questions.length - score) * 2} XP</strong>
              </div>
            </div>

            <div className="gd-atlas-actions" style={{ position: "relative", zIndex: 2, justifyContent: "center" }}>
              {uniqueMissedPatternIds.length > 0 && (
                <button
                  type="button"
                  className="gd-btn-primary gd-btn-primary--gold"
                  onClick={() =>
                    startNewSession(scope, format, { patternIds: uniqueMissedPatternIds })
                  }
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Retry Missed ({uniqueMissedPatternIds.length})</span>
                </button>
              )}
              <button
                type="button"
                className="gd-btn-primary"
                onClick={() =>
                  startNewSession(scope, format, {
                    singlePatternId: focusedPatternId,
                    patternIds: focusedPatternIds,
                  })
                }
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Practice Again</span>
              </button>
              <button type="button" className="gd-btn-ghost" onClick={onExitToStudy}>
                Back to Lessons
              </button>
            </div>
          </motion.section>

          {missed.length > 0 && (
            <section className="gd-glass-card gd-missed-card">
              <span className="gd-eyebrow">Review Your Misses</span>
              <div>
                {missed.map((entry, idx) => (
                  <div
                    key={`${entry.questionId}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                    style={{
                      borderBottom: idx < missed.length - 1 ? "1px solid var(--gd-hair)" : "none",
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <span
                        className="font-mono text-[10.5px]"
                        style={{ color: "var(--gd-gold)" }}
                      >
                        {entry.patternLabel}
                      </span>
                      <p
                        className="font-serif font-bold text-base select-text"
                        style={{ color: "var(--color-natural-charcoal)", margin: "2px 0" }}
                      >
                        {entry.solvedSentence}
                      </p>
                      <p className="text-xs" style={{ color: "var(--gd-soft)", margin: 0 }}>
                        {entry.english}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        className="gd-icon-btn"
                        style={{ width: 34, height: 34 }}
                        onClick={() => speakJapanese(entry.solvedSentence)}
                        aria-label={`Listen to ${entry.solvedSentence}`}
                      >
                        <Volume2 size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="gd-btn-ghost"
                        style={{ minHeight: 34, padding: "0 12px", fontSize: "0.74rem" }}
                        onClick={() => onInspectPattern(entry.patternId)}
                      >
                        Open lesson →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Active Question Stage */
        currentQ && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2" style={{ maxWidth: "52rem", width: "100%", marginInline: "auto" }}>
              <div className="gd-progress-track" aria-hidden="true">
                <div
                  className="gd-progress-fill"
                  style={{ transform: `scaleX(${Math.max(0.02, progressRatio)})` }}
                />
              </div>
              <div className="gd-stage-meta">
                <span>
                  Ch {currentQ.chapterNumber} · <strong>{currentQ.patternLabel}</strong> ·{" "}
                  {currentQ.kind === "cloze" ? "Fill in the Blank" : "Sentence Tiles"}
                </span>
                <span className="font-mono">
                  {qIdx + 1} / {questions.length} · Score <strong>{score}</strong>
                </span>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.section
                key={`${currentQ.id}-${qIdx}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="gd-glass-hero gd-stage-card"
              >
                <div className="gd-panel-bg" aria-hidden="true">
                  <div className="gd-aurora gd-aurora--center" />
                  <div className="gd-watermark">練</div>
                </div>

                <div className="gd-stage-prompt">
                  <span className="gd-eyebrow">
                    {currentQ.kind === "cloze"
                      ? "Choose the fitting form"
                      : "Arrange the blocks in order"}
                  </span>
                  <p className="gd-stage-en">“{currentQ.english}”</p>
                </div>

                {currentQ.kind === "cloze" ? (
                  <>
                    <ClozeSentenceDisplay
                      question={currentQ}
                      answeredChoice={clozeAnswered}
                      showRomaji={showRomaji}
                    />

                    <div className="gd-choice-grid">
                      {currentQ.choices.map((choice, idx) => {
                        const isChosen = clozeAnswered === choice;
                        const isRight = choice === currentQ.blank;
                        let cls = "gd-choice-btn";
                        if (clozeAnswered !== null) {
                          if (isRight) cls += " is-correct";
                          else if (isChosen) cls += " is-wrong";
                          else cls += " is-muted";
                        }
                        return (
                          <button
                            key={choice}
                            type="button"
                            className={cls}
                            disabled={clozeAnswered !== null}
                            onClick={() => handleSelectCloze(choice)}
                          >
                            <span className="gd-choice-key" aria-hidden="true">
                              {idx + 1}
                            </span>
                            <span>{choice}</span>
                            {showRomaji && currentQ.choiceRomaji[choice] && (
                              <span className="gd-choice-romaji">
                                {currentQ.choiceRomaji[choice]}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ position: "relative", zIndex: 2 }} className="flex flex-col gap-2">
                      <div>
                        <button
                          type="button"
                          className="gd-btn-ghost"
                          style={{ minHeight: 36, padding: "0 13px", fontSize: "0.75rem" }}
                          onClick={() => setShowHint((v) => !v)}
                          aria-expanded={showHint}
                        >
                          <Lightbulb size={13} aria-hidden="true" />
                          <span>{showHint ? "Hide Hint" : "Hint (H)"}</span>
                        </button>
                      </div>
                      {showHint && (
                        <div className="gd-hint-box">
                          <Lightbulb size={14} style={{ color: "var(--gd-gold)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                          <span>{currentQ.hint}</span>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ position: "relative", zIndex: 2 }} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="gd-eyebrow" style={{ color: "var(--gd-soft)" }}>
                          Your Sentence
                        </span>
                        {!tileSubmitted && placedTiles.length > 0 && (
                          <button
                            type="button"
                            className="gd-text-btn"
                            onClick={() => setPlacedTiles([])}
                          >
                            <RotateCcw size={12} aria-hidden="true" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>

                      <div
                        className={`gd-tile-tray${
                          !tileSubmitted ? "" : isCurrentCorrect ? " is-correct" : " is-wrong"
                        }`}
                      >
                        {placedTiles.length === 0 ? (
                          <span style={{ fontSize: "0.8rem", color: "var(--gd-faint)" }}>
                            Tap blocks below in Japanese word order…
                          </span>
                        ) : (
                          placedTiles.map((tile) => (
                            <motion.button
                              key={tile.instanceId}
                              layout={!prefersReducedMotion}
                              type="button"
                              disabled={tileSubmitted}
                              data-role={tile.role ?? "plain"}
                              className={`gd-tile-btn${tileSubmitted ? " is-revealed" : ""}`}
                              onClick={() => handleRemovePlacedTile(tile.instanceId)}
                              title={tileSubmitted ? undefined : "Tap to remove"}
                            >
                              <span className="gd-tile-btn__jp">{tile.text}</span>
                              {showRomaji && (
                                <span className="gd-tile-btn__ro">{tile.romaji}</span>
                              )}
                            </motion.button>
                          ))
                        )}
                      </div>
                    </div>

                    <div style={{ position: "relative", zIndex: 2 }} className="flex flex-col gap-2">
                      <span className="gd-eyebrow" style={{ color: "var(--gd-soft)" }}>
                        Blocks
                      </span>
                      <div className="gd-tile-bank">
                        {currentQ.bankTiles.map((tile) => {
                          const isPlaced = placedTiles.some((p) => p.instanceId === tile.instanceId);
                          return (
                            <button
                              key={tile.instanceId}
                              type="button"
                              disabled={isPlaced || tileSubmitted}
                              data-role={tile.role ?? "plain"}
                              className={`gd-tile-btn${isPlaced ? " is-placed" : ""}${tileSubmitted && !isPlaced ? " is-revealed" : ""}`}
                              onClick={() => handlePlaceTile(tile)}
                            >
                              <span className="gd-tile-btn__jp">{tile.text}</span>
                              {showRomaji && (
                                <span className="gd-tile-btn__ro">{tile.romaji}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ position: "relative", zIndex: 2 }} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          className="gd-btn-ghost"
                          style={{ minHeight: 38, padding: "0 13px", fontSize: "0.76rem" }}
                          onClick={() => setShowHint((v) => !v)}
                          aria-expanded={showHint}
                        >
                          <Lightbulb size={13} aria-hidden="true" />
                          <span>{showHint ? "Hide Hint" : "Hint (H)"}</span>
                        </button>

                        {!tileSubmitted && (
                          <button
                            type="button"
                            className="gd-btn-primary"
                            disabled={placedTiles.length !== currentQ.bankTiles.length}
                            onClick={handleSubmitTiles}
                          >
                            <Check size={15} aria-hidden="true" />
                            <span>Check Sentence</span>
                          </button>
                        )}
                      </div>

                      {showHint && (
                        <div className="gd-hint-box">
                          <Lightbulb size={14} style={{ color: "var(--gd-gold)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                          <span>{currentQ.hint}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <AnimatePresence>
                  {isAnswered && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="gd-feedback-panel"
                    >
                      <div className="gd-feedback-row">
                        <span
                          className={`gd-seal${isCurrentCorrect ? "" : " is-wrong"}`}
                          aria-label={isCurrentCorrect ? "Correct" : "Review"}
                        >
                          {isCurrentCorrect ? "正" : "誤"}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p
                            style={{
                              margin: 0,
                              fontSize: "0.84rem",
                              fontWeight: 600,
                              color: isCurrentCorrect ? "var(--gd-ink)" : "var(--gd-err)",
                            }}
                          >
                            {isCurrentCorrect
                              ? "Clean structure — marked as studied."
                              : `Natural form for ${currentQ.patternLabel}:`}
                          </p>
                          <div className="flex items-center justify-between gap-3 mt-1.5">
                            <div className="min-w-0">
                              <p
                                className="font-serif font-bold text-lg select-text"
                                style={{ color: "var(--color-natural-charcoal)", margin: 0 }}
                              >
                                {solvedSentence}
                              </p>
                              {showKana &&
                                currentQ.kind === "tiles" &&
                                currentQ.reading !== currentQ.japanese && (
                                  <p className="gd-ex-kana select-text">{currentQ.reading}</p>
                                )}
                              {showRomaji && (
                                <p className="gd-ex-romaji select-text">{solvedRomaji}</p>
                              )}
                            </div>

                            <button
                              type="button"
                              className="gd-icon-btn"
                              onClick={() => speakJapanese(solvedSentence)}
                              title="Listen (R)"
                              aria-label="Listen to solved sentence"
                            >
                              <Volume2 size={15} aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            className="gd-text-btn"
                            style={{ paddingLeft: 0, marginTop: 4, color: "var(--gd-gold)" }}
                            onClick={() => onInspectPattern(currentQ.patternId)}
                          >
                            Open lesson for {currentQ.patternLabel} →
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="gd-btn-primary"
                        style={{ width: "100%" }}
                        onClick={handleAdvance}
                      >
                        <span>{isLastQ ? "View Summary" : "Next Question"}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            </AnimatePresence>

            <p className="gd-kbd-hint">1–4 choose · H hint · R listen · Enter continue</p>
          </div>
        )
      )}
    </div>
  );
}
