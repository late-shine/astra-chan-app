// Pure local progress & reading-preference helpers for Grammar Dojo.
// Keeps `astra_grammar_studied_v1` intact while adding optional resume, accuracy, and toggle state.

import type { GrammarPattern, GrammarRole } from "./grammarTypes";

export const GRAMMAR_META_STORAGE_KEY = "astra_grammar_meta_v1";

export interface GrammarAttemptStat {
  correct: number;
  wrong: number;
  lastPracticedAt: number;
}

export interface GrammarMetaState {
  lastPatternId: string | null;
  attempts: Record<string, GrammarAttemptStat>;
  showKana: boolean;
  showEnglish: boolean;
}

export const DEFAULT_GRAMMAR_META: GrammarMetaState = {
  lastPatternId: null,
  attempts: {},
  showKana: true,
  showEnglish: true,
};

export interface PatternAccuracySummary {
  total: number;
  correct: number;
  wrong: number;
  ratio: number;
  percent: number;
}

export const ROLE_HINT_COPY: Record<GrammarRole, string> = {
  topic: "Who or what the sentence is anchored on.",
  context: "The target, object, place, time, or description.",
  particle: "Post-noun glue that defines the preceding word's job.",
  action: "Verb, copula, or polite ending — always anchors the clause end.",
  plain: "Extra timing or framing word setting the scene.",
};

export function sanitizeGrammarMeta(raw: unknown): GrammarMetaState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_GRAMMAR_META, attempts: {} };
  }
  const obj = raw as Record<string, unknown>;
  const lastPatternId =
    typeof obj.lastPatternId === "string" && obj.lastPatternId.length > 0
      ? obj.lastPatternId
      : null;
  const showKana = typeof obj.showKana === "boolean" ? obj.showKana : DEFAULT_GRAMMAR_META.showKana;
  const showEnglish =
    typeof obj.showEnglish === "boolean" ? obj.showEnglish : DEFAULT_GRAMMAR_META.showEnglish;

  const attempts: Record<string, GrammarAttemptStat> = {};
  if (obj.attempts && typeof obj.attempts === "object" && !Array.isArray(obj.attempts)) {
    for (const [key, value] of Object.entries(obj.attempts as Record<string, unknown>)) {
      if (!key || !value || typeof value !== "object" || Array.isArray(value)) continue;
      const entry = value as Record<string, unknown>;
      const correct =
        typeof entry.correct === "number" && Number.isFinite(entry.correct) && entry.correct >= 0
          ? Math.floor(entry.correct)
          : 0;
      const wrong =
        typeof entry.wrong === "number" && Number.isFinite(entry.wrong) && entry.wrong >= 0
          ? Math.floor(entry.wrong)
          : 0;
      const lastPracticedAt =
        typeof entry.lastPracticedAt === "number" &&
        Number.isFinite(entry.lastPracticedAt) &&
        entry.lastPracticedAt > 0
          ? entry.lastPracticedAt
          : 0;
      if (correct > 0 || wrong > 0) {
        attempts[key] = { correct, wrong, lastPracticedAt };
      }
    }
  }

  return { lastPatternId, attempts, showKana, showEnglish };
}

export function readGrammarMeta(): GrammarMetaState {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_GRAMMAR_META, attempts: {} };
    const raw = localStorage.getItem(GRAMMAR_META_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GRAMMAR_META, attempts: {} };
    return sanitizeGrammarMeta(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_GRAMMAR_META, attempts: {} };
  }
}

export function writeGrammarMeta(meta: GrammarMetaState): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(GRAMMAR_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    /* Storage can be unavailable in private/restricted contexts; state stays in memory. */
  }
}

export function recordGrammarAttempt(
  meta: GrammarMetaState,
  patternId: string,
  isCorrect: boolean,
  now: number
): GrammarMetaState {
  const prev = meta.attempts[patternId] ?? { correct: 0, wrong: 0, lastPracticedAt: 0 };
  const nextStat: GrammarAttemptStat = {
    correct: prev.correct + (isCorrect ? 1 : 0),
    wrong: prev.wrong + (isCorrect ? 0 : 1),
    lastPracticedAt: now,
  };
  return {
    ...meta,
    attempts: {
      ...meta.attempts,
      [patternId]: nextStat,
    },
  };
}

export function getPatternAccuracy(stat: GrammarAttemptStat | undefined): PatternAccuracySummary | null {
  if (!stat) return null;
  const total = stat.correct + stat.wrong;
  if (total <= 0) return null;
  const ratio = stat.correct / total;
  return {
    total,
    correct: stat.correct,
    wrong: stat.wrong,
    ratio,
    percent: Math.round(ratio * 100),
  };
}

/** A pattern surfaces in Weak Spots whenever it has misses and accuracy sits below 75%. */
export function isPatternWeak(stat: GrammarAttemptStat | undefined): boolean {
  const summary = getPatternAccuracy(stat);
  if (!summary || summary.wrong === 0) return false;
  return summary.ratio < 0.75;
}

export function getWeakPatternIds(meta: GrammarMetaState): Set<string> {
  const weak = new Set<string>();
  for (const [id, stat] of Object.entries(meta.attempts)) {
    if (isPatternWeak(stat)) weak.add(id);
  }
  return weak;
}

export function getRecommendedResumePattern(
  patterns: readonly GrammarPattern[],
  studiedIds: ReadonlySet<string>,
  lastPatternId: string | null
): GrammarPattern {
  if (lastPatternId) {
    const remembered = patterns.find((p) => p.id === lastPatternId);
    if (remembered) return remembered;
  }
  const firstUnstudied = patterns.find((p) => !studiedIds.has(p.id));
  return firstUnstudied ?? patterns[0];
}

export function getChapterWatermarkKanji(japaneseTitle: string): string {
  const trimmed = japaneseTitle.trim();
  return trimmed ? Array.from(trimmed)[0] : "文";
}

export function totalGrammarAttempts(meta: GrammarMetaState): number {
  let sum = 0;
  for (const stat of Object.values(meta.attempts)) {
    sum += stat.correct + stat.wrong;
  }
  return sum;
}
