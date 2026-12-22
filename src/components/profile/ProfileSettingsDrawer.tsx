import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Globe, Layers, Palette, SlidersHorizontal, Sparkles, Type, Volume2, X } from "lucide-react";
import type { StudyTheme } from "../../themeIds";
import { AppearancePicker, AppThemePicker } from "../Appearance";
import { appearanceLabel } from "../../appearance";
import { CLOUD_JAPANESE_VOICES } from "../../voiceCatalog";
import type { PanelGlassMode } from "./profileGreeting";

export type SettingsTabId = "voice" | "appearance" | "atmosphere";

interface ProfileSettingsDrawerProps {
  open: boolean;
  initialTab?: SettingsTabId;
  onClose: () => void;
  language: "en" | "ja";
  setLanguage: React.Dispatch<React.SetStateAction<"en" | "ja">>;
  theme: string;
  setTheme: React.Dispatch<React.SetStateAction<any>>;
  quizAppearance: StudyTheme;
  onQuizAppearanceChange: (id: StudyTheme) => void;
  bgAnimationType: "auto" | "snow" | "sakura" | "sparkles" | "rain" | "letters" | "both" | "none";
  setBgAnimationType: React.Dispatch<
    React.SetStateAction<"auto" | "snow" | "sakura" | "sparkles" | "rain" | "letters" | "both" | "none">
  >;
  bgIntensity: "low" | "medium" | "high";
  setBgIntensity: React.Dispatch<React.SetStateAction<"low" | "medium" | "high">>;
  panelGlass: PanelGlassMode;
  setPanelGlass: React.Dispatch<React.SetStateAction<PanelGlassMode>>;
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
  speakJapanese: (phrase: string) => void;
  showToast: (message: string) => void;
}

const OPACITY_OPTIONS: readonly { id: "very-dim" | "low" | "medium" | "vivid"; en: string; ja: string; pct: string }[] = [
  { id: "very-dim", en: "Dim", ja: "控えめ", pct: "10%" },
  { id: "low", en: "Soft", ja: "柔らか", pct: "25%" },
  { id: "medium", en: "Balanced", ja: "標準", pct: "45%" },
  { id: "vivid", en: "Vivid", ja: "鮮明", pct: "70%" },
];

