import type { StudyTheme } from "../themeIds";
import { duelKindLabel } from "../quiz/duelSetup";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Flame,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Search,
  Settings2,
  Trash2,
  Upload,
  User,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  X,
} from "lucide-react";
import type { HiraganaItem, KatakanaItem, KanjiItem, StudentStats, VocabularyItem } from "../types";
import type { FriendRecord, FriendRequest, FriendSearchResult, MatchHistoryRecord } from "../multiplayerOnline";
import ProfileHero from "./profile/ProfileHero";
import ProfileStanding from "./profile/ProfileStanding";
import ProfileSettingsDrawer, { type SettingsTabId } from "./profile/ProfileSettingsDrawer";
import type { PanelGlassMode } from "./profile/profileGreeting";
import "./profile/profile-remake.css";

type CurrentScreen =
  | "menu"
  | "quiz"
  | "kanji-scroll"
  | "profile"
  | "results"
  | "online-multiplayer"
  | "review-deck"
  | "vocab-quiz"
  | "kanji-quiz"
  | "charts"
  | "grammar-dojo"
  | "reading-room"
  | "listening-room";
type ProfileCharSet = "hiragana" | "katakana";
type ArchiveFilter = string;
type CalViewDate = { year: number; month: number };
type ProfileTabId = "overview" | "mastery" | "social" | "account";

const NO_STUDY_DATES: string[] = [];

const TRANSLATIONS = {
  en: {
    backBtn: "Sanctuary",
    title: "Learning Record",
    settingsBtn: "Settings",
    tabOverview: "Overview",
    tabMastery: "Mastery",
    tabSocial: "Social",
    tabAccount: "Account",
    identity: "My Identity",
    identityDesc: "Share your unique code to invite companions",
    copyCode: "Copy Code",
    displayName: "Display Name",
    placeholderName: "Choose calligrapher name",
    saveBtn: "Save",
    assignedCode: "Assigned Friend Code",
    exportBtn: "Export Archive",
    importBtn: "Import Archive",
    calendarTitle: "Study Calendar",
    activeDays: "active days",
    dayStreak: "Day Streak",
    totalDaysStudied: "Days Studied",
    studiedLegend: "Studied",
    todayLegend: "Today",
    masteryBadges: "Mastery Badges",
    unlocked: "unlocked",
    locked: "Locked",
    companions: "Companions",
    friendRequests: "Friend Requests",
    findCompanions: "Find Companions",
    searchPlaceholder: "Search name or paste friend code",
    noSearchResults: "Search for a scholar to send a request.",
    noCompanions: "No companions yet. Share your code for sparring duels!",
    addCompanionBtn: "Send Request",
    companionPlaceholder: "Companion Friend Code",
    requestHint: "They will appear after accepting your request.",
    recentDuels: "Recent Duels",
    noDuels: "No duels yet. Finish a match to record your first result.",
    readingNotes: "Reading Room Notes",
    noNotes: "Words you mark while reading will appear here.",
    masteryLedger: "Mastery Ledger",
    allSyllabary: "All",
    coreSyllabary: "Core",
    voicedSyllabary: "Voiced",
    semiVoicedSyllabary: "Semi-voiced",
    combosSyllabary: "Combos",
    viewAll: "View all",
    snapshotTitle: "Script Progress",
    activityTitle: "Recent Activity",
    cloudTitle: "Cloud Progress Account",
    cloudDesc: "Keep your study progress across browsers and devices. Local storage stays available offline.",
  },
  ja: {
    backBtn: "聖域へ戻る",
    title: "学習記録",
    settingsBtn: "設定",
    tabOverview: "概要",
    tabMastery: "習得",
    tabSocial: "仲間",
    tabAccount: "アカウント",
    identity: "私のアイデンティティ",
    identityDesc: "固有コードを共有して、仲間を招待しましょう",
    copyCode: "コードをコピー",
    displayName: "表示名",
    placeholderName: "書道家の名前を入力",
    saveBtn: "保存",
    assignedCode: "フレンドコード",
    exportBtn: "進捗を書き出す",
    importBtn: "進捗を読み込む",
    calendarTitle: "学習カレンダー",
    activeDays: "日学習",
    dayStreak: "日連続",
    totalDaysStudied: "通算学習日",
    studiedLegend: "学習日",
    todayLegend: "今日",
    masteryBadges: "マスタリー記章",
    unlocked: "解除済み",
    locked: "未解除",
    companions: "仲間一覧",
    friendRequests: "フレンド申請",
    findCompanions: "仲間を探す",
    searchPlaceholder: "名前を検索、またはコードを貼り付け",
    noSearchResults: "学習者を検索して申請を送れます。",
    noCompanions: "まだ仲間がいません。コードを共有して対戦しましょう！",
    addCompanionBtn: "申請する",
    companionPlaceholder: "仲間のフレンドコード",
    requestHint: "相手が承認すると一覧に追加されます。",
    recentDuels: "最近の対戦",
    noDuels: "対戦履歴はまだありません。",
    readingNotes: "読書室のメモ",
    noNotes: "読書中に印をつけた語句が表示されます。",
    masteryLedger: "文字習得台帳",
    allSyllabary: "すべて",
    coreSyllabary: "清音",
    voicedSyllabary: "濁音",
    semiVoicedSyllabary: "半濁音",
    combosSyllabary: "拗音",
    viewAll: "すべて見る",
    snapshotTitle: "文字の進捗",
    activityTitle: "最近の記録",
    cloudTitle: "クラウド同期アカウント",
    cloudDesc: "ブラウザや端末をまたいで進捗を保存できます。オフライン保存も継続されます。",
  },
} as const;

