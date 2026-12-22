// Pure logic for the Celestial Sanctuary profile hero: time-of-day sky, Astra's dialogue,
// rotating Japanese phrases, mood-matched expressions, poke reactions, and FX intensity scaling.
// No React in here so every behavior is easy to test.

export type ProfileLanguage = "en" | "ja";

export type ProfileFxIntensity = "low" | "medium" | "high";

/** Which greeting Astra uses. */
export type GreetingPeriod = "morning" | "afternoon" | "evening" | "night" | "lateNight";

/** Which sky the observatory arch shows. Dawn and dusk get their own palettes. */
export type SkyPhase = "dawn" | "day" | "dusk" | "night" | "deepNight";

/** Expression slots mapped to Astra's transparent 3:4 portraits. */
export type AstraExpression =
  | "mirror"
  | "wave"
  | "welcome"
  | "pleased"
  | "celebrate"
  | "encouraging"
  | "focused"
  | "intro"
  | "trying"
  | "sleepy"
  | "morningTea";

export type PanelGlassMode = "clear" | "frosted";

export interface ProfileEffectsConfig {
  stars: boolean;
  parallax: boolean;
  astrolabe: boolean;
  shootingStar: boolean;
  breathing: boolean;
  foilSheen: boolean;
  ambientMotes: boolean;
  backdropBlur: boolean;
  burstCount: number;
  textBlurReveal: boolean;
}

export function getProfileEffectsConfig(
  intensity: ProfileFxIntensity,
  reduceMotion = false,
): ProfileEffectsConfig {
  if (reduceMotion || intensity === "low") {
    return {
      stars: false,
      parallax: false,
      astrolabe: false,
      shootingStar: false,
      breathing: false,
      foilSheen: false,
      ambientMotes: false,
      backdropBlur: false,
      burstCount: 0,
      textBlurReveal: false,
    };
  }
  if (intensity === "medium") {
    return {
      stars: true,
      parallax: false,
      astrolabe: false,
      shootingStar: false,
      breathing: true,
      foilSheen: false,
      ambientMotes: false,
      backdropBlur: true,
      burstCount: 6,
      textBlurReveal: true,
    };
  }
  return {
    stars: true,
    parallax: true,
    astrolabe: true,
    shootingStar: true,
    breathing: true,
    foilSheen: true,
    ambientMotes: true,
    backdropBlur: true,
    burstCount: 12,
    textBlurReveal: true,
  };
}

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

/** Faint kanji watermark behind the greeting. Each marks that slice of the day. */
export const SKY_KANJI: Record<SkyPhase, string> = {
  dawn: "朝",
  day: "昼",
  dusk: "夕",
  night: "夜",
  deepNight: "星",
};

export const SKY_LABELS: Record<SkyPhase, { en: string; ja: string }> = {
  dawn: { en: "Dawn", ja: "明け方" },
  day: { en: "Daylight", ja: "昼" },
  dusk: { en: "Dusk", ja: "黄昏" },
  night: { en: "Evening Sky", ja: "夜空" },
  deepNight: { en: "Starlight", ja: "星夜" },
};

export interface PhraseCopy {
  jp: string;
  reading: string;
  gloss: string;
  note?: string;
}