export default function ProfileSettingsDrawer({
  open,
  initialTab = "voice",
  onClose,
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
  panelGlass,
  setPanelGlass,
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
  speakJapanese,
  showToast,
}: ProfileSettingsDrawerProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const lowFx = bgIntensity === "low" || reduceMotion;

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const ja = language === "ja";

  const tabs: { id: SettingsTabId; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: "voice", label: ja ? "音声・文字" : "Voice & Text", icon: Volume2 },
    { id: "appearance", label: ja ? "外観" : "Appearance", icon: Palette },
    { id: "atmosphere", label: ja ? "演出・背景" : "Atmosphere", icon: Sparkles },
  ];

  const intensityHints = {
    low: ja
      ? "軽量モード：粒子と星空アニメを最小限にし、電池を節約します。"
      : "Light mode: minimal particles and static sky for silky performance on any phone.",
    medium: ja
      ? "標準モード：穏やかな星屑と呼吸アニメーションを有効にします。"
      : "Balanced: twinkling stars and Astra's gentle idle motion.",
    high: ja
      ? "高演出モード：回転天球儀、視差奥行き、流れ星、光の箔押しを追加します。"
      : "Full magic: rotating astrolabe ring, pointer parallax, shooting stars, and foil sheen.",
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="pf-drawer-root"
          data-fx={bgIntensity}
          data-glass={panelGlass}
          role="dialog"
          aria-modal="true"
          aria-label={ja ? "環境設定" : "Profile Settings"}
        >
          <motion.div
            className="pf-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: lowFx ? 0.1 : 0.18, ease: "easeOut" }}
            onClick={onClose}
            onWheel={(e) => e.preventDefault()}
          />

          <motion.aside
            className="pf-drawer"
            initial={lowFx ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={lowFx ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={lowFx ? { opacity: 0 } : { opacity: 0, x: 20 }}
            transition={{ duration: lowFx ? 0.12 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Header */}
            <div className="pf-drawer__head">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="pf-drawer__icon">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="pf-drawer__title">{ja ? "工房設定" : "Sanctuary Settings"}</h2>
                  <p className="pf-drawer__sub">
                    {ja ? "音声・テーマ・魔法の演出をすぐ調整" : "Voice, themes, and celestial effects"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="pf-drawer__close"
                aria-label={ja ? "設定を閉じる" : "Close settings"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Tab Rail */}
            <div className="pf-drawer__tabs" role="tablist" aria-label={ja ? "設定カテゴリ" : "Settings sections"}>
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`pf-drawer__tab${active ? " is-active" : ""}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Content */}
            <div className="pf-drawer__body custom-scrollbar">
              {tab === "voice" && (
                <div className="pf-drawer__stack">
                  {/* Language */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Globe className="w-3.5 h-3.5" />
                      <span>{ja ? "表示言語" : "Interface Language"}</span>
                    </div>
                    <div className="pf-seg">
                      <button
                        type="button"
                        onClick={() => {
                          setLanguage("en");
                          showToast("Language set to English");
                        }}
                        className={`pf-seg__btn${language === "en" ? " is-active" : ""}`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLanguage("ja");
                          showToast("日本語に設定されました");
                        }}
                        className={`pf-seg__btn${language === "ja" ? " is-active" : ""}`}
                      >
                        日本語
                      </button>
                    </div>
                  </div>

                  {/* TTS Voice Engine */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{ja ? "読み上げ音声" : "Speech Synthesizer"}</span>
                    </div>

                    <div className="pf-seg">
                      <button
                        type="button"
                        onClick={() => handleSelectSpeechVoiceMode("browser")}
                        className={`pf-seg__btn${speechVoiceMode === "browser" ? " is-active" : ""}`}
                      >
                        Browser · Free
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectSpeechVoiceMode("cloud")}
                        className={`pf-seg__btn${speechVoiceMode === "cloud" ? " is-active is-gold" : ""}`}
                      >
                        Astra · Gemini
                      </button>
                    </div>

                    {speechVoiceMode === "browser" ? (
                      <div className="flex gap-2 min-w-0">
                        <select
                          value={selectedJapaneseVoiceURI}
                          onChange={(e) => setSelectedJapaneseVoiceURI(e.target.value)}
                          className="pf-input pf-select flex-1 min-w-0"
                          aria-label={ja ? "ブラウザ音声を選択" : "Select browser voice"}
                        >
                          <option value="" className="bg-natural-card text-natural-forest">
                            {ja ? "システム標準音声" : "Default System Voice"}
                          </option>
                          {availableJapaneseVoices.map((voice) => (
                            <option key={voice.voiceURI} value={voice.voiceURI} className="bg-natural-card text-natural-forest">
                              {voice.name} ({voice.lang})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => speakJapanese("こんにちは、一緒に頑張ろうね。")}
                          className="pf-btn pf-btn--gold shrink-0"
                          title={ja ? "音声をテスト" : "Test voice"}
                          aria-label={ja ? "音声をテスト" : "Test browser voice"}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto pr-1 custom-scrollbar">
                          {CLOUD_JAPANESE_VOICES.map((voice) => (
                            <button
                              key={voice.id}
                              type="button"
                              onClick={() => handleSelectCloudVoice(voice.id)}
                              className={`pf-voice-card${selectedCloudVoiceId === voice.id ? " is-active" : ""}`}
                            >
                              <span className="pf-voice-card__title">
                                {voice.label} · {voice.style}
                              </span>
                              <span className="pf-voice-card__meta">
                                {voice.tier} · {voice.description}
                              </span>
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => speakJapanese("こんにちは、アストラだよ。")}
                          className="pf-btn pf-btn--gold w-full"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>{ja ? "選択中の音声をプレビュー" : "Preview selected Gemini voice"}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Auto-pronounce */}
                  <button
                    type="button"
                    onClick={() => setAutoPronounce(!autoPronounce)}
                    className={`pf-switch-row${autoPronounce ? " is-on" : ""}`}
                    role="switch"
                    aria-checked={autoPronounce}
                  >
                    <div className="text-left">
                      <span className="block text-xs font-bold">
                        {ja ? "クイズ自動発音" : "Auto-pronounce on Quiz"}
                      </span>
                      <span className="block text-[11px] opacity-65 mt-0.5">
                        {ja ? "出題や回答時に自動で音声を再生します" : "Speak words automatically during practice"}
                      </span>
                    </div>
                    <span className="pf-switch" aria-hidden="true">
                      <i />
                    </span>
                  </button>

                  {/* Font Style */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Type className="w-3.5 h-3.5" />
                      <span>{ja ? "文字書体" : "Typography"}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          id: "digital" as const,
                          sample: "あ夢",
                          title: "Noto Sans JP",
                          desc: ja ? "すっきり現代的" : "Clean modern",
                          font: '"Noto Sans JP", sans-serif',
                        },
                        {
                          id: "written" as const,
                          sample: "あ夢",
                          title: "Klee One",
                          desc: ja ? "やわらかい筆文字" : "Warm brush script",
                          font: '"Klee One", cursive',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFontStyle(opt.id);
                            showToast(ja ? "書体を変更しました" : `Font set to ${opt.title}`);
                          }}
                          className={`pf-font-card${fontStyle === opt.id ? " is-active" : ""}`}
                        >
                          <span className="pf-font-card__sample" style={{ fontFamily: opt.font }}>
                            {opt.sample}
                          </span>
                          <span className="pf-font-card__title">{opt.title}</span>
                          <span className="pf-font-card__desc">{opt.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === "appearance" && (
                <div className="pf-drawer__stack">
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Palette className="w-3.5 h-3.5" />
                      <span>{ja ? "アプリテーマ" : "App Theme"}</span>
                    </div>
                    <p className="pf-sgroup__hint">
                      {ja
                        ? "プロフィールや通常画面の配色です。クイズ画面は下で別に選べます。"
                        : "Applies across the main app. Practice and duels have their own style below."}
                    </p>
                    <AppThemePicker theme={theme} onChange={setTheme} />
                  </div>

                  {/* Live Palette Preview */}
                  <div
                    className="pf-preview-card"
                    style={{
                      backgroundColor: "var(--color-natural-bg)",
                      borderColor: "var(--color-natural-border)",
                    }}
                  >
                    <div
                      className="pf-preview-card__inner"
                      style={{ backgroundColor: "var(--color-natural-card)" }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="text-2xl font-serif font-black"
                          style={{ color: "var(--color-natural-forest)" }}
                        >
                          星
                        </span>
                        <div className="text-left leading-tight">
                          <p
                            className="text-xs font-serif font-black"
                            style={{ color: "var(--color-natural-forest)" }}
                          >
                            {ja ? "星（ほし）" : "Hoshi"}
                          </p>
                          <p
                            className="text-[10px] font-mono opacity-75"
                            style={{ color: "var(--color-natural-forest-light)" }}
                          >
                            {ja ? "ライブ配色プレビュー" : "Live palette preview"}
                          </p>
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-mono px-2.5 py-1 rounded-full font-bold"
                        style={{
                          backgroundColor: "var(--color-natural-forest)",
                          color: "var(--color-natural-bg)",
                        }}
                      >
                        N5 Active
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono px-1">
                      <div className="flex gap-3">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "var(--color-natural-clay)" }} />
                          <span style={{ color: "var(--color-natural-forest-light)" }}>Accent</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "var(--color-natural-terracotta)" }} />
                          <span style={{ color: "var(--color-natural-forest-light)" }}>Highlight</span>
                        </span>
                      </div>
                      <span style={{ color: "var(--color-natural-forest-light)" }} className="uppercase tracking-wider">
                        {ja ? "適用中" : "Ready"}
                      </span>
                    </div>
                  </div>

                  {/* Panel Transparency / Glass Toggle (independent of Low–High FX) */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Layers className="w-3.5 h-3.5" />
                      <span>{ja ? "パネルの透過感" : "Panel Transparency"}</span>
                    </div>
                    <div className="pf-seg">
                      <button
                        type="button"
                        onClick={() => {
                          setPanelGlass("clear");
                          showToast(ja ? "クリアガラスに変更しました" : "Panels set to clear glass");
                        }}
                        className={`pf-seg__btn${panelGlass === "clear" ? " is-active is-gold" : ""}`}
                      >
                        {ja ? "クリア（透明・軽量）" : "Clear Glass"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelGlass("frosted");
                          showToast(ja ? "すりガラスに変更しました" : "Panels set to frosted blur");
                        }}
                        className={`pf-seg__btn${panelGlass === "frosted" ? " is-active" : ""}`}
                      >
                        {ja ? "すりガラス（ぼかし）" : "Frosted Blur"}
                      </button>
                    </div>
                    <p className="pf-sgroup__hint">
                      {panelGlass === "clear"
                        ? ja
                          ? "ぼかしを使わず、背景が透けて軽く表示されます。"
                          : "Crisp sheer cards with zero blur — lets the background shine through and feels lighter on phones."
                        : ja
                          ? "カード背後にやわらかなガラスぼかしをかけます。"
                          : "Adds soft frosted blur behind profile cards and Astra’s bubble."}
                    </p>
                  </div>

                  {/* Quiz Appearance */}
                  <details className="profile-quiz-appearance">
                    <summary>
                      {ja ? "クイズの外観" : "Quiz appearance"}{" "}
                      <span>{appearanceLabel(quizAppearance)}</span>
                    </summary>
                    <p>
                      {ja
                        ? "練習と対戦だけに適用されます。"
                        : "For Practice and duels only. Your app theme stays unchanged."}
                    </p>
                    <AppearancePicker theme={quizAppearance} onChange={onQuizAppearanceChange} />
                  </details>
                </div>
              )}

              {tab === "atmosphere" && (
                <div className="pf-drawer__stack">
                  {/* Unified Visual Effects Intensity (controls particles + new profile effects!) */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{ja ? "演出・粒子の強度" : "Effects & Particle Intensity"}</span>
                    </div>
                    <div className="pf-seg pf-seg--3">
                      {(
                        [
                          { id: "low" as const, label: ja ? "弱 · 軽量" : "Low" },
                          { id: "medium" as const, label: ja ? "中 · 標準" : "Medium" },
                          { id: "high" as const, label: ja ? "強 · 高演出" : "High" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBgIntensity(opt.id)}
                          className={`pf-seg__btn${bgIntensity === opt.id ? " is-active is-gold" : ""}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <p className="pf-sgroup__hint">{intensityHints[bgIntensity]}</p>
                  </div>

                  {/* Background Particle Effect */}
                  <div className="pf-sgroup">
                    <div className="pf-sgroup__label">
                      <span>{ja ? "背景の魔法効果" : "Background Effect"}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: "auto" as const, label: ja ? "自動" : "Auto" },
                        { id: "snow" as const, label: ja ? "雪" : "Snow" },
                        { id: "sakura" as const, label: ja ? "桜" : "Sakura" },
                        { id: "sparkles" as const, label: ja ? "輝き" : "Sparkle" },
                        { id: "rain" as const, label: ja ? "雨" : "Rain" },
                        { id: "letters" as const, label: ja ? "文字" : "Runes" },
                        { id: "both" as const, label: ja ? "両方" : "Both" },
                        { id: "none" as const, label: ja ? "無し" : "Off" },
                      ].map((anim) => (
                        <button
                          key={anim.id}
                          type="button"
                          onClick={() => setBgAnimationType(anim.id)}
                          className={`pf-chip-btn${bgAnimationType === anim.id ? " is-active" : ""}`}
                        >
                          {anim.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Blur Slider */}
                  <div className="pf-sgroup">
                    <div className="flex items-center justify-between">
                      <span className="pf-sgroup__label">{ja ? "背景のぼかし" : "Background Blur"}</span>
                      <span className="text-[11px] font-mono opacity-75">
                        {bgBlur === 0 ? (ja ? "なし" : "Off") : `${bgBlur}px`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="24"
                      step="1"
                      value={bgBlur}
                      onChange={(e) => setBgBlur(Number(e.target.value))}
                      className="pf-range"
                      aria-label={ja ? "背景のぼかし" : "Background blur"}
                    />
                  </div>

                  {/* FIXED Background Opacity using App.tsx valid keys */}
                  <div className="pf-sgroup">
                    <span className="pf-sgroup__label">{ja ? "背景の明るさ" : "Background Opacity"}</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {OPACITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setBgOpacity(opt.id);
                            showToast(ja ? `背景: ${opt.ja}` : `Background: ${opt.en}`);
                          }}
                          className={`pf-chip-btn flex-col${bgOpacity === opt.id ? " is-active" : ""}`}
                        >
                          <span>{ja ? opt.ja : opt.en}</span>
                          <span className="text-[9px] font-mono opacity-70">{opt.pct}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
