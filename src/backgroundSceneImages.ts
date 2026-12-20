import type { BgSceneId } from "./backgroundScenes";
import scene1 from "./assets/images/bg_scene_1.jpg";
import scene2 from "./assets/images/bg_scene_2.jpg";
import scene3 from "./assets/images/bg_scene_3.jpg";
import scene4 from "./assets/images/bg_scene_4.jpg";

/** Slot N reads src/assets/images/bg_scene_N.jpg. Replace the file, keep the name, and nothing else changes. */
export const BG_SCENE_IMAGES: Record<BgSceneId, string> = {
  "scene-1": scene1,
  "scene-2": scene2,
  "scene-3": scene3,
  "scene-4": scene4,
};
