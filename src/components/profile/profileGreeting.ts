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
  /** Recording in public/voice/astra/<clip>.mp3 */
  clip: string;
  jp: string;
  reading: string;
  gloss: string;
  note?: string;
}

export const PHRASE_BANKS: Record<GreetingPeriod, readonly PhraseCopy[]> = {
  morning: [
    { clip: "34", jp: "おはよう", reading: "ohayō", gloss: "Good morning", note: "Casual & warm" },
    { clip: "35", jp: "今日もいい日に", reading: "kyō mo ii hi ni", gloss: "May today be a good day", note: "Morning wish" },
    { clip: "36", jp: "少しだけ始めよう", reading: "sukoshi dake hajimeyō", gloss: "Let's start with just a little", note: "Light study" },
  ],
  afternoon: [
    { clip: "37", jp: "こんにちは", reading: "konnichiwa", gloss: "Good afternoon", note: "Polite daylight greeting" },
    { clip: "38", jp: "ひと息いれよう", reading: "hitoiki ireyō", gloss: "Let's take a quick breather", note: "Tea break" },
    { clip: "39", jp: "いい調子だね", reading: "ii chōshi da ne", gloss: "You're on a nice roll", note: "Encouragement" },
  ],
  evening: [
    { clip: "40", jp: "こんばんは", reading: "konbanwa", gloss: "Good evening", note: "Standard evening greeting" },
    { clip: "41", jp: "今日もお疲れさま", reading: "kyō mo otsukaresama", gloss: "Well done getting through today", note: "Warm appreciation" },
    { clip: "42", jp: "灯りをつけよう", reading: "akari o tsukeyō", gloss: "Let's light the lantern", note: "Cozy dusk" },
  ],
  night: [
    { clip: "43", jp: "お疲れさま", reading: "otsukaresama", gloss: "Thank you for your hard work", note: "Classic unwind" },
    { clip: "44", jp: "星が見えてきたね", reading: "hoshi ga miete kita ne", gloss: "The stars are coming out", note: "Quiet night" },
    { clip: "45", jp: "無理しないでね", reading: "muri shinaide ne", gloss: "Don't push yourself too hard", note: "Gentle reminder" },
  ],
  lateNight: [
    { clip: "46", jp: "夜更かしですね", reading: "yofukashi desu ne", gloss: "Staying up late, I see", note: "Playful night owl" },
    { clip: "47", jp: "月がきれいですね", reading: "tsuki ga kirei desu ne", gloss: "The moon is lovely tonight", note: "Poetic classic" },
    { clip: "48", jp: "おやすみなさい", reading: "oyasuminasai", gloss: "Good night — sleep well", note: "Polite rest" },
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
  /** Recording in public/voice/astra/<clip>.mp3 */
  clip: string;
  jp: string;
  reading: string;
  en: string;
  expression: AstraExpression;
  mood: "chat" | "cheer" | "tease" | "sky";
  periods?: readonly GreetingPeriod[];
  /** Saved for when the learner taps her quickly over and over. */
  fluster?: boolean;
}

export const POKE_LINES: readonly PokeLine[] = [
  {
    clip: "01",
    jp: "あ、見つけた！今日も来てくれたんだね。",
    reading: "a, mitsuketa! kyō mo kite kureta n da ne",
    en: "Ah, found you! Glad you stopped by today.",
    expression: "wave",
    mood: "chat",
  },
  {
    clip: "02",
    jp: "その調子！一文字ずつで大丈夫だよ。",
    reading: "sono chōshi! hitomoji zutsu de daijōbu da yo",
    en: "Keep that pace — one character at a time is plenty.",
    expression: "encouraging",
    mood: "cheer",
  },
  {
    clip: "03",
    jp: "ふふ、つついたら星がこぼれちゃった。",
    reading: "fufu, tsutsuitara hoshi ga koborechatta",
    en: "Hehe, you poked me and spilled a few stars.",
    expression: "pleased",
    mood: "tease",
  },
  {
    clip: "04",
    jp: "次の練習、どれにする？一緒に行こう。",
    reading: "tsugi no renshū, dore ni suru? issho ni ikō",
    en: "Which practice next? Let's head in together.",
    expression: "welcome",
    mood: "chat",
  },
  {
    clip: "05",
    jp: "ちゃんと見てるよ。最近、ぐっと上手くなったね。",
    reading: "chanto miteru yo. saikin, gutto umaku natta ne",
    en: "I'm watching, you know. You've gotten noticeably sharper.",
    expression: "celebrate",
    mood: "cheer",
  },
  {
    clip: "06",
    jp: "朝の光って、なんだか文字がきれいに見えるね。",
    reading: "asa no hikari tte, nandaka moji ga kirei ni mieru ne",
    en: "Morning light makes every brushstroke look crisp.",
    expression: "morningTea",
    mood: "sky",
    periods: ["morning"],
  },
  {
    clip: "07",
    jp: "温かいお茶でも淹れよっか。ゆっくり始めよう。",
    reading: "atatakai ocha demo ireyokka. yukkuri hajimeyō",
    en: "Shall we steep a warm cup of tea? No rush today.",
    expression: "morningTea",
    mood: "chat",
    periods: ["morning"],
  },
  {
    clip: "08",
    jp: "窓の向こう、夕焼けがきれい。少し休んでく？",
    reading: "mado no mukō, yūyake ga kirei. sukoshi yasundeku?",
    en: "Pretty sunset past the window. Taking a short breather?",
    expression: "intro",
    mood: "sky",
    periods: ["evening"],
  },
  {
    clip: "09",
    jp: "ふぁあ…まだ起きてるの？一回だけにして寝ようね。",
    reading: "faā… mada okiteru no? ikkai dake ni shite neyō ne",
    en: "Yawn… still awake? Just one quick round, then sleep okay?",
    expression: "sleepy",
    mood: "sky",
    periods: ["lateNight"],
  },
  {
    clip: "10",
    jp: "ねえ、夜更かししすぎじゃない？……なんてね。",
    reading: "nē, yofukashi shisugi ja nai? …nante ne",
    en: "Hey, aren't you staying up way too late? …Just teasing.",
    expression: "trying",
    mood: "sky",
    periods: ["night", "lateNight"],
  },
  {
    clip: "11",
    jp: "も、もう…くすぐったいってば！",
    reading: "mo, mō… kusuguttai tteba!",
    en: "H-hey… that actually tickles!",
    expression: "trying",
    mood: "tease",
    fluster: true,
  },
  {
    clip: "12",
    jp: "音も聴けるよ。吹き出しを押してみてね。",
    reading: "oto mo kikeru yo. fukidashi o oshite mite ne",
    en: "You can hear me read this — tap the bubble anytime.",
    expression: "focused",
    mood: "chat",
  },
  // ── Teasing ──
  {
    clip: "13",
    jp: "もしかして、私に会いに来ただけ？",
    reading: "moshikashite, watashi ni ai ni kita dake?",
    en: "Wait… did you only come here to see me?",
    expression: "intro",
    mood: "tease",
  },
  {
    clip: "14",
    jp: "「あと一回だけ」って、何回目かな？",
    reading: "\"ato ikkai dake\" tte, nankaime kana?",
    en: "“Just one more round”… how many is that now?",
    expression: "focused",
    mood: "tease",
  },
  {
    clip: "15",
    jp: "つつくの、上手になったね。漢字もその調子で！",
    reading: "tsutsuku no, jōzu ni natta ne. kanji mo sono chōshi de!",
    en: "You're getting good at poking me. Now do that with kanji!",
    expression: "pleased",
    mood: "tease",
  },
  {
    clip: "16",
    jp: "そんなに見つめても、答えは出ないよ？",
    reading: "sonna ni mitsumetemo, kotae wa denai yo?",
    en: "Staring at me won't give you the answers, you know?",
    expression: "trying",
    mood: "tease",
  },
  {
    clip: "17",
    jp: "「ぬ」と「め」、まだ迷ってる？",
    reading: "\"nu\" to \"me\", mada mayotteru?",
    en: "Still mixing up ぬ and め?",
    expression: "intro",
    mood: "tease",
  },
  // ── Gentle ──
  {
    clip: "18",
    jp: "忘れても大丈夫。また一緒に覚えよう。",
    reading: "wasuretemo daijōbu. mata issho ni oboeyō",
    en: "It's okay to forget. We'll learn it again together.",
    expression: "mirror",
    mood: "chat",
  },
  {
    clip: "19",
    jp: "今日は来てくれただけで、えらいよ。",
    reading: "kyō wa kite kureta dake de, erai yo",
    en: "Just showing up today already counts.",
    expression: "welcome",
    mood: "cheer",
  },
  {
    clip: "20",
    jp: "ゆっくりでいいよ。星も一つずつ光るから。",
    reading: "yukkuri de ii yo. hoshi mo hitotsu zutsu hikaru kara",
    en: "Take your time. Stars light up one by one, too.",
    expression: "mirror",
    mood: "chat",
  },
  {
    clip: "21",
    jp: "肩の力を抜いて、深呼吸しよ。",
    reading: "kata no chikara o nuite, shinkokyū shiyo",
    en: "Drop your shoulders and take a deep breath with me.",
    expression: "welcome",
    mood: "chat",
  },
  {
    clip: "22",
    jp: "間違いは、覚えている途中のしるしだよ。",
    reading: "machigai wa, oboete iru tochū no shirushi da yo",
    en: "A mistake just means you're partway to knowing it.",
    expression: "encouraging",
    mood: "cheer",
  },
  // ── Playful ──
  {
    clip: "23",
    jp: "じゃーん！今日は帽子の星がひとつ多いんだよ。",
    reading: "jān! kyō wa bōshi no hoshi ga hitotsu ōi n da yo",
    en: "Ta-da! My hat has one extra star today.",
    expression: "celebrate",
    mood: "chat",
  },
  {
    clip: "24",
    jp: "魔法の呪文、いくよ…「ヒラガナ・オボエール」！",
    reading: "mahō no jumon, iku yo… \"hiragana oboēru\"!",
    en: "Spell time… “Hiragana Rememberus”!",
    expression: "encouraging",
    mood: "cheer",
  },
  {
    clip: "25",
    jp: "にゃーって言ってみて。…え、私から？にゃ、にゃー。",
    reading: "nyā tte itte mite. …e, watashi kara? nya, nyā",
    en: "Say “nyā” for me. …Huh, me first? N-nyā.",
    expression: "trying",
    mood: "tease",
  },
  {
    clip: "26",
    jp: "今の気分、漢字一文字だと何？私は「星」！",
    reading: "ima no kibun, kanji hitomoji da to nani? watashi wa \"hoshi\"!",
    en: "Your mood in one kanji? Mine's 星, star!",
    expression: "celebrate",
    mood: "chat",
  },
  // ── Time of day ──
  {
    clip: "27",
    jp: "寝ぐせ、ついてない？私は大丈夫、帽子があるから。",
    reading: "neguse, tsuite nai? watashi wa daijōbu, bōshi ga aru kara",
    en: "Any bed hair? Mine's safe, thanks to the hat.",
    expression: "pleased",
    mood: "tease",
    periods: ["morning"],
  },
  {
    clip: "28",
    jp: "お昼のあとは眠いよね。一問で起こしてあげる。",
    reading: "ohiru no ato wa nemui yo ne. ichimon de okoshite ageru",
    en: "Sleepy after lunch? One question and you're awake.",
    expression: "focused",
    mood: "sky",
    periods: ["afternoon"],
  },
  {
    clip: "29",
    jp: "今日のこと、日本語でひとこと言える？「楽しかった」でもいいよ。",
    reading: "kyō no koto, nihongo de hitokoto ieru? \"tanoshikatta\" demo ii yo",
    en: "One line about today, in Japanese? “It was fun” counts.",
    expression: "welcome",
    mood: "sky",
    periods: ["evening"],
  },
  {
    clip: "30",
    jp: "寝る前に、好きな文字をひとつ書いてみない？",
    reading: "neru mae ni, suki na moji o hitotsu kaite minai?",
    en: "Before bed, want to write one character you love?",
    expression: "intro",
    mood: "sky",
    periods: ["night"],
  },
  {
    clip: "31",
    jp: "しーっ。星が寝てるから、小声で勉強しよ。",
    reading: "shī. hoshi ga neteru kara, kogoe de benkyō shiyo",
    en: "Shh. The stars are asleep, so let's study in whispers.",
    expression: "focused",
    mood: "sky",
    periods: ["lateNight"],
  },
  // ── Only when tapped again and again ──
  {
    clip: "32",
    jp: "ちょ、ちょっと！帽子が落ちちゃう！",
    reading: "cho, chotto! bōshi ga ochichau!",
    en: "W-wait! My hat's going to fall off!",
    expression: "celebrate",
    mood: "tease",
    fluster: true,
  },
  {
    clip: "33",
    jp: "連打は禁止です！…漢字の練習なら、いくらでもいいけど。",
    reading: "renda wa kinshi desu! …kanji no renshū nara, ikura demo ii kedo",
    en: "No rapid-fire tapping! …Kanji practice, though, as much as you like.",
    expression: "focused",
    mood: "tease",
    fluster: true,
  },
];

/** A quick run of taps earns a flustered reaction on every fifth one, not every other one. */
export const FLUSTER_EVERY = 5;

export interface PokeContext {
  period: GreetingPeriod;
  /** How many taps in a row, counting this one. */
  rapidCount?: number;
  /** The portrait on screen right now, so the next tap visibly changes it. */
  showing?: AstraExpression;
}

/**
 * Deals Astra's lines like a shuffled deck: every line for this time of day is heard once
 * before any comes back, and each tap moves her to a different pose than the last one.
 * One deck is kept for the whole visit, so leaving Profile and returning doesn't restart it.
 */
export function createPokeDeck(random: () => number = Math.random) {
  let deck: number[] = [];
  let deckPeriod: GreetingPeriod | null = null;
  let last = -1;
  let lastFluster = -1;

  const shuffle = (items: number[]): number[] => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };

  /** Shuffles this period's lines, spreading the time-of-day ones so they don't bunch at the end. */
  const freshCards = (period: GreetingPeriod): number[] => {
    const anytime: number[] = [];
    const timed: number[] = [];
    POKE_LINES.forEach((line, i) => {
      if (line.fluster) return;
      if (!line.periods) anytime.push(i);
      else if (line.periods.includes(period)) timed.push(i);
    });
    const cards = shuffle(anytime);
    const gap = Math.floor(cards.length / Math.max(1, timed.length));
    shuffle(timed).forEach((card, n) => cards.splice(n * (gap + 1) + Math.floor(random() * 2), 0, card));
    return cards;
  };

  return function draw({ period, rapidCount = 1, showing }: PokeContext): { index: number; line: PokeLine } {
    if (rapidCount % FLUSTER_EVERY === 0) {
      const pool = POKE_LINES.map((_, i) => i).filter((i) => POKE_LINES[i].fluster && i !== lastFluster);
      const fresh = pool.filter((i) => POKE_LINES[i].expression !== showing);
      const choices = fresh.length ? fresh : pool;
      const index = choices[Math.floor(random() * choices.length)];
      lastFluster = index;
      last = index;
      return { index, line: POKE_LINES[index] };
    }

    if (deckPeriod !== period) {
      deck = [];
      deckPeriod = period;
    }

    const previous = last >= 0 ? POKE_LINES[last].expression : undefined;
    const changesPose = (i: number) =>
      i !== last && POKE_LINES[i].expression !== showing && POKE_LINES[i].expression !== previous;

    let at = deck.findIndex(changesPose);
    if (at < 0) {
      // Nothing left would look different: add the next shuffle behind the leftovers.
      deck.push(...freshCards(period).filter((i) => !deck.includes(i)));
      at = Math.max(0, deck.findIndex(changesPose));
    }

    const [index] = deck.splice(at, 1);
    last = index;
    return { index, line: POKE_LINES[index] };
  };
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
