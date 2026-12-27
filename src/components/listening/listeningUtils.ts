/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure types, lesson catalog, timing helpers, and challenge spoiler guards for the Listening Room.
 * No React and no DOM access so every behavior stays easy to test and reuse as more lessons arrive.
 */

export type ListeningPart = "main" | "hint";
export type SubtitleMode = "full" | "script" | "ear";
export type SubtitleSize = "md" | "lg";

export interface ListeningCue {
  start: number;
  text: string;
  sub: string;
  /** Optional explicit flag for future lessons to keep English/romaji veiled during challenges. */
  spoiler?: boolean;
}

export interface ListeningTrack {
  file: string;
  duration: number;
  cues: ListeningCue[];
  marks?: Record<string, [number, number]>;
  /** Optional explicit [start, end] ranges whose cues should hide English translations until answered. */
  challengeRanges?: [number, number][];
}

export interface ListeningLessonData {
  title: string;
  /** Optional per-lesson completion note shown on the Completed Lesson screen. */
  completeMessage?: string;
  /** Optional short question displayed when paused at `challengePauseAt`. */
  challengePrompt?: string;
  main: ListeningTrack & {
    challengePauseAt: number;
    answerAt: number;
    /** Optional key into `main.marks` pointing to the challenge clip for "Replay clip". */
    challengeReplayMark?: string;
  };
  hint: ListeningTrack;
}

export interface LessonCatalogEntry {
  id: string;
  jsonPath: string;
  title: string;
  jpSubtitle: string;
  description: string;
  durationSec: number;
  durationLabel: string;
  saveKey: string;
  completedKey: string;
  /** Optional per-lesson square/portrait cover URL (falls back to Astra's listening portrait). */
  cover?: string;
  completeMessage: string;
  challengePrompt: string;
}

/**
 * Registry of pre-recorded listening lessons. Add Lesson 2+ entries here as files land in `public/lessons/`.
 * `lesson-01` preserves the original `astra_listening_lesson01` storage key for seamless continuity.
 */
