import React, { useMemo, useState } from "react";
import { Award, BookOpen, Flame } from "lucide-react";
import { lastDays, RANK_THRESHOLDS, RANK_TITLES, rankProgress, type ProfileLanguage } from "./profileGreeting";

interface ProfileStandingProps {
  xp: number;
  streak: number;
  correct: number;
  attempts: number;
  studyDates: string[];
  language: ProfileLanguage;
  getRankTitle: (xp: number) => string;
  intensity: "low" | "medium" | "high";
  hiraganaSeen?: number;
  hiraganaTotal?: number;
  badgesEarned?: number;
  badgesTotal?: number;
  onJumpMastery?: () => void;
}

const COPY = {
  en: {
    topRank: "Top rank reached",
    toNext: (n: string, rank: string) => `${n} XP to ${rank}`,
    xp: "XP",
    streakUnit: "day streak",
    accuracy: "accuracy",
    ofCorrect: (c: string, a: string) => `${c} of ${a} correct`,
    noAnswers: "No answers yet",
    constellation: "Rank progress",
    week: "Last 7 days",
    weekdays: ["S", "M", "T", "W", "T", "F", "S"],
    studied: "studied",
    notStudied: "not studied",
    kana: "Hiragana",
    badges: "Badges",
  },
  ja: {
    topRank: "最高位に到達しました",
    toNext: (n: string, rank: string) => `${rank}まであと${n}XP`,
    xp: "XP",
    streakUnit: "日連続",
    accuracy: "正解率",
    ofCorrect: (c: string, a: string) => `${a}問中${c}問正解`,
    noAnswers: "まだ回答がありません",
    constellation: "称号の進み具合",
    week: "直近7日間",
    weekdays: ["日", "月", "火", "水", "木", "金", "土"],
    studied: "学習した",
    notStudied: "学習なし",
    kana: "平仮名",
    badges: "記章",
  },
} as const;

// A four-point sparkle with concave sides, centred on 0,0.
const sparkle = (r: number) =>
  `M0 ${-r} C ${r * 0.14} ${-r * 0.34} ${r * 0.34} ${-r * 0.14} ${r} 0 C ${r * 0.34} ${r * 0.14} ${r * 0.14} ${r * 0.34} 0 ${r} C ${-r * 0.14} ${r * 0.34} ${-r * 0.34} ${r * 0.14} ${-r} 0 C ${-r * 0.34} ${-r * 0.14} ${-r * 0.14} ${-r * 0.34} 0 ${-r} Z`;

const NODES = [
  { x: 18, y: 38 },
  { x: 90, y: 16 },
  { x: 162, y: 34 },
  { x: 234, y: 12 },
  { x: 302, y: 30 },
];

function Constellation({
  xp,
  label,
  language,
}: {
  xp: number;
  label: string;
  language: ProfileLanguage;
}) {
  const { index, fraction } = rankProgress(xp);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const preview = hoveredIdx !== null ? RANK_TITLES[hoveredIdx] : null;

  return (
    <div className="pf-const-wrap">
      <svg className="pf-const" viewBox="0 0 320 54" role="img" aria-label={label}>
        {NODES.slice(0, -1).map((a, i) => {
          const b = NODES[i + 1];
          const fullyLit = i < index;
          const partial = i === index ? fraction : 0;
          return (
            <g key={i}>
              <line className="pf-const__line" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {(fullyLit || partial > 0) && (
                <line
                  className="pf-const__line pf-const__line--lit"
                  x1={a.x}
                  y1={a.y}
                  x2={a.x + (b.x - a.x) * (fullyLit ? 1 : partial)}
                  y2={a.y + (b.y - a.y) * (fullyLit ? 1 : partial)}
                  style={{ animationDelay: `${0.35 + i * 0.14}s` }}
                />
              )}
            </g>
          );
        })}
        {NODES.map((n, i) => {
          const lit = i <= index;
          const current = i === index;
          const tier = RANK_TITLES[i];
          const nodeLabel = `${language === "ja" ? tier.ja : tier.en} (${tier.xp.toLocaleString()} XP)`;
          return (
            <g
              key={i}
              transform={`translate(${n.x} ${n.y})`}
              className="pf-const__node"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
              tabIndex={0}
              aria-label={nodeLabel}
            >
              <circle r={16} fill="transparent" />
              {current && <circle className="pf-const__halo" r={14} />}
              {hoveredIdx === i && <circle className="pf-const__hover-ring" r={11} />}
              <path
                className={`pf-const__star${lit ? " pf-const__star--lit" : ""}`}
                d={sparkle(current ? 10 : lit ? 7.5 : 5.5)}
              />
            </g>
          );
        })}
      </svg>
      <div className="pf-const-caption" aria-hidden={!preview}>
        {preview ? (
          <>
            <b>{language === "ja" ? preview.ja : preview.en}</b>
            <span>{preview.xp.toLocaleString()} XP</span>
          </>
        ) : (
          <span className="opacity-55">
            {language === "ja" ? "星に触れて称号を表示" : "Hover a star for rank tier"}
          </span>
        )}
      </div>
    </div>
  );
}

