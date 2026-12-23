import assert from "node:assert/strict";
import test from "node:test";
import {
  LESSON_CATALOG,
  clampTime,
  cleanLessonTitle,
  findActiveCueIndex,
  formatClock,
  getChallengeRanges,
  getChallengeReplayStart,
  getCueEndTime,
  getProgressPercent,
  isChallengeSpoilerCue,
  isJapaneseStudyCue,
  type ListeningLessonData,
} from "./listeningUtils";

const sampleLesson: ListeningLessonData = {
  title: "Lesson 1: Nice to meet you · elevenlabs.io",
  main: {
    file: "lesson-01.mp3",
    duration: 181.55,
    challengePauseAt: 143.25,
    answerAt: 153.25,
    marks: { clip11: [134.5, 143.25] },
    cues: [
      { start: 0, text: "こんにちは, scholar.", sub: "" },
      { start: 15.2, text: "はじめまして。", sub: "hajimemashite · Nice to meet you." },
      { start: 136.72, text: "わたしはユキです。", sub: "watashi wa Yuki desu · I am Yuki." },
      { start: 139.34, text: "東京の学生です。", sub: "Tōkyō no gakusei desu · A student in Tokyo." },
      { start: 156.01, text: "Her name is ユキ!", sub: "" },
    ],
  },
  hint: {
    file: "lesson-01-hint.mp3",
    duration: 23.31,
    marks: { clip11: [14.56, 23.31] },
    cues: [
      { start: 0.25, text: "Psst… here is a little hint.", sub: "" },
      { start: 16.78, text: "わたしはユキです。", sub: "watashi wa Yuki desu · I am Yuki." },
    ],
  },
};

test("formatClock, cleanLessonTitle, clampTime, and progress percent handle edge cases", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(-5), "0:00");
  assert.equal(formatClock(Number.NaN), "0:00");
  assert.equal(formatClock(12.8), "0:12");
  assert.equal(formatClock(181.55), "3:01");

  assert.equal(cleanLessonTitle("Lesson 1: Nice to meet you · elevenlabs.io"), "Lesson 1: Nice to meet you");
  assert.equal(cleanLessonTitle("Lesson 2: Ordering tea"), "Lesson 2: Ordering tea");

  assert.equal(clampTime(-4, 100), 0);
  assert.equal(clampTime(150, 100), 100);
  assert.equal(clampTime(42.5, 100), 42.5);

  assert.equal(getProgressPercent(0, 180), 0);
  assert.equal(getProgressPercent(90, 180), 50);
  assert.equal(getProgressPercent(220, 180), 100);
  assert.equal(LESSON_CATALOG[0].saveKey, "astra_listening_lesson01");
});

test("findActiveCueIndex, getCueEndTime, and study cue classification work cleanly", () => {
  const cues = sampleLesson.main.cues;
  assert.equal(findActiveCueIndex(cues, 0), 0);
  assert.equal(findActiveCueIndex(cues, 15.12), 1); // 0.1s lead
  assert.equal(findActiveCueIndex(cues, 140), 3);
  assert.equal(findActiveCueIndex([], 5), 0);

  assert.ok(getCueEndTime(cues, 1, 181.55) < 136.72);
  assert.equal(getCueEndTime(cues, cues.length - 1, 181.55), 181.55);

  assert.equal(isJapaneseStudyCue(cues[0]), false);
  assert.equal(isJapaneseStudyCue(cues[1]), true);
});

test("challenge spoiler guard hides English meanings during challenge and unlocks after answerAt", () => {
  const main = sampleLesson.main;
  const hint = sampleLesson.hint;
  assert.deepEqual(getChallengeRanges(main, "main", main.challengePauseAt), [[134.5, 143.25]]);
  assert.deepEqual(getChallengeReplayStart(sampleLesson), 134.5);

  // Regular intro study phrase is never hidden.
  assert.equal(isChallengeSpoilerCue(main.cues[1], main, "main", main.challengePauseAt, main.answerAt, 16), false);

  // Challenge cues hide English meanings before answerAt.
  assert.equal(isChallengeSpoilerCue(main.cues[2], main, "main", main.challengePauseAt, main.answerAt, 137), true);
  assert.equal(isChallengeSpoilerCue(main.cues[3], main, "main", main.challengePauseAt, main.answerAt, 143.25), true);

  // Once answerAt is reached on main, English meanings unlock automatically.
  assert.equal(isChallengeSpoilerCue(main.cues[2], main, "main", main.challengePauseAt, main.answerAt, 153.25), false);

  // Hint replay clip also hides English meanings so the learner can test themselves again.
  assert.equal(isChallengeSpoilerCue(hint.cues[1], hint, "hint", main.challengePauseAt, main.answerAt, 17), true);

  // Explicit spoiler flag works for future lessons without clip11 marks.
  const customTrack = {
    file: "lesson-02.mp3",
    duration: 120,
    cues: [{ start: 80, text: "コーヒーをください。", sub: "kōhī o kudasai · Coffee, please.", spoiler: true }],
  };
  assert.equal(isChallengeSpoilerCue(customTrack.cues[0], customTrack, "main", 85, 95, 81), true);
  assert.equal(isChallengeSpoilerCue(customTrack.cues[0], customTrack, "main", 85, 95, 96), false);
});