export const LESSON_CATALOG: readonly LessonCatalogEntry[] = [
  {
    id: "lesson-01",
    jsonPath: "/lessons/lesson-01.json",
    title: "Lesson 1: Nice to meet you",
    jpSubtitle: "はじめまして",
    description: "Meet Astra, learn a polite self-introduction, and listen for who just walked into the room.",
    durationSec: 181.55,
    durationLabel: "3 min",
    saveKey: "astra_listening_lesson01",
    completedKey: "astra_listening_done_lesson01",
    completeMessage:
      "You can introduce yourself politely in Japanese now — はじめまして, わたしは…です. Replay anytime and let the rhythm settle in.",
    challengePrompt: "What is her name, and what does she do?",
  },
  {
    id: "lesson-02",
    jsonPath: "/lessons/lesson-02.json",
    title: "Lesson 2: Yes or no?",
    jpSubtitle: "ですか",
    description: "Ask polite questions, say what something is not, and find out who Sora really is.",
    durationSec: 264.38,
    durationLabel: "4 min",
    saveKey: "astra_listening_lesson02",
    completedKey: "astra_listening_done_lesson02",
    completeMessage:
      "You can ask with ですか and say no with じゃないです now. Replay anytime and answer Yuki before she does.",
    challengePrompt: "Is Sora a student or a teacher? In which city? And what is the surprise?",
  },
  {
    id: "lesson-03",
    jsonPath: "/lessons/lesson-03.json",
    title: "Lesson 3: Whose hat is it?",
    jpSubtitle: "の・も",
    description: "Say whose, what kind and “me too”, then solve the mystery of the lost hat.",
    durationSec: 414.48,
    durationLabel: "7 min",
    saveKey: "astra_listening_lesson03",
    completedKey: "astra_listening_done_lesson03",
    completeMessage:
      "Case closed. You can say whose something is with の and add “too” with も. Replay anytime and solve it before Astra does.",
    challengePrompt: "Whose book is it? What kind of book? And whose hat is it?",
  },
  {
    id: "lesson-04",
    jsonPath: "/lessons/lesson-04.json",
    title: "Lesson 4: What is that?",
    jpSubtitle: "これ・それ・あれ",
    description: "Point at things near and far, ask what they are, and find out what is shining over the observatory.",
    durationSec: 535.18,
    durationLabel: "9 min",
    saveKey: "astra_listening_lesson04",
    completedKey: "astra_listening_done_lesson04",
    completeMessage:
      "You can point with これ, それ and あれ, and ask what something is with なん. Replay anytime and work out who is holding what.",
    challengePrompt: "What is Yuki holding, and whose is it? What is Astra holding? And what is shining far away?",
  },
  {
    id: "lesson-05",
    jsonPath: "/lessons/lesson-05.json",
    title: "Lesson 5: The night Sora woke up",
    jpSubtitle: "まとめ",
    description: "One big story with everything from Unit 1. Wake a cat, check your toolbox and open a heavy bag.",
    durationSec: 424.89,
    durationLabel: "7 min",
    saveKey: "astra_listening_lesson05",
    completedKey: "astra_listening_done_lesson05",
    completeMessage:
      "Unit 1 is complete. You can introduce yourself, ask, answer, point and say whose. Replay anytime.",
    challengePrompt: "What is Sora’s book about? Is it Astra’s? And why did Sora come here?",
  },
  {
    id: "lesson-06",
    jsonPath: "/lessons/lesson-06.json",
    title: "Lesson 6: Lost at the night market",
    jpSubtitle: "どこですか",
    description: "Leave the observatory for a winter night market. Ask where things are and track down a missing cat.",
    durationSec: 734.88,
    durationLabel: "12 min",
    saveKey: "astra_listening_lesson06",
    completedKey: "astra_listening_done_lesson06",
    completeMessage:
      "You can ask where something is with どこ, and answer with います and あります. Replay anytime and find Sora first.",
    challengePrompt: "Where is the bag? Where is Sora? And where is the umbrella?",
  },
  {
    id: "lesson-07",
    jsonPath: "/lessons/lesson-07.json",
    title: "Lesson 7: Dinner at Hana’s stall",
    jpSubtitle: "ます・を",
    description: "Sit down at the taiyaki stall, learn your first action words, and watch out for a hungry cat.",
    durationSec: 662.01,
    durationLabel: "11 min",
    saveKey: "astra_listening_lesson07",
    completedKey: "astra_listening_done_lesson07",
    completeMessage:
      "You can say what you eat, drink and watch with を, and say no with ません. Try いただきます before your next meal.",
    challengePrompt: "What does Sora drink? Does Sora eat fish? And who will eat the last taiyaki?",
  },
  {
    id: "lesson-08",
    jsonPath: "/lessons/lesson-08.json",
    title: "Lesson 8: The night train",
    jpSubtitle: "いきます",
    description: "Catch a train to the sea, watch the sunrise, and find out who is really going home.",
    durationSec: 601.96,
    durationLabel: "10 min",
    saveKey: "astra_listening_lesson08",
    completedKey: "astra_listening_done_lesson08",
    completeMessage:
      "You can say where you are going with に and へ, and ask with どこへ. Say いってきます the next time you leave home.",
    challengePrompt: "Where is Yuki going? Is Sora going back to Kyoto? And where is Astra going?",
  },
  {
    id: "lesson-09",
    jsonPath: "/lessons/lesson-09.json",
    title: "Lesson 9: Taiyaki rush",
    jpSubtitle: "つくります",
    description: "Help Hana with a long queue, make taiyaki together, and meet Sora’s strange new filling.",
    durationSec: 712.35,
    durationLabel: "12 min",
    saveKey: "astra_listening_lesson09",
    completedKey: "astra_listening_done_lesson09",
    completeMessage:
      "You can say where something happens and what you use with で, and join things or people with と. Next time you eat, say what you use.",
    challengePrompt: "Where will the customer eat? What is inside Sora’s taiyaki? And who will Sora eat it with?",
  },
  {
    id: "lesson-10",
    jsonPath: "/lessons/lesson-10.json",
    title: "Lesson 10: The last night",
    jpSubtitle: "かんばんは どこ",
    description: "Review Unit Two on the market’s last night: find Hana’s missing sign, then join the farewell party.",
    durationSec: 531.09,
    durationLabel: "9 min",
    saveKey: "astra_listening_lesson10",
    completedKey: "astra_listening_done_lesson10",
    completeMessage:
      "That is Unit Two. You can find things, say what you do and where you go, and say where it happens and with whom.",
    challengePrompt: "What does the conductor drink? Where is Yuki going? And where will Sora go home to?",
  },
  {
    id: "lesson-11",
    jsonPath: "/lessons/lesson-11.json",
    title: "Lesson 11: The missing shadow",
    jpSubtitle: "かげは どこ",
    description: "Say what you like at a winter sleepover, then chase a shadow that is very tired of naps.",
    durationSec: 801.43,
    durationLabel: "13 min",
    saveKey: "astra_listening_lesson11",
    completedKey: "astra_listening_done_lesson11",
    completeMessage:
      "You can say what you like with が, ask なにがすきですか, and say no with すきじゃないです. Now go and check your shadow.",
    challengePrompt: "What does Sora like? What does the shadow not like? And where is the shadow going?",
  },
];

/** Shelf grouping: five lessons per unit, the fifth being the review. Order follows LESSON_CATALOG. */
export interface LessonUnit {
  id: string;
  title: string;
  summary: string;
  lessonIds: readonly string[];
}

export const LESSON_UNITS: readonly LessonUnit[] = [
  {
    id: "unit-1",
    title: "Unit 1: First words",
    summary: "Introduce yourself, ask and answer, and point at things.",
    lessonIds: ["lesson-01", "lesson-02", "lesson-03", "lesson-04", "lesson-05"],
  },
  {
    id: "unit-2",
    title: "Unit 2: Out and about",
    summary: "Find things, eat, travel and make things together.",
    lessonIds: ["lesson-06", "lesson-07", "lesson-08", "lesson-09", "lesson-10"],
  },
  {
    id: "unit-3",
    title: "Unit 3: Winter at home",
    summary: "Say what you like, and follow a runaway shadow into the snow.",
    lessonIds: ["lesson-11"],
  },
];

