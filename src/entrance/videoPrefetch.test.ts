import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeByteProgress,
  createVideoPrefetchStore,
  resolveEntranceStatusLine,
  shouldSkipVideoPrefetch,
  type VideoPrefetchDeps,
} from './videoPrefetch';

/** A tiny fake clock so progress throttling and retry cooldowns are deterministic. */
function makeClock(start = 1000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

function videoResponse(chunks: number[], headers: Record<string, string> = {}) {
  let idx = 0;
  const total = chunks.reduce((a, b) => a + b, 0);
  return new Response(
    new ReadableStream({
      pull(controller) {
        if (idx < chunks.length) controller.enqueue(new Uint8Array(chunks[idx++]));
        else controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(total), ...headers } },
  );
}

/** Builds a store whose Blob URLs are counted, so tests can see exactly what is revoked and when. */
function makeStore(overrides: Partial<VideoPrefetchDeps> = {}) {
  const revoked: string[] = [];
  let created = 0;
  let fetchCalls = 0;
  const clock = makeClock();
  const store = createVideoPrefetchStore({
    now: clock.now,
    createObjectURL: () => `blob:mock-${++created}`,
    revokeObjectURL: (url) => { revoked.push(url); },
    probeDecodable: async () => true,
    getEnvironment: () => ({ reducedMotion: false, connection: { effectiveType: '4g', downlink: 10 }, online: true }),
    fetchFn: (async () => { fetchCalls += 1; return videoResponse([400, 600]); }) as typeof fetch,
    ...overrides,
  });
  return { store, revoked, clock, calls: () => fetchCalls };
}

test('shouldSkipVideoPrefetch respects reduced motion, Data Saver, and constrained networks', () => {
  assert.deepEqual(shouldSkipVideoPrefetch({ reducedMotion: true }), { skip: true, reason: 'reduced-motion' });
  assert.deepEqual(
    shouldSkipVideoPrefetch({ reducedMotion: false, connection: { saveData: true, effectiveType: '4g' } }),
    { skip: true, reason: 'data-saver' },
  );
  for (const effectiveType of ['slow-2g', '2g', '3g']) {
    assert.deepEqual(
      shouldSkipVideoPrefetch({ reducedMotion: false, connection: { effectiveType } }),
      { skip: true, reason: 'constrained-network' },
    );
  }
  assert.deepEqual(
    shouldSkipVideoPrefetch({ reducedMotion: false, connection: { effectiveType: '4g', downlink: 1.0 } }),
    { skip: true, reason: 'constrained-network' },
  );
  assert.deepEqual(
    shouldSkipVideoPrefetch({ reducedMotion: false, connection: { effectiveType: '4g', downlink: 10 } }),
    { skip: false, reason: null },
  );
  assert.deepEqual(shouldSkipVideoPrefetch({ reducedMotion: false }), { skip: false, reason: null });
});

test('computeByteProgress never fakes a percentage when the total is unknown', () => {
  assert.equal(computeByteProgress(512, null), null);
  assert.equal(computeByteProgress(512, 0), null);
  assert.equal(computeByteProgress(250, 1000), 0.25);
  assert.equal(computeByteProgress(1500, 1000), 1);
});

test('resolveEntranceStatusLine gives an accurate line for every state', () => {
  const base = { posterFailed: false, posterReady: true, reduced: false, skipReason: null, mediaState: 'loading' as const, downloadProgress: null };
  assert.match(resolveEntranceStatusLine({ ...base, posterFailed: true, posterReady: false }), /artwork unavailable/i);
  assert.equal(resolveEntranceStatusLine({ ...base, posterReady: false }), 'Preparing Astra’s room…');
  assert.equal(resolveEntranceStatusLine({ ...base, reduced: true, skipReason: 'reduced-motion' }), 'Still room · reduced motion');
  assert.equal(resolveEntranceStatusLine({ ...base, skipReason: 'data-saver' }), 'Still room active · saving data');
  assert.equal(resolveEntranceStatusLine({ ...base, skipReason: 'constrained-network' }), 'Still room active · saving data');
  assert.equal(resolveEntranceStatusLine({ ...base, downloadProgress: 0.48 }), 'Room motion is loading (48%) · the still room is ready');
  assert.equal(resolveEntranceStatusLine(base), 'Room motion is loading · the still room is ready');
  assert.equal(resolveEntranceStatusLine({ ...base, mediaState: 'ready', downloadProgress: 1 }), 'Room motion is ready');
  assert.equal(resolveEntranceStatusLine({ ...base, mediaState: 'failed' }), 'Room motion unavailable · the still room is ready');
});

test('ready only after the full stream arrives and decodes; concurrent requests share one fetch; progress is real', async () => {
  const { store, calls, clock } = makeStore();
  const seen: Array<number | null> = [];
  const unsubscribe = store.subscribe(() => {
    const snap = store.getSnapshot('desktop');
    if (snap.status === 'loading') seen.push(snap.progress);
    clock.advance(150);
  });
  const [a, b] = await Promise.all([store.request('desktop'), store.request('desktop')]);
  unsubscribe();

  assert.equal(calls(), 1, 'concurrent requests share a single fetch');
  assert.equal(a.status, 'ready');
  assert.equal(b.blobUrl, 'blob:mock-1');
  assert.ok(seen.includes(0.4), 'reports real byte progress mid-download');
  assert.equal(store.getSnapshot('desktop').progress, 1);
});

test('a ready cache is reused on later visits without refetching or revoking', async () => {
  const { store, calls, revoked } = makeStore();
  await store.request('desktop');
  store.acquire('desktop');
  store.release('desktop');          // leaving Practice
  const again = await store.request('desktop', { force: true });
  assert.equal(calls(), 1, 'no second download');
  assert.equal(again.blobUrl, 'blob:mock-1');
  assert.deepEqual(revoked, [], 'releasing does not revoke the ready cache');
});

test('the other variant is dropped only when nothing is using it', async () => {
  const { store, revoked } = makeStore();
  await store.request('desktop');
  store.acquire('desktop');                       // RoomEntrance is showing the desktop video
  await store.request('mobile');                  // e.g. window resized across the breakpoint
  assert.deepEqual(revoked, [], 'a held URL is never revoked underneath its video');
  assert.equal(store.getSnapshot('desktop').status, 'ready');

  store.release('desktop');
  const { store: s2, revoked: r2 } = makeStore();
  await s2.request('desktop');
  await s2.request('mobile');                     // nobody holds desktop
  assert.deepEqual(r2, ['blob:mock-1']);
  assert.equal(s2.getSnapshot('desktop').status, 'idle');
  assert.equal(s2.getSnapshot('mobile').status, 'ready');
});

test('truncated streams, HTML fallback pages and undecodable files fail cleanly without leaking a Blob URL', async () => {
  const truncated = makeStore({
    fetchFn: (async () => new Response(new Uint8Array(200), { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': '1000' } })) as typeof fetch,
  });
  const t = await truncated.store.request('desktop');
  assert.equal(t.status, 'failed');
  assert.equal(t.blobUrl, null);

  const html = makeStore({
    fetchFn: (async () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch,
  });
  assert.equal((await html.store.request('desktop')).status, 'failed');

  const notFound = makeStore({ fetchFn: (async () => new Response('nope', { status: 404 })) as typeof fetch });
  assert.equal((await notFound.store.request('desktop')).status, 'failed');

  const undecodable = makeStore({
    probeDecodable: async () => false,
    fetchFn: (async () => videoResponse([500])) as typeof fetch,
  });
  const u = await undecodable.store.request('desktop');
  assert.equal(u.status, 'failed');
  assert.equal(u.blobUrl, null);
  assert.deepEqual(undecodable.revoked, ['blob:mock-1']);
});

test('a stalled download gives up quietly; hover waits for the retry cooldown, Practice opening retries at once', async () => {
  let calls = 0;
  const { store, clock } = makeStore({
    stallMs: 40,
    retryAfterMs: 20000,
    fetchFn: (async () => {
      calls += 1;
      if (calls === 1) {
        // One chunk, then the connection goes silent forever.
        return new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(100)); } }), {
          status: 200, headers: { 'content-type': 'video/mp4', 'content-length': '1000' },
        });
      }
      return videoResponse([400, 600]);
    }) as typeof fetch,
  });

  const first = await store.request('desktop');
  assert.equal(first.status, 'failed', 'stall -> failed, no hang');
  assert.equal(calls, 1);

  clock.advance(5000);
  const hover = await store.request('desktop');           // hover / idle caller, still cooling down
  assert.equal(hover.status, 'failed');
  assert.equal(calls, 1, 'no refetch during cooldown');

  const open = await store.request('desktop', { force: true }); // learner really opens Practice
  assert.equal(calls, 2);
  assert.equal(open.status, 'ready');
});

test('cooldown ends on its own: a later hover retries a failed download', async () => {
  let calls = 0;
  const { store, clock } = makeStore({
    retryAfterMs: 20000,
    fetchFn: (async () => { calls += 1; return calls === 1 ? new Response('x', { status: 500 }) : videoResponse([1000]); }) as typeof fetch,
  });
  assert.equal((await store.request('desktop')).status, 'failed');
  clock.advance(21000);
  assert.equal((await store.request('desktop')).status, 'ready');
  assert.equal(calls, 2);
});

test('skip policy: no fetch on data saver or reduced motion, and the reason is recorded', async () => {
  for (const [env, reason] of [
    [{ reducedMotion: false, connection: { saveData: true }, online: true }, 'data-saver'],
    [{ reducedMotion: true, online: true }, 'reduced-motion'],
    [{ reducedMotion: false, connection: { effectiveType: '3g' }, online: true }, 'constrained-network'],
  ] as const) {
    const { store, calls } = makeStore({ getEnvironment: () => env });
    const snap = await store.request('desktop', { force: true });
    assert.equal(snap.status, 'skipped');
    assert.equal(snap.skipReason, reason);
    assert.equal(calls(), 0, 'nothing is downloaded');
  }
});

test('offline: no download is attempted', async () => {
  const { store, calls } = makeStore({ getEnvironment: () => ({ reducedMotion: false, online: false }) });
  const snap = await store.request('desktop');
  assert.notEqual(snap.status, 'loading');
  assert.equal(calls(), 0);
});

test('markFailed (video could not play the Blob) revokes it and allows a forced retry', async () => {
  const { store, revoked, calls } = makeStore();
  await store.request('desktop');
  store.markFailed('desktop');
  assert.deepEqual(revoked, ['blob:mock-1']);
  assert.equal(store.getSnapshot('desktop').status, 'failed');
  const retry = await store.request('desktop', { force: true });
  assert.equal(retry.status, 'ready');
  assert.equal(calls(), 2);
});

test('pagehide: a real unload revokes everything; a back/forward-cache freeze keeps the video usable', async () => {
  const frozen = makeStore();
  await frozen.store.request('desktop');
  frozen.store.acquire('desktop');
  frozen.store.handlePageHide(true);
  assert.deepEqual(frozen.revoked, []);
  assert.equal(frozen.store.getSnapshot('desktop').status, 'ready');

  const leaving = makeStore();
  await leaving.store.request('desktop');
  leaving.store.acquire('desktop');
  leaving.store.handlePageHide(false);
  assert.deepEqual(leaving.revoked, ['blob:mock-1']);
  assert.equal(leaving.store.getSnapshot('desktop').status, 'idle');
});
