import { test } from "node:test";
import assert from "node:assert/strict";
import { createClipPlayer } from "./astraVoice";
import { PHRASE_BANKS, POKE_LINES } from "./profileGreeting";

function fakeAudio(result: () => Promise<void> = () => Promise.resolve()) {
  return { src: "", onerror: null as any, onplaying: null as any, pause() {}, play: result };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("every line and phrase has its own clip name", () => {
  const clips = [...POKE_LINES, ...Object.values(PHRASE_BANKS).flat()].map((line) => line.clip);
  assert.equal(new Set(clips).size, clips.length);
  assert.ok(clips.every((clip) => /^\d\d$/.test(clip)));
});

test("shows loading until the clip starts", () => {
  const audio = fakeAudio();
  const player = createClipPlayer(() => audio);
  player.play("07", () => assert.fail("no fallback expected"));
  assert.equal(audio.src, "/voice/astra/07.mp3");
  assert.equal(player.getLoading(), "07");
  audio.onplaying();
  assert.equal(player.getLoading(), null);
});

test("falls back once when a clip is missing", async () => {
  const audio = fakeAudio(() => Promise.reject(new Error("NotSupportedError")));
  const player = createClipPlayer(() => audio);
  let fallbacks = 0;
  player.play("01", () => fallbacks++);
  audio.onerror?.();
  await tick();
  assert.equal(fallbacks, 1);
  assert.equal(player.getLoading(), null);
});

test("a clip that was replaced or stopped stays quiet", async () => {
  let reject = (_: Error) => {};
  const audio = fakeAudio(() => new Promise((_, no) => (reject = no)));
  const player = createClipPlayer(() => audio);
  player.play("01", () => assert.fail("stopped clips must not fall back"));
  player.stop();
  reject(new Error("AbortError"));
  await tick();
  assert.equal(player.getLoading(), null);
});
