import React from "react";

export type DojoFxIntensity = "low" | "medium" | "high";
export type PanelGlassMode = "clear" | "frosted";

export const PANEL_GLASS_KEY = "astra_profile_panel_glass";

export function readPanelGlass(): PanelGlassMode {
  try {
    const saved = localStorage.getItem(PANEL_GLASS_KEY);
    if (saved === "clear" || saved === "frosted") return saved;
  } catch {
    /* localStorage can be unavailable in private/restricted contexts */
  }
  return "clear";
}

export function writePanelGlass(mode: PanelGlassMode): void {
  try {
    localStorage.setItem(PANEL_GLASS_KEY, mode);
  } catch {
    /* Ignore storage write failures; in-memory mode still applies */
  }
}

export const TARGET_GRAMMAR_MATCHERS: Record<string, RegExp> = {
  "wa-desu": /は|です/g,
  "janai-desu": /じゃないです|ではありません/g,
  "desu-ka": /ですか/g,
  "no-modifier": /(?<!あ|こ|そ|ど)の/g,
  "mo-also": /も/g,
  "kosoado": /これ|それ|あれ|この|その|あの/g,
  "wo-object": /を/g,
  "ni-e-destination-time": /に|へ/g,
  "de-location-means": /で/g,
  "to-and-with": /と/g,
  "ga-arimasu-imasu": /があります|がいます/g,
  "kara-made": /から|まで/g,
  "masu-polite": /ませんでした|ません|ました|ます/g,
  "nai-plain": /ないでください|ない/g,
  "ta-past": /たことがあります|った|(?<=寝|し|見)た/g,
  "te-iru": /(?:って|んで|て|で)います/g,
  "te-kudasai": /(?:って|んで|て|で)ください/g,
  "mashou-masenka": /ませんか|ましょう/g,
  "ga-suki-jouzu": /が|大好き|好き|嫌い|上手|下手|得意/g,
  "tai-desire": /たくないです|たかったです|たいです/g,
  "temo-ii": /(?:って|んで|て|で)もいいですか|(?:って|んで|て|で)もいいです/g,
  "tewa-ikemasen": /(?:って|んで|て|で)はいけません/g,
  "ni-iku-purpose": /に行きましょう|に行きました|に行きます|に来ます/g,
  "kara-node": /だから|なので|から|ので/g,
  "kedo-ga": /けど|が(?=、)/g,
  "to-omoimasu": /と思います/g,
  "deshou": /でしょう/g,
  "yori-houga": /より|の方が/g,
};

export function renderHighlightedSentence(
  japanese: string,
  patternId: string
): React.ReactNode {
  const matcher = TARGET_GRAMMAR_MATCHERS[patternId];
  if (!matcher) return japanese;

  const regex = new RegExp(matcher.source, matcher.flags);
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(japanese)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(japanese.slice(lastIndex, match.index));
    }
    nodes.push(
      <span key={`${patternId}-${match.index}`} className="gd-ex-hit">
        {match[0]}
      </span>
    );
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) break;
  }

  if (lastIndex < japanese.length) {
    nodes.push(japanese.slice(lastIndex));
  }

  return nodes;
}