interface ProfileScreenProps {
  profileAvatarInputRef: React.RefObject<HTMLInputElement | null>;
  progressUploadInputRef: React.RefObject<HTMLInputElement | null>;
  profileAvatar: string;
  profileNameInput: string;
  setProfileNameInput: React.Dispatch<React.SetStateAction<string>>;
  profileCharSet: ProfileCharSet;
  setProfileCharSet: React.Dispatch<React.SetStateAction<ProfileCharSet>>;
  profileError: string | null;
  isSavingProfile: boolean;
  friendUidInput: string;
  setFriendUidInput: React.Dispatch<React.SetStateAction<string>>;
  friendNameInput: string;
  setFriendNameInput: React.Dispatch<React.SetStateAction<string>>;
  addFriendError: string | null;
  isAddingFriend: boolean;
  friends: FriendRecord[];
  friendRequests: FriendRequest[];
  matchHistory: MatchHistoryRecord[];
  friendSearchInput: string;
  setFriendSearchInput: React.Dispatch<React.SetStateAction<string>>;
  friendSearchResults: FriendSearchResult[];
  friendSearchError: string | null;
  isSearchingFriends: boolean;
  pendingFriendRequestUids: Set<string>;
  myUid: string | null;
  calendarOpen: boolean;
  setCalendarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  badgesOpen: boolean;
  setBadgesOpen: React.Dispatch<React.SetStateAction<boolean>>;
  calViewDate: CalViewDate;
  setCalViewDate: React.Dispatch<React.SetStateAction<CalViewDate>>;
  archiveFilter: ArchiveFilter;
  setArchiveFilter: React.Dispatch<React.SetStateAction<ArchiveFilter>>;
  stats: StudentStats;
  HIRAGANA_DATA: HiraganaItem[];
  KATAKANA_DATA: KatakanaItem[];
  KANJI_DATA: KanjiItem[];
  VOCABULARY_DATA: VocabularyItem[];
  currentUid: () => string | null;
  getFriendCode: () => string;
  getScholarRankTitle: (xp: number) => string;
  setCurrentScreen: React.Dispatch<React.SetStateAction<CurrentScreen>>;
  showToast: (message: string) => void;
  speakJapanese: (phrase: string) => void;
  handleRemoveAvatar: () => void;
  handleSaveProfile: () => void;
  accountEmail: string | null;
  isAccountUser: boolean;
  accountBusy: boolean;
  accountError: string | null;
  clearAccountError: () => void;
  handleCreateAccount: (email: string, password: string) => Promise<void>;
  handleSignInAccount: (email: string, password: string) => Promise<void>;
  handleGoogleAccount: () => Promise<void>;
  handleResetPassword: (email: string) => Promise<void>;
  handleSignOutAccount: () => Promise<void>;
  handleDownloadProgress: () => void;
  handleAddFriend: () => void;
  handleSearchFriends: () => void;
  handleSendFriendRequestToSearchResult: (profile: FriendSearchResult) => void;
  handleAcceptFriendRequest: (request: FriendRequest) => void;
  handleDeclineFriendRequest: (requestId: string) => void;
  handleInviteFriend: (friendUid: string) => void;
  handleRemoveFriend: (friendUid: string) => void;

  language: "en" | "ja";
  setLanguage: React.Dispatch<React.SetStateAction<"en" | "ja">>;
  quizAppearance: StudyTheme;
  onQuizAppearanceChange: (id: StudyTheme) => void;
  theme: string;
  setTheme: React.Dispatch<React.SetStateAction<any>>;
  bgAnimationType: "auto" | "snow" | "sakura" | "sparkles" | "rain" | "letters" | "both" | "none";
  setBgAnimationType: React.Dispatch<
    React.SetStateAction<"auto" | "snow" | "sakura" | "sparkles" | "rain" | "letters" | "both" | "none">
  >;
  bgIntensity: "low" | "medium" | "high";
  setBgIntensity: React.Dispatch<React.SetStateAction<"low" | "medium" | "high">>;
  bgBlur: number;
  setBgBlur: React.Dispatch<React.SetStateAction<number>>;
  bgOpacity: string;
  setBgOpacity: React.Dispatch<React.SetStateAction<any>>;
  fontStyle: "digital" | "written";
  setFontStyle: React.Dispatch<React.SetStateAction<"digital" | "written">>;
  autoPronounce: boolean;
  setAutoPronounce: React.Dispatch<React.SetStateAction<boolean>>;
  availableJapaneseVoices: SpeechSynthesisVoice[];
  selectedJapaneseVoiceURI: string;
  setSelectedJapaneseVoiceURI: (voiceURI: string) => void;
  speechVoiceMode: "browser" | "cloud";
  handleSelectSpeechVoiceMode: (mode: "browser" | "cloud") => void;
  selectedCloudVoiceId: string;
  handleSelectCloudVoice: (voiceId: string) => void;
  activeBgScene: number;
  setActiveBgScene: React.Dispatch<React.SetStateAction<number>>;
}

