// Pure logic for the Profile hero: which part of the day it is, what Astra says,
// and her reactions when she is poked. No React in here so it is easy to test.

export type ProfileLanguage = "en" | "ja";

/** Which greeting Astra uses. */
export type GreetingPeriod = "morning" | "afternoon" | "evening" | "night" | "lateNight";

/** Which sky the mirror shows. Finer than the greeting: dawn and dusk get their own colours. */
export type SkyPhase = "dawn" | "day" | "dusk" | "night" | "deepNight";

const normalizeHour = (hour: number): number => ((Math.floor(hour) % 24) + 24) % 24;

export function getGreetingPeriod(hour: number): GreetingPeriod {
  const h = normalizeHour(hour);
  if (h >= 5 && h <= 10) return "morning";
  if (h >= 11 && h <= 16) return "afternoon";
  if (h >= 17 && h <= 20) return "evening";
  if (h >= 21) return "night";
  return "lateNight"; // 00:00 to 04:59
}

export function getSkyPhase(hour: number): SkyPhase {
  const h = normalizeHour(hour);
  if (h >= 5 && h <= 7) return "dawn";
  if (h >= 8 && h <= 16) return "day";
  if (h >= 17 && h <= 19) return "dusk";
  if (h >= 20) return "night";
  return "deepNight";
}

/** Faint kanji behind the greeting. Each one is the word for that part of the day. */
export const SKY_KANJI: Record<SkyPhase, string> = {
  dawn: "朝",
  day: "昼",
  dusk: "夕",
  night: "夜",
  deepNight: "星",
};

interface PhraseCopy {
  jp: string;
  reading: string;
  gloss: string;
}

const PHRASES: Record<GreetingPeriod, PhraseCopy> = {
  morning: { jp: "おはよう", reading: "ohayō", gloss: "Good morning" },
  afternoon: { jp: "こんにちは", reading: "konnichiwa", gloss: "Good afternoon" },
  evening: { jp: "こんばんは", reading: "konbanwa", gloss: "Good evening" },
  night: { jp: "お疲れさま", reading: "otsukaresama", gloss: "Thank you for your hard work" },
  lateNight: { jp: "夜更かしですね", reading: "yofukashi desu ne", gloss: "Staying up late, I see" },
};

const HEADLINE_EN: Record<GreetingPeriod, (name: string) => string> = {
  morning: (n) => (n ? `Good morning, ${n}.` : "Good morning."),
  afternoon: (n) => (n ? `Good afternoon, ${n}.` : "Good afternoon."),
  evening: (n) => (n ? `Good evening, ${n}.` : "Good evening."),
  night: (n) => (n ? `Long day, ${n}?` : "Long day?"),
  lateNight: (n) => (n ? `Still awake, ${n}?` : "Still awake?"),
};

const HEADLINE_JA: Record<GreetingPeriod, (name: string) => string> = {
  morning: (n) => (n ? `おはよう、${n}。` : "おはよう。"),
  afternoon: (n) => (n ? `こんにちは、${n}。` : "こんにちは。"),
  evening: (n) => (n ? `こんばんは、${n}。` : "こんばんは。"),
  night: (n) => (n ? `お疲れさま、${n}。` : "お疲れさま。"),
  lateNight: (n) => (n ? `まだ起きてるの、${n}？` : "まだ起きてるの？"),
};

export interface GreetingInput {
  period: GreetingPeriod;
  name: string;
  language: ProfileLanguage;
  streak: number;
  studiedToday: boolean;
}

export interface Greeting {
  /** Headline split into pieces so the UI can reveal it one piece at a time. */
  parts: string[];
  phrase: PhraseCopy;
  nudge: string;
}

function buildNudge({ period, language, streak, studiedToday }: GreetingInput): string {
  const late = period === "lateNight";
  const days = Math.max(0, Math.floor(streak));
  if (language === "ja") {
    if (studiedToday) return late ? "今日はもう頑張りました。そろそろ休みましょう。" : "今日はもう勉強しましたね。ここからはボーナスです。";
    if (days > 0) return late ? `短く一回だけ解けば、${days}日連続が続きます。そのあと休みましょう。` : `今日学べば、${days}日連続を守れます。`;
    return "新しい連続記録を始めるのにぴったりの日です。";
  }
  if (studiedToday) return late ? "You've already put in your work today. Sleep soon." : "You've already studied today. Anything more is a bonus.";
  if (days > 0) return late ? `One short round keeps your ${days}-day streak alive. Then sleep.` : `Study today to keep your ${days}-day streak.`;
  return "A good day to start a new streak.";
}

export function buildGreeting(input: GreetingInput): Greeting {
  const name = input.name.trim();
  const headline = (input.language === "ja" ? HEADLINE_JA : HEADLINE_EN)[input.period](name);
  // English reveals word by word; Japanese has no spaces, so it reveals greeting then name.
  const parts = input.language === "ja" ? headline.split(/(?<=、)/).filter(Boolean) : headline.split(" ");
  return { parts, phrase: PHRASES[input.period], nudge: buildNudge(input) };
}

export interface PokeLine {
  jp: string;
  reading: string;
  en: string;
}

export const POKE_LINES: readonly PokeLine[] = [
  { jp: "やあ！", reading: "yā", en: "Hey there!" },
  { jp: "どうしたの？", reading: "dō shita no", en: "What's up?" },
  { jp: "がんばって！", reading: "ganbatte", en: "You can do it!" },
  { jp: "見つけた！", reading: "mitsuketa", en: "Found you!" },
  { jp: "えへへ", reading: "ehehe", en: "Hehe" },
];

/** Picks a line different from the previous one. `random` is injectable for tests. */
export function pickPokeLine(previousIndex: number, random: () => number = Math.random): { index: number; line: PokeLine } {
  const count = POKE_LINES.length;
  let index = Math.floor(random() * count) % count;
  if (index === previousIndex) index = (index + 1) % count;
  return { index, line: POKE_LINES[index] };
}

/** Same local-date format the calendar uses: YYYY-MM-DD. */
export function toLocalIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** The last `count` local days ending today (oldest first), each flagged if studied. */
export function lastDays(
  studiedDates: ReadonlySet<string>,
  today: Date,
  count = 7,
): { iso: string; weekday: number; studied: boolean; isToday: boolean }[] {
  const out = [];
  for (let back = count - 1; back >= 0; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const iso = toLocalIso(d);
    out.push({ iso, weekday: d.getDay(), studied: studiedDates.has(iso), isToday: back === 0 });
  }
  return out;
}

/** Rank thresholds, mirrored from getScholarRankTitle in App.tsx. */
export const RANK_THRESHOLDS: readonly number[] = [0, 100, 300, 800, 1500];

export function rankProgress(xp: number): { index: number; next: number | null; fraction: number } {
  let index = 0;
  for (let i = 0; i < RANK_THRESHOLDS.length; i++) if (xp >= RANK_THRESHOLDS[i]) index = i;
  if (index === RANK_THRESHOLDS.length - 1) return { index, next: null, fraction: 1 };
  const from = RANK_THRESHOLDS[index];
  const to = RANK_THRESHOLDS[index + 1];
  return { index, next: to, fraction: Math.min(1, Math.max(0, (xp - from) / (to - from))) };
}