export const PLAYBACK_RATES = [0.75, 0.9, 1] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

/** Format seconds into `m:ss`, safely clamping negative or non-finite values. */
export function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/** Remove inline TTS credit suffixes so voice attribution appears once cleanly on the shelf. */
export function cleanLessonTitle(raw: string): string {
  return raw.replace(/\s*[·•-]\s*elevenlabs(?:\.io)?\s*$/i, "").trim();
}

/** Active cue index with a gentle 0.1s lead so captions feel snappy against audio. */
export function findActiveCueIndex(cues: readonly ListeningCue[], time: number): number {
  if (cues.length === 0) return 0;
  let active = 0;
  for (let i = 0; i < cues.length; i += 1) {
    if (time >= cues[i].start - 0.1) active = i;
    else break;
  }
  return active;
}

/** End timestamp for a cue, used by Loop-line shadowing mode. */
export function getCueEndTime(cues: readonly ListeningCue[], index: number, duration: number): number {
  const next = cues[index + 1];
  const fallback = Number.isFinite(duration) && duration > 0 ? duration : (cues[index]?.start ?? 0) + 3;
  return next ? Math.max(cues[index].start + 0.4, next.start - 0.05) : fallback;
}

/** Lines with romaji/English subtitles (`sub`) are elevated visually as Japanese study phrases. */
export function isJapaneseStudyCue(cue: ListeningCue): boolean {
  return cue.sub.trim().length > 0;
}

/** Clamp a seek timestamp cleanly inside `[0, duration]`. */
export function clampTime(value: number, duration: number): number {
  if (!Number.isFinite(value)) return 0;
  const max = Number.isFinite(duration) && duration > 0 ? duration : 0;
  return Math.min(Math.max(0, value), max);
}

/**
 * Determine which time ranges belong to an active listening challenge where subtitles must not spoil the answer.
 * Priority: explicit `challengeRanges` -> `marks.clip11` -> main fallback `[challengePauseAt - 10, challengePauseAt]`.
 */
export function getChallengeRanges(
  track: ListeningTrack,
  part: ListeningPart,
  challengePauseAt?: number,
): [number, number][] {
  if (Array.isArray(track.challengeRanges) && track.challengeRanges.length > 0) {
    return track.challengeRanges.filter(
      (range): range is [number, number] =>
        Array.isArray(range) && range.length === 2 && Number.isFinite(range[0]) && Number.isFinite(range[1]) && range[1] > range[0],
    );
  }
  const clip11 = track.marks?.clip11;
  if (clip11 && clip11.length === 2 && clip11[1] > clip11[0]) {
    return [clip11];
  }
  if (part === "main" && typeof challengePauseAt === "number" && Number.isFinite(challengePauseAt) && challengePauseAt > 0) {
    return [[Math.max(0, challengePauseAt - 10), challengePauseAt]];
  }
  return [];
}

/**
 * True when a cue's `sub` (romaji/English meaning) should be hidden to avoid spoiling the challenge.
 * On `main`, meanings unlock automatically once playback reaches `answerAt`.
 * On `hint`, replay challenge lines stay veiled (learners can still tap to peek per line).
 */
export function isChallengeSpoilerCue(
  cue: ListeningCue,
  track: ListeningTrack,
  part: ListeningPart,
  mainChallengePauseAt: number | undefined,
  mainAnswerAt: number | undefined,
  currentTime: number,
): boolean {
  if (!cue.sub.trim()) return false;
  if (part === "main" && typeof mainAnswerAt === "number" && currentTime >= mainAnswerAt) {
    return false;
  }
  if (cue.spoiler === true) return true;
  const ranges = getChallengeRanges(track, part, mainChallengePauseAt);
  return ranges.some(([start, end]) => cue.start >= start - 0.05 && cue.start < end + 0.05);
}

/** Timestamp to jump to when the learner presses "Replay challenge". */
export function getChallengeReplayStart(lesson: ListeningLessonData): number | null {
  const markKey = lesson.main.challengeReplayMark ?? "clip11";
  const range = lesson.main.challengeRanges?.[0] ?? lesson.main.marks?.[markKey];
  if (range && Number.isFinite(range[0])) return Math.max(0, range[0]);
  if (Number.isFinite(lesson.main.challengePauseAt) && lesson.main.challengePauseAt > 0) {
    return Math.max(0, lesson.main.challengePauseAt - 10);
  }
  return null;
}

/** Safe localStorage progress percent (`0`–`100`). */
export function getProgressPercent(savedSeconds: number, duration: number): number {
  if (!Number.isFinite(savedSeconds) || !Number.isFinite(duration) || duration <= 0 || savedSeconds <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((savedSeconds / duration) * 100));
}