export const PHRASE_BANKS: Record<GreetingPeriod, readonly PhraseCopy[]> = {
  morning: [
    { jp: "おはよう", reading: "ohayō", gloss: "Good morning", note: "Casual & warm" },
    { jp: "今日もいい日に", reading: "kyō mo ii hi ni", gloss: "May today be a good day", note: "Morning wish" },
    { jp: "少しだけ始めよう", reading: "sukoshi dake hajimeyō", gloss: "Let's start with just a little", note: "Light study" },
  ],
  afternoon: [
    { jp: "こんにちは", reading: "konnichiwa", gloss: "Good afternoon", note: "Polite daylight greeting" },
    { jp: "ひと息いれよう", reading: "hitoiki ireyō", gloss: "Let's take a quick breather", note: "Tea break" },
    { jp: "いい調子だね", reading: "ii chōshi da ne", gloss: "You're on a nice roll", note: "Encouragement" },
  ],
  evening: [
    { jp: "こんばんは", reading: "konbanwa", gloss: "Good evening", note: "Standard evening greeting" },
    { jp: "今日もお疲れさま", reading: "kyō mo otsukaresama", gloss: "Well done getting through today", note: "Warm appreciation" },
    { jp: "灯りをつけよう", reading: "akari o tsukeyō", gloss: "Let's light the lantern", note: "Cozy dusk" },
  ],
  night: [
    { jp: "お疲れさま", reading: "otsukaresama", gloss: "Thank you for your hard work", note: "Classic unwind" },
    { jp: "星が見えてきたね", reading: "hoshi ga miete kita ne", gloss: "The stars are coming out", note: "Quiet night" },
    { jp: "無理しないでね", reading: "muri shinaide ne", gloss: "Don't push yourself too hard", note: "Gentle reminder" },
  ],
  lateNight: [
    { jp: "夜更かしですね", reading: "yofukashi desu ne", gloss: "Staying up late, I see", note: "Playful night owl" },
    { jp: "月がきれいですね", reading: "tsuki ga kirei desu ne", gloss: "The moon is lovely tonight", note: "Poetic classic" },
    { jp: "おやすみなさい", reading: "oyasuminasai", gloss: "Good night — sleep well", note: "Polite rest" },
  ],
};

export function getPhraseForPeriod(period: GreetingPeriod, index = 0): PhraseCopy {
  const bank = PHRASE_BANKS[period];
  const safe = ((Math.floor(index) % bank.length) + bank.length) % bank.length;
  return bank[safe];
}

const HEADLINES_EN: Record<GreetingPeriod, readonly ((name: string) => string)[]> = {
  morning: [
    (n) => (n ? `Good morning, ${n}.` : "Good morning."),
    (n) => (n ? `Fresh ink, ${n}.` : "Fresh ink, fresh day."),
    (n) => (n ? `Ready for dawn, ${n}?` : "Ready for dawn?"),
  ],
  afternoon: [
    (n) => (n ? `Good afternoon, ${n}.` : "Good afternoon."),
    (n) => (n ? `Midday check-in, ${n}.` : "Midday check-in."),
    (n) => (n ? `Quiet break, ${n}?` : "Quiet break?"),
  ],
  evening: [
    (n) => (n ? `Good evening, ${n}.` : "Good evening."),
    (n) => (n ? `Lantern's lit, ${n}.` : "The lantern's lit."),
    (n) => (n ? `Twilight suits you, ${n}.` : "Twilight suits study."),
  ],
  night: [
    (n) => (n ? `Long day, ${n}?` : "Long day?"),
    (n) => (n ? `Unwinding, ${n}?` : "Winding down?"),
    (n) => (n ? `Starlight hours, ${n}.` : "Starlight hours."),
  ],
  lateNight: [
    (n) => (n ? `Still awake, ${n}?` : "Still awake?"),
    (n) => (n ? `Moonlight scholar, ${n}?` : "Moonlight scholar?"),
    (n) => (n ? `Past midnight, ${n}…` : "Past midnight already…"),
  ],
};

