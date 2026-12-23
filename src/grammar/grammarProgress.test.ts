import test from "node:test";
import assert from "node:assert/strict";
import { GRAMMAR_PATTERNS } from "./grammarCurriculum";
import {
  DEFAULT_GRAMMAR_META,
  getChapterWatermarkKanji,
  getPatternAccuracy,
  getRecommendedResumePattern,
  getWeakPatternIds,
  isPatternWeak,
  recordGrammarAttempt,
  sanitizeGrammarMeta,
  totalGrammarAttempts,
} from "./grammarProgress";

const T0 = 1_800_000_000_000;

test("sanitizeGrammarMeta validates corrupt and partial inputs safely", () => {
  assert.deepEqual(sanitizeGrammarMeta(null), { ...DEFAULT_GRAMMAR_META, attempts: {} });
  assert.deepEqual(sanitizeGrammarMeta("bad"), { ...DEFAULT_GRAMMAR_META, attempts: {} });
  assert.deepEqual(sanitizeGrammarMeta([]), { ...DEFAULT_GRAMMAR_META, attempts: {} });

  const cleaned = sanitizeGrammarMeta({
    lastPatternId: "wa-desu",
    showKana: false,
    showEnglish: "yes",
    attempts: {
      "wa-desu": { correct: 3.9, wrong: 1, lastPracticedAt: T0 },
      "empty-row": { correct: 0, wrong: 0, lastPracticedAt: T0 },
      "bad-row": "nope",
    },
  });

  assert.equal(cleaned.lastPatternId, "wa-desu");
  assert.equal(cleaned.showKana, false);
  assert.equal(cleaned.showEnglish, true);
  assert.deepEqual(cleaned.attempts["wa-desu"], { correct: 3, wrong: 1, lastPracticedAt: T0 });
  assert.equal(cleaned.attempts["empty-row"], undefined);
  assert.equal(cleaned.attempts["bad-row"], undefined);
});

test("recordGrammarAttempt, accuracy, and weak-spot graduation work cleanly", () => {
  let meta = sanitizeGrammarMeta(null);
  assert.equal(getPatternAccuracy(meta.attempts["wa-desu"]), null);
  assert.equal(isPatternWeak(meta.attempts["wa-desu"]), false);

  meta = recordGrammarAttempt(meta, "wa-desu", false, T0);
  assert.deepEqual(getPatternAccuracy(meta.attempts["wa-desu"]), {
    total: 1,
    correct: 0,
    wrong: 1,
    ratio: 0,
    percent: 0,
  });
  assert.equal(isPatternWeak(meta.attempts["wa-desu"]), true);
  assert.equal(getWeakPatternIds(meta).has("wa-desu"), true);

  // Two rights (2/3 = 66.7%) stays weak; third right (3/4 = 75%) graduates out.
  meta = recordGrammarAttempt(meta, "wa-desu", true, T0 + 10);
  meta = recordGrammarAttempt(meta, "wa-desu", true, T0 + 20);
  assert.equal(isPatternWeak(meta.attempts["wa-desu"]), true);

  meta = recordGrammarAttempt(meta, "wa-desu", true, T0 + 30);
  assert.equal(isPatternWeak(meta.attempts["wa-desu"]), false);
  assert.equal(getWeakPatternIds(meta).size, 0);
  assert.equal(totalGrammarAttempts(meta), 4);
});

test("getRecommendedResumePattern prefers last visited, then first unstudied, then first", () => {
  const first = GRAMMAR_PATTERNS[0];
  const second = GRAMMAR_PATTERNS[1];
  const third = GRAMMAR_PATTERNS[2];

  assert.equal(getRecommendedResumePattern(GRAMMAR_PATTERNS, new Set(), third.id).id, third.id);
  assert.equal(getRecommendedResumePattern(GRAMMAR_PATTERNS, new Set([first.id]), null).id, second.id);
  assert.equal(
    getRecommendedResumePattern(GRAMMAR_PATTERNS, new Set([first.id]), "nonexistent-id").id,
    second.id
  );
  const allStudied = new Set(GRAMMAR_PATTERNS.map((p) => p.id));
  assert.equal(getRecommendedResumePattern(GRAMMAR_PATTERNS, allStudied, null).id, first.id);
});

test("getChapterWatermarkKanji extracts the leading kanji cleanly", () => {
  assert.equal(getChapterWatermarkKanji("名詞と基本文"), "名");
  assert.equal(getChapterWatermarkKanji("助詞と存在"), "助");
  assert.equal(getChapterWatermarkKanji("  理由と比較"), "理");
  assert.equal(getChapterWatermarkKanji(""), "文");
});
