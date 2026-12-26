// Astra's recorded voice. Clips live in public/voice/astra/<clip>.mp3 and are fetched only
// when played. A clip that is missing or won't play falls back to the app's usual voice.
import { useCallback, useSyncExternalStore } from "react";

export const astraClipUrl = (clip: string) => `/voice/astra/${clip}.mp3`;

type ClipAudio = Pick<HTMLAudioElement, "play" | "pause" | "src" | "onerror" | "onplaying">;

/** One shared audio element, so Astra never talks over herself. */
export function createClipPlayer(makeAudio: () => ClipAudio = () => new Audio()) {
  let audio: ClipAudio | null = null;
  let turn = 0;
  let loading: string | null = null;
  const listeners = new Set<() => void>();

  const setLoading = (clip: string | null) => {
    if (loading === clip) return;
    loading = clip;
    listeners.forEach((listener) => listener());
  };

  return {
    play(clip: string, fallback: () => void) {
      audio ??= makeAudio();
      audio.pause();
      const mine = ++turn;
      let failed = false;
      const fail = () => {
        // An older clip being replaced or stopped also "fails"; only the current one counts.
        if (mine !== turn || failed) return;
        failed = true;
        setLoading(null);
        fallback();
      };
      audio.onerror = fail;
      audio.onplaying = () => {
        if (mine === turn) setLoading(null);
      };
      setLoading(clip);
      audio.src = astraClipUrl(clip);
      audio.play().catch(fail);
    },
    stop() {
      turn += 1;
      audio?.pause();
      setLoading(null);
    },
    getLoading: () => loading,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const player = createClipPlayer();

export const stopAstraVoice = () => player.stop();

/** `say` plays a recorded clip, or speaks `text` with `speak` when there is no recording. */
export function useAstraVoice(speak: (text: string) => void) {
  const loadingClip = useSyncExternalStore(player.subscribe, player.getLoading, player.getLoading);
  const say = useCallback(
    (clip: string, text: string) => {
      window.speechSynthesis?.cancel();
      player.play(clip, () => speak(text));
    },
    [speak],
  );
  return { say, loadingClip };
}