const HEADLINES_JA: Record<GreetingPeriod, readonly ((name: string) => string)[]> = {
  morning: [
    (n) => (n ? `おはよう、${n}。` : "おはよう。"),
    (n) => (n ? `朝のひと筆、${n}。` : "朝のひと筆。"),
    (n) => (n ? `いい朝だね、${n}。` : "いい朝だね。"),
  ],
  afternoon: [
    (n) => (n ? `こんにちは、${n}。` : "こんにちは。"),
    (n) => (n ? `少し休もう、${n}。` : "少し休もう。"),
    (n) => (n ? `午後の時間だね、${n}。` : "午後の時間だね。"),
  ],
  evening: [
    (n) => (n ? `こんばんは、${n}。` : "こんばんは。"),
    (n) => (n ? `灯りがついたよ、${n}。` : "灯りがついたよ。"),
    (n) => (n ? `今日もよく頑張ったね、${n}。` : "今日もよく頑張ったね。"),
  ],
  night: [
    (n) => (n ? `お疲れさま、${n}。` : "お疲れさま。"),
    (n) => (n ? `静かな夜だね、${n}。` : "静かな夜だね。"),
    (n) => (n ? `ほっとひと息、${n}。` : "ほっとひと息。"),
  ],
  lateNight: [
    (n) => (n ? `まだ起きてるの、${n}？` : "まだ起きてるの？"),
    (n) => (n ? `夜更かしさんだね、${n}。` : "夜更かしさんだね。"),
    (n) => (n ? `月明かりの時間だよ、${n}。` : "月明かりの時間だよ。"),
  ],
};

export interface GreetingInput {
  period: GreetingPeriod;
  name: string;
  language: ProfileLanguage;
  streak: number;
  studiedToday: boolean;
  /** Optional headline variation selector. 0 returns the signature default line. */
  variantIndex?: number;
  /** Optional accuracy percentage (0-100) for personalized encouragement. */
  accuracyPct?: number | null;
}

export interface Greeting {
  /** Headline split into pieces so the UI can reveal it one piece at a time. */
  parts: string[];
  phrase: PhraseCopy;
  nudge: string;
  /** Short poetic aside spoken directly by Astra under the greeting. */
  whisper: string;
}

function buildNudge({ period, language, streak, studiedToday, accuracyPct }: GreetingInput): string {
  const late = period === "lateNight";
  const days = Math.max(0, Math.floor(streak));
  const sharp = typeof accuracyPct === "number" && accuracyPct >= 90;

  if (language === "ja") {
    if (studiedToday) {
      if (late) return "今日はもう頑張りました。そろそろ休みましょう。";
      if (sharp) return `今日の学習は完了。正解率${accuracyPct}%、見事ですね。`;
      return "今日はもう勉強しましたね。ここからはボーナスです。";
    }
    if (days >= 7) {
      return late
        ? `短く一回だけで、${days}日連続の記録を守れますよ。`
        : `${days}日連続すごいですね。今日もひとつ残しましょう。`;
    }
    if (days > 0) {
      return late
        ? `短く一回だけ解けば、${days}日連続が続きます。そのあと休みましょう。`
        : `今日学べば、${days}日連続を守れます。`;
    }
    return "新しい連続記録を始めるのにぴったりの日です。";
  }

  if (studiedToday) {
    if (late) return "You've already put in your work today. Sleep soon.";
    if (sharp) return `All checked off today — and holding ${accuracyPct}% accuracy.`;
    return "You've already studied today. Anything more is a bonus.";
  }
  if (days >= 7) {
    return late
      ? `One quiet round keeps your ${days}-day streak glowing. Then rest.`
      : `${days} days straight — let's keep that constellation burning today.`;
  }
  if (days > 0) {
    return late
      ? `One short round keeps your ${days}-day streak alive. Then sleep.`
      : `Study today to keep your ${days}-day streak.`;
  }
  return "A good day to start a new streak.";
}

const WHISPER_EN: Record<GreetingPeriod, string> = {
  morning: "The parchment is dry and the brushes are waiting.",
  afternoon: "Five calm minutes sticks better than an hour of rushing.",
  evening: "Every character you keep stays like a lamp in memory.",
  night: "Let's read the sky together for a minute, then unwind.",
  lateNight: "Promise me it's just one quick round before bed.",
};

