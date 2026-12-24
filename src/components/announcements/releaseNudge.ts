export type ReleaseNudgeAction = "listening-room";

export interface ReleaseNudgeConfig {
  id: string;
  eyebrow: string;
  badgeLabel?: string;
  title: string;
  body: string;
  imageSrc?: string;
  imageAlt?: string;
  /** Small portrait shown by the phone notification in place of the wide banner image. */
  avatarSrc?: string;
  primaryLabel: string;
  snoozeLabel: string;
  snoozeMs: number;
  action: ReleaseNudgeAction;
}

export type ReleaseNudgeState =
  | { status: "dismissed" }
  | { status: "snoozed"; until: number };

export interface ReleaseNudgeGates {
  hydrated: boolean;
  tourDecided: boolean;
  tourPending: boolean;
  tourReplay: boolean;
  tourVisible: boolean;
  nudgeWaitForNextVisit: boolean;
  currentScreen: string;
  showStudyRoom: boolean;
  entrancePhase: string;
  dockPanel: string | null;
  showProfilePanel: boolean;
  isTransitioning: boolean;
  state: ReleaseNudgeState | null;
  now: number;
}

export const DAY_MS = 24 * 60 * 60 * 1000;
export const NUDGE_STORAGE_PREFIX = "astra_release_nudge_";

/** Swap this config for future feature announcements — storage keys automatically scope by `id`. */
export const ACTIVE_RELEASE_NUDGE: ReleaseNudgeConfig = {
  id: "listening-room-v1",
  eyebrow: "New · Listening Room",
  badgeLabel: "Starlight Lyric Stage",
  title: "A quieter way to listen",
  body: "Narrated lessons with synced lyrics, line looping, and calm challenge pauses.",
  imageSrc: "/assets/announcements/listening-room-preview.jpg",
  imageAlt: "Preview of the Listening Room showing synced Japanese subtitles over a warm rainy window and antique clock.",
  avatarSrc: "/assets/quiz/atelier/astra-welcome-240.webp",
  primaryLabel: "Check it out now",
  snoozeLabel: "Remind me later",
  snoozeMs: DAY_MS,
  action: "listening-room",
};

export function nudgeStorageKey(id: string): string {
  return `${NUDGE_STORAGE_PREFIX}${id}`;
}

export function parseNudgeState(raw: string | null): ReleaseNudgeState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.status === "dismissed") return { status: "dismissed" };
    if (
      record.status === "snoozed" &&
      typeof record.until === "number" &&
      Number.isFinite(record.until) &&
      record.until > 0
    ) {
      return { status: "snoozed", until: record.until };
    }
  } catch {
    return null;
  }
  return null;
}

export function createDismissedState(): ReleaseNudgeState {
  return { status: "dismissed" };
}

export function createSnoozedState(now: number, snoozeMs: number = DAY_MS): ReleaseNudgeState {
  const safeDuration = Number.isFinite(snoozeMs) && snoozeMs > 0 ? snoozeMs : DAY_MS;
  return { status: "snoozed", until: now + safeDuration };
}

export function isNudgeEligible(state: ReleaseNudgeState | null, now: number): boolean {
  if (!state) return true;
  if (state.status === "dismissed") return false;
  return now >= state.until;
}

/** Central gating logic so the nudge never stacks over overlays, transitions, or the guided tour. */
export function shouldShowReleaseNudge(gates: ReleaseNudgeGates): boolean {
  return (
    gates.hydrated &&
    gates.tourDecided &&
    !gates.tourPending &&
    !gates.tourReplay &&
    !gates.tourVisible &&
    !gates.nudgeWaitForNextVisit &&
    gates.currentScreen === "menu" &&
    gates.showStudyRoom &&
    gates.entrancePhase === "idle" &&
    gates.dockPanel === null &&
    !gates.showProfilePanel &&
    !gates.isTransitioning &&
    isNudgeEligible(gates.state, gates.now)
  );
}

export function readNudgeState(id: string): ReleaseNudgeState | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return parseNudgeState(localStorage.getItem(nudgeStorageKey(id)));
  } catch {
    return null;
  }
}

export function writeNudgeState(id: string, state: ReleaseNudgeState): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(nudgeStorageKey(id), JSON.stringify(state));
  } catch {
    /* Storage can be unavailable in restricted contexts; in-memory state still hides it this session. */
  }
}