function ProfileStanding({
  xp,
  streak,
  correct,
  attempts,
  studyDates,
  language,
  getRankTitle,
  intensity,
  hiraganaSeen,
  hiraganaTotal,
  badgesEarned,
  badgesTotal,
  onJumpMastery,
}: ProfileStandingProps) {
  const c = COPY[language];
  const { index, next } = rankProgress(xp);
  const rankName = getRankTitle(xp);
  const studiedSet = useMemo(() => new Set(studyDates), [studyDates]);
  const week = useMemo(() => lastDays(studiedSet, new Date(), 7), [studiedSet]);

  const pct = attempts > 0 ? Math.round((correct / attempts) * 100) : null;
  const R = 21;
  const CIRC = 2 * Math.PI * R;
  const showQuickLinks =
    typeof hiraganaSeen === "number" &&
    typeof hiraganaTotal === "number" &&
    typeof badgesEarned === "number" &&
    typeof badgesTotal === "number";

  return (
    <section className={`pf-card pf-standing${intensity === "high" ? " has-sheen" : ""}`} data-fx={intensity}>
      <div className="pf-standing__rank">
        <div className="pf-standing__rank-text">
          <div className="pf-standing__rank-eyebrow">
            {language === "ja" ? "現在の称号" : "Scholar Rank"}
          </div>
          <h3 className="pf-rank-name">{rankName}</h3>
          <p className="pf-rank-sub">
            <b className="pf-num">{xp.toLocaleString()}</b> {c.xp} ·{" "}
            {next === null
              ? c.topRank
              : c.toNext((next - xp).toLocaleString(), getRankTitle(RANK_THRESHOLDS[index + 1]))}
          </p>
        </div>
        <Constellation xp={xp} label={`${c.constellation}: ${rankName}`} language={language} />
      </div>

      <div className={`pf-stats${showQuickLinks ? " has-third" : ""}`}>
        {/* Streak + 7-day stars */}
        <div className="pf-stat">
          <div className="pf-stat__main">
            <Flame className="pf-stat__flame" aria-hidden="true" />
            <span className="pf-stat__num">{streak}</span>
            <span className="pf-stat__unit">{c.streakUnit}</span>
          </div>
          <ul className="pf-week" aria-label={c.week}>
            {week.map((d) => (
              <li
                key={d.iso}
                className={`pf-week__day${d.studied ? " is-studied" : ""}${d.isToday ? " is-today" : ""}`}
                title={`${d.iso} · ${d.studied ? c.studied : c.notStudied}`}
                aria-label={`${d.iso}: ${d.studied ? c.studied : c.notStudied}`}
              >
                <i className="pf-week__star" />
                <b>{c.weekdays[d.weekday]}</b>
              </li>
            ))}
          </ul>
        </div>

        {/* Accuracy ring */}
        <div className="pf-stat pf-stat--accuracy">
          <svg className="pf-ring" viewBox="0 0 52 52" aria-hidden="true">
            <circle className="pf-ring__track" cx="26" cy="26" r={R} />
            {pct !== null && (
              <circle
                className="pf-ring__value"
                cx="26"
                cy="26"
                r={R}
                strokeDasharray={`${(CIRC * pct) / 100} ${CIRC}`}
                transform="rotate(-90 26 26)"
              />
            )}
          </svg>
          <div className="pf-stat__text">
            <div className="pf-stat__main">
              <span className="pf-stat__num">{pct === null ? "–" : `${pct}%`}</span>
              <span className="pf-stat__unit">{c.accuracy}</span>
            </div>
            <p className="pf-stat__sub">
              {attempts > 0 ? c.ofCorrect(correct.toLocaleString(), attempts.toLocaleString()) : c.noAnswers}
            </p>
          </div>
        </div>

        {/* Compact mastery jump chips */}
        {showQuickLinks && (
          <div className="pf-stat pf-stat--summary">
            <button
              type="button"
              onClick={onJumpMastery}
              className="pf-mini-kpi"
              title={language === "ja" ? "習得台帳を開く" : "Open Mastery tab"}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="pf-mini-kpi__val">
                {hiraganaSeen}/{hiraganaTotal}
              </span>
              <span className="pf-mini-kpi__lbl">{c.kana}</span>
            </button>
            <button
              type="button"
              onClick={onJumpMastery}
              className="pf-mini-kpi"
              title={language === "ja" ? "記章一覧を開く" : "Open Badges in Mastery tab"}
            >
              <Award className="w-3.5 h-3.5" />
              <span className="pf-mini-kpi__val">
                {badgesEarned}/{badgesTotal}
              </span>
              <span className="pf-mini-kpi__lbl">{c.badges}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default React.memo(ProfileStanding);