export default function ProfileScreen(props: ProfileScreenProps) {
  const {
    profileAvatarInputRef,
    progressUploadInputRef,
    profileAvatar,
    profileNameInput,
    setProfileNameInput,
    profileCharSet,
    setProfileCharSet,
    profileError,
    isSavingProfile,
    friendUidInput,
    setFriendUidInput,
    addFriendError,
    isAddingFriend,
    friends,
    friendRequests,
    matchHistory,
    friendSearchInput,
    setFriendSearchInput,
    friendSearchResults,
    friendSearchError,
    isSearchingFriends,
    pendingFriendRequestUids,
    myUid,
    calViewDate,
    setCalViewDate,
    archiveFilter,
    setArchiveFilter,
    stats,
    HIRAGANA_DATA,
    KATAKANA_DATA,
    KANJI_DATA,
    VOCABULARY_DATA,
    currentUid,
    getFriendCode,
    getScholarRankTitle,
    setCurrentScreen,
    showToast,
    speakJapanese,
    handleRemoveAvatar,
    handleSaveProfile,
    accountEmail,
    isAccountUser,
    accountBusy,
    accountError,
    clearAccountError,
    handleCreateAccount,
    handleSignInAccount,
    handleGoogleAccount,
    handleResetPassword,
    handleSignOutAccount,
    handleDownloadProgress,
    handleAddFriend,
    handleSearchFriends,
    handleSendFriendRequestToSearchResult,
    handleAcceptFriendRequest,
    handleDeclineFriendRequest,
    handleInviteFriend,
    handleRemoveFriend,
    language,
    setLanguage,
    theme,
    setTheme,
    quizAppearance,
    onQuizAppearanceChange,
    bgAnimationType,
    setBgAnimationType,
    bgIntensity,
    setBgIntensity,
    bgBlur,
    setBgBlur,
    bgOpacity,
    setBgOpacity,
    fontStyle,
    setFontStyle,
    autoPronounce,
    setAutoPronounce,
    availableJapaneseVoices,
    selectedJapaneseVoiceURI,
    setSelectedJapaneseVoiceURI,
    speechVoiceMode,
    handleSelectSpeechVoiceMode,
    selectedCloudVoiceId,
    handleSelectCloudVoice,
  } = props;

  const reduceMotion = useReducedMotion() ?? false;
  const lowFx = bgIntensity === "low" || reduceMotion;

  const [activeTab, setActiveTab] = useState<ProfileTabId>("overview");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>("voice");
  const [panelGlass, setPanelGlass] = useState<PanelGlassMode>(() => {
    try {
      const saved = localStorage.getItem("astra_profile_panel_glass");
      if (saved === "clear" || saved === "frosted") return saved;
    } catch {}
    return "clear";
  });
  useEffect(() => {
    try {
      localStorage.setItem("astra_profile_panel_glass", panelGlass);
    } catch {}
  }, [panelGlass]);
  const [accountMode, setAccountMode] = useState<"create" | "signin">("create");
  const [accountEmailInput, setAccountEmailInput] = useState("");
  const [accountPasswordInput, setAccountPasswordInput] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);

  const settingsTriggerRef = useRef<HTMLButtonElement>(null);

  // Greeting reads the saved name rather than flickering on every keystroke.
  const [greetName, setGreetName] = useState(() => profileNameInput.trim());
  const nameEdited = useRef(false);
  useEffect(() => {
    if (!nameEdited.current) setGreetName(profileNameInput.trim());
  }, [profileNameInput]);
  useEffect(() => {
    if (!isSavingProfile && !profileError) {
      nameEdited.current = false;
      setGreetName(profileNameInput.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSavingProfile]);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const ja = language === "ja";

  const accuracyPct = stats.totalAttempts > 0 ? Math.round((stats.correctCount / stats.totalAttempts) * 100) : null;

  const hiraganaSeen = useMemo(
    () => HIRAGANA_DATA.filter((h) => (stats.characterProgress[h.kana]?.total || 0) > 0).length,
    [HIRAGANA_DATA, stats.characterProgress],
  );
  const katakanaSeen = useMemo(
    () => KATAKANA_DATA.filter((k) => (stats.characterProgress[k.kana]?.total || 0) > 0).length,
    [KATAKANA_DATA, stats.characterProgress],
  );

  const badges = useMemo(() => {
    const srsCardsList = Object.values(stats.srsCards || {});
    const vocabLearned = Object.keys(stats.vocabularyProgress || {}).filter((k) => stats.vocabularyProgress[k]);
    const basicHiragana = HIRAGANA_DATA.filter((h) => h.category === "basic");
    const hiraganaComplete = basicHiragana.every((h) => (stats.characterProgress[h.kana]?.total || 0) >= 1);
    const kanjiStudied = KANJI_DATA.filter((k) => (stats.characterProgress[k.kanji]?.total || 0) >= 1).length;

    return [
      {
        emoji: "🌸",
        name: ja ? "第一歩" : "First Steps",
        desc: ja ? "最初の学習問題に答える" : "Answer your first study question",
        earned: stats.totalAttempts > 0,
      },
      {
        emoji: "⚡",
        name: ja ? "サバイバー" : "Survivor",
        desc: ja ? "サバイバルモードで30点以上獲得" : "Score 30+ in survival mode",
        earned: (stats.survivalBestScore || 0) >= 30,
      },
      {
        emoji: "🔥",
        name: ja ? "修練の戦士" : "Week Warrior",
        desc: ja ? "学習を7日間継続する" : "Maintain a 7-day streak",
        earned: stats.streakCount >= 7,
      },
      {
        emoji: "💎",
        name: ja ? "不屈の精神" : "Streak Master",
        desc: ja ? "学習を30日間継続する" : "Maintain a 30-day streak",
        earned: stats.streakCount >= 30,
      },
      {
        emoji: "📦",
        name: ja ? "コレクター" : "Collector",
        desc: ja ? "SRSデッキに10枚のカードを追加" : "Add 10 cards to your SRS deck",
        earned: srsCardsList.length >= 10,
      },
      {
        emoji: "🏆",
        name: ja ? "復習の達人" : "Deck Master",
        desc: ja ? "累計50回SRSカードを復習する" : "Review 50 SRS cards total",
        earned: (stats.srsReviewedTotal || 0) >= 50,
      },
      {
        emoji: "🌊",
        name: ja ? "平仮名極めし者" : "Hiragana Complete",
        desc: ja ? "46文字の基礎的な平仮名を練習する" : "Practice all 46 basic hiragana",
        earned: hiraganaComplete,
      },
      {
        emoji: "⭐",
        name: ja ? "漢字の弟子" : "Kanji Apprentice",
        desc: ja ? "練習で25文字の漢字に出会う" : "Encounter 25 kanji in practice",
        earned: kanjiStudied >= 25,
      },
      {
        emoji: "📚",
        name: ja ? "ボキャブラリー" : "Word Collector",
        desc: ja ? "50個の単語を学習する" : "Learn 50 vocabulary words",
        earned: vocabLearned.length >= 50,
      },
      {
        emoji: "🎌",
        name: ja ? "N5言語学者" : "N5 Scholar",
        desc: ja ? `すべての${VOCABULARY_DATA.length}個の単語を習得する` : `Learn all ${VOCABULARY_DATA.length} vocabulary words`,
        earned: vocabLearned.length >= VOCABULARY_DATA.length,
      },
    ];
  }, [stats, HIRAGANA_DATA, KANJI_DATA, VOCABULARY_DATA.length, ja]);

  const earnedBadgesCount = badges.filter((b) => b.earned).length;
  const readingNotesSorted = useMemo(
    () => (stats.readingMisses || []).slice().sort((a, b) => b.lastSeen - a.lastSeen),
    [stats.readingMisses],
  );

  const openSettings = useCallback((tabId: SettingsTabId = "voice") => {
    setSettingsInitialTab(tabId);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    window.setTimeout(() => settingsTriggerRef.current?.focus(), 0);
  }, []);

  const handleOpenIdentity = useCallback(() => setActiveTab("account"), []);
  const handleJumpMastery = useCallback(() => setActiveTab("mastery"), []);

  const submitAccountForm = () => {
    if (accountMode === "create") {
      void handleCreateAccount(accountEmailInput, accountPasswordInput);
    } else {
      void handleSignInAccount(accountEmailInput, accountPasswordInput);
    }
  };

  // Calendar math
  const MONTH_NAMES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MONTH_NAMES_JA = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
  const MONTH_NAMES = ja ? MONTH_NAMES_JA : MONTH_NAMES_EN;
  const { year: calYear, month: calMonth } = calViewDate;
  const firstDOW = new Date(calYear, calMonth, 1).getDay();
  const daysInMon = new Date(calYear, calMonth + 1, 0).getDate();
  const _now = new Date();
  const todayIso = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, "0")}-${String(_now.getDate()).padStart(2, "0")}`;
  const studySet = useMemo(() => new Set(stats.studyDates || []), [stats.studyDates]);

  const navTabs: { id: ProfileTabId; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: "overview", label: t.tabOverview, icon: LayoutGrid },
    { id: "mastery", label: t.tabMastery, icon: BookOpen },
    { id: "social", label: t.tabSocial, icon: Users, badge: friendRequests.length > 0 ? friendRequests.length : undefined },
    { id: "account", label: t.tabAccount, icon: User },
  ];

  return (
    <div className="pf-shell" data-fx={bgIntensity} data-glass={panelGlass}>
      {/* ── TOP SANCTUARY BAR ── */}
      <header className="pf-topbar">
        <div className="pf-topbar__left">
          <button
            type="button"
            onClick={() => setCurrentScreen("menu")}
            className="pf-nav-pill"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.backBtn}</span>
          </button>
          <span className="pf-topbar__divider" aria-hidden="true" />
          <h1 className="pf-topbar__title">{t.title}</h1>
        </div>

        {/* Compact quick actions right at the top — zero scrolling to change voice or theme */}
        <div className="pf-topbar__actions">
          <button
            type="button"
            className="pf-quick-chip pf-quick-chip--voice"
            onClick={() => openSettings("voice")}
            title={ja ? "音声エンジンを変更" : "Change voice synthesizer"}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{speechVoiceMode === "cloud" ? "Gemini" : "Browser"}</span>
          </button>

          <button
            type="button"
            className="pf-quick-chip"
            onClick={() => {
              const next = language === "en" ? "ja" : "en";
              setLanguage(next);
              showToast(next === "ja" ? "日本語に設定されました" : "Language set to English");
            }}
            title={ja ? "英語に切り替え" : "Switch to Japanese"}
          >
            {language === "en" ? "EN" : "日本語"}
          </button>

          <button
            ref={settingsTriggerRef}
            type="button"
            className="pf-settings-trigger"
            onClick={() => openSettings("voice")}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            title={ja ? "設定を開く" : "Open settings"}
          >
            <Settings2 className="w-4 h-4" />
            <span className="pf-settings-trigger__label">{t.settingsBtn}</span>
          </button>
        </div>
      </header>

      {/* ── HERO STAGE: Greeting on the left, Astra looking inward from the right ── */}
      <ProfileHero
        name={greetName}
        avatar={profileAvatar}
        rankTitle={getScholarRankTitle(stats.xp)}
        language={language}
        streak={stats.streakCount}
        accuracyPct={accuracyPct}
        studyDates={stats.studyDates || NO_STUDY_DATES}
        intensity={bgIntensity}
        panelGlass={panelGlass}
        speakJapanese={speakJapanese}
        onOpenIdentity={handleOpenIdentity}
      />

      {/* ── STANDING STRIP: Constellation rank, streak week, accuracy ring, quick mastery KPIs ── */}
      <ProfileStanding
        xp={stats.xp}
        streak={stats.streakCount}
        correct={stats.correctCount}
        attempts={stats.totalAttempts}
        studyDates={stats.studyDates || NO_STUDY_DATES}
        language={language}
        getRankTitle={getScholarRankTitle}
        intensity={bgIntensity}
        hiraganaSeen={hiraganaSeen}
        hiraganaTotal={HIRAGANA_DATA.length}
        badgesEarned={earnedBadgesCount}
        badgesTotal={badges.length}
        onJumpMastery={handleJumpMastery}
      />

      {/* ── CLEAN TAB NAVIGATION ── */}
      <nav className="pf-tabs scrollbar-none" role="tablist" aria-label={ja ? "プロフィール表示" : "Profile sections"}>
        {navTabs.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(item.id)}
              className={`pf-tab${active ? " is-active" : ""}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="pf-tab__badge">{item.badge}</span>}
              {active && (
                <motion.span
                  layoutId="pf-tab-indicator"
                  className="pf-tab__line"
                  transition={lowFx ? { duration: 0.01 } : { type: "spring", stiffness: 460, damping: 36 }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* ── TABBED WORKSPACE ── */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          className="pf-panel-area"
          role="tabpanel"
          initial={lowFx ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={lowFx ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={lowFx ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: lowFx ? 0.12 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* ════════════ TAB 1: OVERVIEW ════════════ */}
          {activeTab === "overview" && (
            <div className="pf-overview-grid">
              {/* Calendar card */}
              <section className="pf-card pf-cal-card">
                <div className="pf-card__head">
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">{t.calendarTitle}</h3>
                  </div>
                  <span className="pf-pill-meta">
                    {studySet.size} {t.activeDays}
                  </span>
                </div>

                <div className="pf-cal-nav">
                  <button
                    type="button"
                    onClick={() =>
                      setCalViewDate(({ year, month }) => {
                        const d = new Date(year, month - 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })
                    }
                    className="pf-cal-nav__btn"
                    aria-label={ja ? "前の月" : "Previous month"}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="pf-cal-nav__label">
                    {MONTH_NAMES[calMonth]} {calYear}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCalViewDate(({ year, month }) => {
                        const d = new Date(year, month + 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })
                    }
                    className="pf-cal-nav__btn"
                    aria-label={ja ? "次の月" : "Next month"}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="pf-cal-weekdays">
                  {(ja ? ["日", "月", "火", "水", "木", "金", "土"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]).map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <div className="pf-cal-grid">
                  {Array.from({ length: firstDOW }).map((_, i) => (
                    <span key={`empty-${i}`} className="pf-cal-empty" />
                  ))}
                  {Array.from({ length: daysInMon }).map((_, i) => {
                    const day = i + 1;
                    const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const isToday = iso === todayIso;
                    const hasStudy = studySet.has(iso);
                    return (
                      <div
                        key={iso}
                        className={`pf-cal-day${hasStudy ? " is-studied" : ""}${isToday ? " is-today" : ""}`}
                        title={hasStudy ? `${iso} · ${t.studiedLegend}` : iso}
                      >
                        <span>{day}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="pf-cal-legend">
                  <span>
                    <i className="is-studied" /> {t.studiedLegend}
                  </span>
                  <span>
                    <i className="is-today" /> {t.todayLegend}
                  </span>
                  <span className="ml-auto flex items-center gap-1 opacity-80">
                    <Flame className="w-3 h-3 text-natural-terracotta" /> {stats.streakCount} {t.dayStreak}
                  </span>
                </div>
              </section>

              {/* Right column: compact snapshot + recent activity */}
              <div className="pf-overview-side">
                <section className="pf-card">
                  <div className="pf-card__head">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 pf-accent-icon" />
                      <h3 className="pf-card__title">{t.snapshotTitle}</h3>
                    </div>
                    <button type="button" className="pf-link-btn" onClick={() => setActiveTab("mastery")}>
                      <span>{t.viewAll}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="pf-bars">
                    {[
                      {
                        label: ja ? "ひらがな (Hiragana)" : "Hiragana",
                        seen: hiraganaSeen,
                        total: HIRAGANA_DATA.length,
                      },
                      {
                        label: ja ? "カタカナ (Katakana)" : "Katakana",
                        seen: katakanaSeen,
                        total: KATAKANA_DATA.length,
                      },
                    ].map((row) => {
                      const pct = row.total > 0 ? Math.min(100, Math.round((row.seen / row.total) * 100)) : 0;
                      return (
                        <div key={row.label} className="pf-bar-row">
                          <div className="pf-bar-row__meta">
                            <span>{row.label}</span>
                            <b>
                              {row.seen} / {row.total}
                            </b>
                          </div>
                          <div className="pf-bar">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Compact badge preview strip */}
                  <div className="pf-badge-strip">
                    {badges.slice(0, 5).map((b) => (
                      <div
                        key={b.name}
                        className={`pf-badge-mini${b.earned ? " is-earned" : ""}`}
                        title={`${b.name}: ${b.desc}`}
                      >
                        <span>{b.emoji}</span>
                      </div>
                    ))}
                    <span className="pf-badge-strip__count">
                      {earnedBadgesCount}/{badges.length}
                    </span>
                  </div>
                </section>

                {/* Recent activity card: latest 2 duels + latest 2 reading notes */}
                <section className="pf-card">
                  <div className="pf-card__head">
                    <div className="flex items-center gap-2 min-w-0">
                      <BookOpen className="w-4 h-4 pf-accent-icon" />
                      <h3 className="pf-card__title">{t.activityTitle}</h3>
                    </div>
                    <button
                      type="button"
                      className="pf-link-btn"
                      onClick={() => setActiveTab(matchHistory.length > 0 ? "social" : "mastery")}
                    >
                      <span>{t.viewAll}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="pf-activity-list">
                    {matchHistory.slice(0, 2).map((match) => (
                      <div key={match.id} className="pf-activity-item">
                        <div className="min-w-0">
                          <p className="pf-activity-item__title">
                            {match.opponentName} · {match.myScore}-{match.opponentScore}
                          </p>
                          <p className="pf-activity-item__sub">
                            {new Date(match.playedAt || Date.now()).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {match.difficulty}
                          </p>
                        </div>
                        <span className={`pf-result-pill is-${match.result}`}>
                          {match.result === "aborted" ? "partial" : match.result}
                        </span>
                      </div>
                    ))}

                    {readingNotesSorted.slice(0, 2).map((item) => (
                      <div key={item.dictKey} className="pf-activity-item">
                        <div className="min-w-0">
                          <p className="pf-activity-item__title font-serif">
                            {item.surface} <span className="font-sans font-normal opacity-65 text-[11px]">· {item.reading}</span>
                          </p>
                          <p className="pf-activity-item__sub truncate">{item.meaning}</p>
                        </div>
                        <span className="pf-pill-meta shrink-0">{item.count}×</span>
                      </div>
                    ))}

                    {matchHistory.length === 0 && readingNotesSorted.length === 0 && (
                      <p className="pf-empty">
                        {ja ? "対戦や読書室の記録がここに表示されます。" : "Recent duels and saved reading words appear here."}
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ════════════ TAB 2: MASTERY ════════════ */}
          {activeTab === "mastery" && (
            <div className="pf-stack">
              {/* Mastery Ledger Book */}
              <section className="pf-card">
                <div className="pf-ledger-head">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">{t.masteryLedger}</h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="pf-seg pf-seg--compact">
                      {(["hiragana", "katakana"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setProfileCharSet(s)}
                          className={`pf-seg__btn${profileCharSet === s ? " is-active" : ""}`}
                        >
                          {s === "hiragana" ? "ひ Hiragana" : "カ Katakana"}
                        </button>
                      ))}
                    </div>
                    <span className="pf-pill-meta">
                      {profileCharSet === "hiragana"
                        ? `${hiraganaSeen} / ${HIRAGANA_DATA.length}`
                        : `${katakanaSeen} / ${KATAKANA_DATA.length}`}
                    </span>
                  </div>
                </div>

                <div className="pf-filter-chips">
                  {[
                    { id: "all", label: t.allSyllabary },
                    { id: "basic", label: t.coreSyllabary },
                    { id: "dakuon", label: t.voicedSyllabary },
                    { id: "handakuon", label: t.semiVoicedSyllabary },
                    { id: "yoon", label: t.combosSyllabary },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setArchiveFilter(chip.id)}
                      className={`pf-filter-chip${archiveFilter === chip.id ? " is-active" : ""}`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="pf-kana-grid custom-scrollbar">
                  {(profileCharSet === "hiragana" ? HIRAGANA_DATA : KATAKANA_DATA)
                    .filter((k) => archiveFilter === "all" || k.category === archiveFilter)
                    .map((item) => {
                      const data = stats.characterProgress[item.kana] || { correct: 0, total: 0 };
                      let tier = "none";
                      let tierBadge = "";
                      if (data.total > 0) {
                        const acc = data.correct / data.total;
                        if (acc >= 0.82 && data.total >= 4) {
                          tier = "gold";
                          tierBadge = "Au";
                        } else if (acc >= 0.6 && data.total >= 2) {
                          tier = "silver";
                          tierBadge = "Ag";
                        } else {
                          tier = "bronze";
                          tierBadge = "Cu";
                        }
                      }

                      return (
                        <button
                          key={item.kana}
                          type="button"
                          onClick={() => speakJapanese(item.kana)}
                          className={`pf-kana-tile is-${tier}`}
                          title={`${item.kana} (${item.romaji}) — ${data.correct}/${data.total}`}
                        >
                          {tierBadge && <span className="pf-kana-tile__tier">{tierBadge}</span>}
                          <span className="pf-kana-tile__char">{item.kana}</span>
                          <span className="pf-kana-tile__romaji">{item.romaji}</span>
                          <span className="pf-kana-tile__stat">
                            <Volume2 className="w-2.5 h-2.5" />
                            {data.correct}/{data.total}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* Badges Grid */}
              <section className="pf-card">
                <div className="pf-card__head">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">{t.masteryBadges}</h3>
                  </div>
                  <span className="pf-pill-meta">
                    {earnedBadgesCount} / {badges.length} {t.unlocked}
                  </span>
                </div>

                <div className="pf-badges-grid">
                  {badges.map((badge) => (
                    <div
                      key={badge.name}
                      className={`pf-badge-card${badge.earned ? " is-earned" : ""}${badge.earned && bgIntensity === "high" ? " has-sheen" : ""}`}
                    >
                      <span className="pf-badge-card__emoji">{badge.emoji}</span>
                      <span className="pf-badge-card__name">{badge.name}</span>
                      <span className="pf-badge-card__desc">{badge.desc}</span>
                      {!badge.earned && <span className="pf-badge-card__lock">🔒 {t.locked}</span>}
                    </div>
                  ))}
                </div>
              </section>

              {/* Reading Room Notes */}
              <section className="pf-card">
                <div className="pf-card__head">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">{t.readingNotes}</h3>
                  </div>
                  <span className="pf-pill-meta">{readingNotesSorted.length} saved</span>
                </div>

                {readingNotesSorted.length === 0 ? (
                  <p className="pf-empty">{t.noNotes}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {readingNotesSorted.map((item) => (
                      <div key={item.dictKey} className="pf-note-card">
                        <div className="min-w-0">
                          <p className="font-serif text-lg font-bold text-natural-charcoal">{item.surface}</p>
                          <p className="text-xs opacity-70 mt-0.5">
                            {item.reading} · {item.meaning}
                          </p>
                        </div>
                        <span className="pf-pill-meta shrink-0">{item.count}×</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ════════════ TAB 3: SOCIAL ════════════ */}
          {activeTab === "social" && (
            <div className="pf-stack">
              <section className="pf-card pf-social-card">
                <div className="pf-card__head">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">
                      {t.companions} ({friends.length}
                      {friendRequests.length > 0 ? ` · ${friendRequests.length}` : ""})
                    </h3>
                  </div>
                </div>

                {friendRequests.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <p className="pf-label">{t.friendRequests}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {friendRequests.map((request) => (
                        <div key={request.id} className="pf-friend-row is-request">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="pf-row-avatar">
                              {request.fromAvatar ? (
                                <img src={request.fromAvatar} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <UserPlus className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-serif font-bold truncate">{request.fromName || "Astra Scholar"}</p>
                              <p className="text-[10px] font-mono opacity-60 truncate">{request.fromUid.slice(0, 16)}...</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAcceptFriendRequest(request)}
                              className="pf-icon-btn"
                              title="Accept"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeclineFriendRequest(request.id)}
                              className="pf-icon-btn is-danger"
                              title="Decline"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Search */}
                <div className="flex flex-col gap-2">
                  <p className="pf-label">{t.findCompanions}</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={friendSearchInput}
                      onChange={(e) => setFriendSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSearchFriends();
                      }}
                      placeholder={t.searchPlaceholder}
                      className="pf-input"
                    />
                    <button
                      type="button"
                      onClick={handleSearchFriends}
                      disabled={!friendSearchInput.trim() || isSearchingFriends}
                      className="pf-btn pf-btn--gold shrink-0"
                    >
                      {isSearchingFriends ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                      <span>{ja ? "検索" : "Search"}</span>
                    </button>
                  </div>
                  {friendSearchError && <p className="pf-error">{friendSearchError}</p>}

                  {friendSearchResults.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {friendSearchResults.map((profile) => {
                        const requestPending = pendingFriendRequestUids.has(profile.uid);
                        return (
                          <div key={profile.uid} className="pf-friend-row">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="pf-row-avatar relative">
                                {profile.avatar ? (
                                  <img src={profile.avatar} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <User className="w-4 h-4" />
                                )}
                                <span
                                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-natural-card ${
                                    profile.online ? "bg-emerald-400" : "bg-slate-400"
                                  }`}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-serif font-bold truncate">{profile.name}</p>
                                <p className="text-[10px] font-mono opacity-60 truncate">
                                  {requestPending ? (ja ? "申請済み" : "Request sent") : `${profile.uid.slice(0, 16)}...`}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSendFriendRequestToSearchResult(profile)}
                              disabled={requestPending}
                              className="pf-icon-btn"
                              title={requestPending ? "Request sent" : "Send friend request"}
                            >
                              {requestPending ? <CheckCircle2 className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    !friendSearchError && <p className="text-[11px] opacity-55">{t.noSearchResults}</p>
                  )}
                </div>

                {/* Add by code */}
                <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={friendUidInput}
                      onChange={(e) => setFriendUidInput(e.target.value)}
                      placeholder={t.companionPlaceholder}
                      className="pf-input"
                    />
                    <button
                      type="button"
                      onClick={handleAddFriend}
                      disabled={!friendUidInput.trim() || isAddingFriend}
                      className="pf-btn pf-btn--solid shrink-0"
                    >
                      {isAddingFriend ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                      <span>{t.addCompanionBtn}</span>
                    </button>
                  </div>
                  {addFriendError && <p className="pf-error">{addFriendError}</p>}
                  <p className="text-[11px] opacity-55">{t.requestHint}</p>
                </div>

                {/* Friends List */}
                {friends.length === 0 ? (
                  <p className="pf-empty">{t.noCompanions}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {friends.map((friend) => (
                      <div key={friend.uid} className="pf-friend-row">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="pf-row-avatar">
                            {friend.avatar ? (
                              <img src={friend.avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-serif font-bold truncate">{friend.name}</p>
                            <p className="text-[10px] font-mono opacity-60 truncate">{friend.uid?.slice(0, 16) ?? "unknown"}...</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleInviteFriend(friend.uid)}
                            className="pf-icon-btn"
                            title="Invite to duel"
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFriend(friend.uid)}
                            className="pf-icon-btn is-danger"
                            title="Remove companion"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent Duels */}
              <section className="pf-card">
                <div className="pf-card__head">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 pf-accent-icon" />
                    <h3 className="pf-card__title">{t.recentDuels}</h3>
                  </div>
                  <span className="pf-pill-meta">{matchHistory.length} saved</span>
                </div>

                {matchHistory.length === 0 ? (
                  <p className="pf-empty">{t.noDuels}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {matchHistory.map((match) => {
                      const playedDate = new Date(match.playedAt || Date.now()).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      });
                      return (
                        <div key={match.id} className="pf-duel-card">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="pf-row-avatar">
                                {match.opponentAvatar ? (
                                  <img src={match.opponentAvatar} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <User className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-serif font-bold truncate">{match.opponentName}</p>
                                <p className="text-[10px] font-mono opacity-60 truncate">
                                  {playedDate} · {match.difficulty}
                                </p>
                              </div>
                            </div>
                            <span className={`pf-result-pill is-${match.result}`}>
                              {match.result === "aborted" ? "partial" : match.result}
                            </span>
                          </div>
                          <div className="pf-duel-card__meta">
                            <span>
                              {match.myScore} - {match.opponentScore}
                            </span>
                            <span>
                              {match.protocolVersion === 2
                                ? `${match.subject ?? "kana"}${match.kind ? ` / ${duelKindLabel(match.kind)}` : ""} · `
                                : ""}
                              {match.multiplayerMode} · {match.questionCount} rounds
                              {match.endedReason && match.endedReason !== "complete" ? ` · ${match.endedReason}` : ""}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ════════════ TAB 4: ACCOUNT ════════════ */}
          {activeTab === "account" && (
            <div className="pf-stack">
              {/* Identity Name Card (Meishi) */}
              <section className="pf-card pf-meishi">
                <div className="pf-meishi__top">
                  <div className="pf-meishi__avatar">
                    <button
                      type="button"
                      onClick={() => profileAvatarInputRef.current?.click()}
                      className="pf-meishi__avatar-btn group"
                      title="Upload avatar"
                    >
                      {profileAvatar ? (
                        <img src={profileAvatar} alt="Profile Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-7 h-7 opacity-75 group-hover:scale-110 transition-transform duration-300" />
                      )}
                      <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center text-[10px] text-white font-bold">
                        {ja ? "変更" : "Change"}
                      </span>
                    </button>
                    {profileAvatar && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="absolute -top-1 -right-1 bg-natural-terracotta text-white p-1 rounded-full hover:scale-110 transition cursor-pointer shadow-sm border border-white/20"
                        title="Remove avatar"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="pf-meishi__title">{t.identity}</h3>
                    <p className="pf-meishi__sub">{t.identityDesc}</p>
                  </div>

                  {(myUid || currentUid()) && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(getFriendCode());
                        showToast(ja ? "フレンドコードをコピーしました" : "Friend code copied");
                      }}
                      className="pf-btn pf-btn--gold"
                    >
                      <Copy className="w-4 h-4" />
                      <span>{t.copyCode}</span>
                    </button>
                  )}
                </div>

                <div className="pf-fields">
                  <div className="pf-field">
                    <label className="pf-label">{t.displayName}</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={profileNameInput}
                        onChange={(e) => {
                          nameEdited.current = true;
                          setProfileNameInput(e.target.value);
                        }}
                        maxLength={24}
                        className="pf-input"
                        placeholder={t.placeholderName}
                      />
                      <button
                        type="button"
                        onClick={handleSaveProfile}
                        disabled={isSavingProfile || !profileNameInput.trim()}
                        className="pf-btn pf-btn--solid"
                      >
                        {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        <span>{t.saveBtn}</span>
                      </button>
                    </div>
                  </div>

                  <div className="pf-field">
                    <label className="pf-label">{t.assignedCode}</label>
                    <div className="pf-readout">
                      <span>{getFriendCode() || "Registering companion status..."}</span>
                    </div>
                  </div>
                </div>

                {profileError && (
                  <div className="pf-error flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{profileError}</span>
                  </div>
                )}

                <div className="pf-meishi__actions">
                  <button type="button" onClick={handleDownloadProgress} className="pf-btn">
                    <Download className="w-4 h-4" />
                    <span>{t.exportBtn}</span>
                  </button>
                  <button type="button" onClick={() => progressUploadInputRef.current?.click()} className="pf-btn">
                    <Upload className="w-4 h-4" />
                    <span>{t.importBtn}</span>
                  </button>
                </div>
              </section>

              {/* Cloud Sync Account */}
              <section className="pf-card flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Cloud className="w-5 h-5 pf-accent-icon mt-0.5 shrink-0" />
                    <div>
                      <h4 className="pf-card__title">{t.cloudTitle}</h4>
                      <p className="text-xs opacity-65 mt-0.5 leading-relaxed">{t.cloudDesc}</p>
                    </div>
                  </div>
                  {isAccountUser && <span className="pf-pill-meta is-synced">Sync active</span>}
                </div>

                {isAccountUser ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-xl p-3.5">
                    <div>
                      <p className="text-xs font-bold">{accountEmail || "Signed-in Astra account"}</p>
                      <p className="text-[11px] font-mono opacity-60 mt-0.5">Progress automatically syncs to Firebase.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSignOutAccount()}
                      disabled={accountBusy}
                      className="pf-btn pf-btn--danger"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign out
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleGoogleAccount()}
                      disabled={accountBusy}
                      className="w-full px-4 py-2.5 rounded-xl bg-white text-[#2f2f2f] border border-black/10 shadow-sm text-xs font-bold hover:bg-white/90 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <span className="w-4 h-4 rounded-full border border-[#4285f4] text-[#4285f4] font-sans font-black text-[11px] leading-4 text-center">
                        G
                      </span>
                      Continue with Google
                    </button>

                    <div className="flex items-center gap-2 text-[10px] font-mono opacity-50 uppercase tracking-widest">
                      <span className="h-px bg-current opacity-30 flex-1" />
                      <span>or use email</span>
                      <span className="h-px bg-current opacity-30 flex-1" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2.5 items-end">
                      <label className="pf-field">
                        <span className="pf-label">Email</span>
                        <input
                          type="email"
                          value={accountEmailInput}
                          onChange={(e) => setAccountEmailInput(e.target.value)}
                          placeholder="you@example.com"
                          autoComplete="email"
                          className="pf-input"
                        />
                      </label>
                      <label className="pf-field">
                        <span className="pf-label">Password</span>
                        <input
                          type="password"
                          value={accountPasswordInput}
                          onChange={(e) => setAccountPasswordInput(e.target.value)}
                          placeholder="At least 6 characters"
                          autoComplete={accountMode === "create" ? "new-password" : "current-password"}
                          className="pf-input"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={submitAccountForm}
                        disabled={accountBusy || !accountEmailInput.trim() || accountPasswordInput.length < 6}
                        className="pf-btn pf-btn--solid whitespace-nowrap"
                      >
                        {accountMode === "create" ? (
                          <>
                            <UserPlus className="w-3.5 h-3.5" /> Create account
                          </>
                        ) : (
                          <>
                            <LogIn className="w-3.5 h-3.5" /> Sign in
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                {!isAccountUser && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode((m) => (m === "create" ? "signin" : "create"));
                        setShowResetPassword(false);
                        clearAccountError();
                      }}
                      className="text-natural-forest hover:underline cursor-pointer"
                    >
                      {accountMode === "create" ? "Already have an account? Sign in" : "Need an account? Create one"}
                    </button>
                    {accountMode === "signin" && (
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((v) => !v)}
                        className="text-natural-clay hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                )}

                {!isAccountUser && accountMode === "signin" && showResetPassword && (
                  <div className="rounded-xl border border-natural-clay/25 bg-natural-clay/5 p-3 space-y-2">
                    <p className="text-[11px] font-mono opacity-75">
                      Enter your email and Astra will send a secure password-reset link.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={accountEmailInput}
                        onChange={(e) => setAccountEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="pf-input"
                      />
                      <button
                        type="button"
                        onClick={() => void handleResetPassword(accountEmailInput)}
                        disabled={accountBusy || !accountEmailInput.trim()}
                        className="pf-btn pf-btn--gold shrink-0"
                      >
                        Send link
                      </button>
                    </div>
                  </div>
                )}

                {accountError && <p className="pf-error">{accountError}</p>}
              </section>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── COMPACT SETTINGS DRAWER / MOBILE SHEET ── */}
      <ProfileSettingsDrawer
        open={settingsOpen}
        initialTab={settingsInitialTab}
        onClose={closeSettings}
        language={language}
        setLanguage={setLanguage}
        theme={theme}
        setTheme={setTheme}
        quizAppearance={quizAppearance}
        onQuizAppearanceChange={onQuizAppearanceChange}
        bgAnimationType={bgAnimationType}
        setBgAnimationType={setBgAnimationType}
        bgIntensity={bgIntensity}
        setBgIntensity={setBgIntensity}
        panelGlass={panelGlass}
        setPanelGlass={setPanelGlass}
        bgBlur={bgBlur}
        setBgBlur={setBgBlur}
        bgOpacity={bgOpacity}
        setBgOpacity={setBgOpacity}
        fontStyle={fontStyle}
        setFontStyle={setFontStyle}
        autoPronounce={autoPronounce}
        setAutoPronounce={setAutoPronounce}
        availableJapaneseVoices={availableJapaneseVoices}
        selectedJapaneseVoiceURI={selectedJapaneseVoiceURI}
        setSelectedJapaneseVoiceURI={setSelectedJapaneseVoiceURI}
        speechVoiceMode={speechVoiceMode}
        handleSelectSpeechVoiceMode={handleSelectSpeechVoiceMode}
        selectedCloudVoiceId={selectedCloudVoiceId}
        handleSelectCloudVoice={handleSelectCloudVoice}
        speakJapanese={speakJapanese}
        showToast={showToast}
      />
    </div>
  );
}
