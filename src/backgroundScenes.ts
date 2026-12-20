/**
 * Single source of truth for the four rotating backdrops (Study Room, dock, Reading Room).
 *
 * Scenes are named by SLOT, not by what the picture shows, so you can swap an image
 * (replace src/assets/images/bg_scene_N.jpg) without any name becoming wrong.
 * To rename a scene, change `title` / `ja` here and nowhere else.
 *
 * Keep this file free of image imports: scripts run through tsx import it, and tsx cannot load .jpg.
 * The images live in backgroundSceneImages.ts.
 */

export const BG_SCENE_IDS = ["scene-1", "scene-2", "scene-3", "scene-4"] as const;
export type BgSceneId = typeof BG_SCENE_IDS[number];

type SceneOpacity = Record<"very-dim" | "low" | "medium" | "vivid", number>;

export interface BgScene {
  id: BgSceneId;
  title: string;
  /** Japanese label for the Reading Room appearance menu. */
  ja: string;
  /** Icon on the dock's scene picker. Mood-based, so change it if you swap the picture. */
  icon: string;
  /** CSS background-position for the Study Room backdrop layer. */
  position: string;
  /** Backdrop layer opacity per "Background opacity" setting. */
  opacity: SceneOpacity;
}

/** Array position = the scene index stored in `astra_bg_scene` and used by the auto-cycle. Do not reorder. */
export const BG_SCENES: readonly BgScene[] = [
  { id: "scene-1", title: "Scene 1", ja: "シーン1", icon: "🌫️", position: "center",
    opacity: { "very-dim": 0.08, low: 0.22, medium: 0.42, vivid: 0.65 } },
  { id: "scene-2", title: "Scene 2", ja: "シーン2", icon: "🌸", position: "center",
    opacity: { "very-dim": 0.08, low: 0.22, medium: 0.42, vivid: 0.65 } },
  { id: "scene-3", title: "Scene 3", ja: "シーン3", icon: "✨", position: "center",
    opacity: { "very-dim": 0.12, low: 0.30, medium: 0.55, vivid: 0.80 } },
  { id: "scene-4", title: "Scene 4", ja: "シーン4", icon: "🌧️", position: "center top",
    opacity: { "very-dim": 0.10, low: 0.25, medium: 0.48, vivid: 0.72 } },
];

/**
 * Scene ids saved by earlier versions (localStorage `astra_reading_window` and the synced preferences).
 * Without this, a saved "night-sparkler" would fail validation and silently reset to "follow".
 */
const LEGACY_SCENE_IDS: Readonly<Record<string, BgSceneId>> = {
  "misty-sakura": "scene-1",
  "sakura-train": "scene-2",
  "night-sparkler": "scene-3",
  "rainy-window": "scene-4",
};

/** Maps an old scene id to its new one; any other value is returned unchanged. */
export function migrateLegacySceneId(value: unknown): unknown {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LEGACY_SCENE_IDS, value)
    ? LEGACY_SCENE_IDS[value]
    : value;
}