const WHISPER_JA: Record<GreetingPeriod, string> = {
  morning: "墨の匂いが気持ちいい朝ですね。",
  afternoon: "急がず、5分だけでも十分に身につきますよ。",
  evening: "覚えた文字は、夜の灯りのように残ります。",
  night: "少しだけ星を眺めて、ゆっくり整えましょう。",
  lateNight: "一回だけ練習したら、ちゃんと寝てくださいね。",
};

export function buildGreeting(input: GreetingInput): Greeting {
  const name = input.name.trim();
  const list = (input.language === "ja" ? HEADLINES_JA : HEADLINES_EN)[input.period];
  const idx = ((Math.floor(input.variantIndex ?? 0) % list.length) + list.length) % list.length;
  const headline = list[idx](name);
  // English reveals word by word; Japanese splits at the comma so greeting and name stagger cleanly.
  const parts = input.language === "ja" ? headline.split(/(?<=、)/).filter(Boolean) : headline.split(" ");
  return {
    parts,
    phrase: getPhraseForPeriod(input.period, idx),
    nudge: buildNudge(input),
    whisper: (input.language === "ja" ? WHISPER_JA : WHISPER_EN)[input.period],
  };
}

export interface PokeLine {
  jp: string;
  reading: string;
  en: string;
  expression: AstraExpression;
  mood: "chat" | "cheer" | "tease" | "sky";
  periods?: readonly GreetingPeriod[];
}

export const POKE_LINES: readonly PokeLine[] = [
  {
    jp: "あ、見つけた！今日も来てくれたんだね。",
    reading: "a, mitsuketa! kyō mo kite kureta n da ne",
    en: "Ah, found you! Glad you stopped by today.",
    expression: "wave",
    mood: "chat",
  },
  {
    jp: "その調子！一文字ずつで大丈夫だよ。",
    reading: "sono chōshi! hitomoji zutsu de daijōbu da yo",
    en: "Keep that pace — one character at a time is plenty.",
    expression: "encouraging",
    mood: "cheer",
  },
  {
    jp: "ふふ、つついたら星がこぼれちゃった。",
    reading: "fufu, tsutsuitara hoshi ga koborechatta",
    en: "Hehe, you poked me and spilled a few stars.",
    expression: "pleased",
    mood: "tease",
  },
  {
    jp: "次の練習、どれにする？一緒に行こう。",
    reading: "tsugi no renshū, dore ni suru? issho ni ikō",
    en: "Which practice next? Let's head in together.",
    expression: "welcome",
    mood: "chat",
  },
  {
    jp: "ちゃんと見てるよ。最近、ぐっと上手くなったね。",
    reading: "chanto miteru yo. saikin, gutto umaku natta ne",
    en: "I'm watching, you know. You've gotten noticeably sharper.",
    expression: "celebrate",
    mood: "cheer",
  },
  {
    jp: "朝の光って、なんだか文字がきれいに見えるね。",
    reading: "asa no hikari tte, nandaka moji ga kirei ni mieru ne",
    en: "Morning light makes every brushstroke look crisp.",
    expression: "morningTea",
    mood: "sky",
    periods: ["morning"],
  },
  {
    jp: "温かいお茶でも淹れよっか。ゆっくり始めよう。",
    reading: "atatakai ocha demo ireyokka. yukkuri hajimeyō",
    en: "Shall we steep a warm cup of tea? No rush today.",
    expression: "morningTea",
    mood: "chat",
    periods: ["morning"],
  },
  {
    jp: "窓の向こう、夕焼けがきれい。少し休んでく？",
    reading: "mado no mukō, yūyake ga kirei. sukoshi yasundeku?",
    en: "Pretty sunset past the window. Taking a short breather?",
    expression: "intro",
    mood: "sky",
    periods: ["evening"],
  },
  {
    jp: "ふぁあ…まだ起きてるの？一回だけにして寝ようね。",
    reading: "faā… mada okiteru no? ikkai dake ni shite neyō ne",
    en: "Yawn… still awake? Just one quick round, then sleep okay?",
    expression: "sleepy",
    mood: "sky",
    periods: ["lateNight"],
  },
  {
    jp: "ねえ、夜更かししすぎじゃない？……なんてね。",
    reading: "nē, yofukashi shisugi ja nai? …nante ne",
    en: "Hey, aren't you staying up way too late? …Just teasing.",
    expression: "trying",
    mood: "sky",
    periods: ["night", "lateNight"],
  },
  {
    jp: "も、もう…くすぐったいってば！",
    reading: "mo, mō… kusuguttai tteba!",
    en: "H-hey… that actually tickles!",
    expression: "trying",
    mood: "tease",
  },
  {
    jp: "音も聴けるよ。吹き出しを押してみてね。",
    reading: "oto mo kikeru yo. fukidashi o oshite mite ne",
    en: "You can hear me read this — tap the bubble anytime.",
    expression: "focused",
    mood: "chat",
  },
];

/**
 * Picks a dialogue line different from `previousIndex`.
 * When `period` is passed, prefers universal lines plus lines written for that time of day.
 * Rapid consecutive pokes occasionally surface Astra's playful flustered line.
 */
export function pickPokeLine(
  previousIndex: number,
  random: () => number = Math.random,
  options?: { period?: GreetingPeriod; rapidCount?: number },
): { index: number; line: PokeLine } {
  const flusterIdx = POKE_LINES.findIndex((l) => l.expression === "trying" && l.mood === "tease");
  if ((options?.rapidCount ?? 0) >= 3 && flusterIdx >= 0 && previousIndex !== flusterIdx) {
    return { index: flusterIdx, line: POKE_LINES[flusterIdx] };
  }

  const period = options?.period;
  const eligibleIndices: number[] = [];
  for (let i = 0; i < POKE_LINES.length; i++) {
    const p = POKE_LINES[i].periods;
    if (!p || !period || p.includes(period)) eligibleIndices.push(i);
  }
  const pool = eligibleIndices.length >= 2 ? eligibleIndices : POKE_LINES.map((_, i) => i);
  const pickPos = Math.floor(random() * pool.length) % pool.length;
  let index = pool[pickPos];
  if (index === previousIndex) {
    index = pool[(pickPos + 1) % pool.length];
  }
  return { index, line: POKE_LINES[index] };
}

/** Chooses Astra's calm resting portrait based on the learner's current state and time of day. */
export function pickIdleExpression(input: {
  sky: SkyPhase;
  streak: number;
  studiedToday: boolean;
  period?: GreetingPeriod;
}): AstraExpression {
  if (input.sky === "deepNight") return "sleepy";
  if (input.studiedToday) return input.streak >= 7 ? "celebrate" : "pleased";
  if (input.sky === "dawn" || input.period === "morning") return "morningTea";
  if (input.sky === "day") return "welcome";
  if (input.sky === "dusk") return "intro";
  return "mirror";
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

export const RANK_TITLES: readonly { xp: number; en: string; ja: string }[] = [
  { xp: 0, en: "Ink Novice", ja: "墨の見習い" },
  { xp: 100, en: "Hiragana Initiate", ja: "仮名の初学者" },
  { xp: 300, en: "Calligraphy Apprentice", ja: "書道の弟子" },
  { xp: 800, en: "Shadow Decipherer", ja: "影の解読者" },
  { xp: 1500, en: "Grand Archivist", ja: "大記録官" },
];

export function rankProgress(xp: number): { index: number; next: number | null; fraction: number } {
  let index = 0;
  for (let i = 0; i < RANK_THRESHOLDS.length; i++) if (xp >= RANK_THRESHOLDS[i]) index = i;
  if (index === RANK_THRESHOLDS.length - 1) return { index, next: null, fraction: 1 };
  const from = RANK_THRESHOLDS[index];
  const to = RANK_THRESHOLDS[index + 1];
  return { index, next: to, fraction: Math.min(1, Math.max(0, (xp - from) / (to - from))) };
}
