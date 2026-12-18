/**
 * Quiet, shared preparation of Astra's room-entrance video.
 *
 * The entrance scrubs a ~10 MB (desktop) / ~3 MB (mobile) video with the scroll wheel. Letting the
 * <video> element pull byte ranges on demand makes every scrub into unbuffered time wait on the network.
 * This store downloads the file once, validates it, keeps it as a Blob URL, and hands the same URL to
 * RoomEntrance, so seeking never touches the network again.
 *
 * Contract
 * - Ready means: the whole stream arrived (length checked), it is not an HTML fallback page, and a probe
 *   <video> could read its metadata. Only then does `blobUrl` exist.
 * - One download per variant; concurrent callers share it. Progress is real bytes (null when the server
 *   sends no Content-Length; the UI must not invent a percentage).
 * - Never required: when the video is not ready, RoomEntrance keeps showing the still artwork and ink
 *   transition. Skipped (reduced motion / data saver / constrained network), failed or stalled all fall back
 *   silently, and a later visit may retry.
 * - Cache lifetime: a ready Blob URL is kept between Practice visits (same variant). It is revoked only when
 *   nobody is using it: the other variant was requested while this one has no holder (`acquire` / `release`),
 *   the video failed to decode, or the page is really leaving (`pagehide` that is not a back/forward-cache
 *   freeze). A URL held by RoomEntrance is never revoked underneath it, except when the page is leaving.
 */

export type VideoVariant = 'desktop' | 'mobile';
export type PrefetchStatus = 'idle' | 'skipped' | 'loading' | 'ready' | 'failed';
export type SkipReason = 'reduced-motion' | 'data-saver' | 'constrained-network';

export interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

export interface VideoReadinessSnapshot {
  variant: VideoVariant;
  url: string;
  status: PrefetchStatus;
  /** Real byte download fraction in [0, 1] when Content-Length is known, else null. */
  progress: number | null;
  loadedBytes: number;
  totalBytes: number | null;
  blobUrl: string | null;
  skipReason: SkipReason | null;
}

export interface StatusLineInput {
  posterFailed: boolean;
  posterReady: boolean;
  reduced: boolean;
  skipReason: SkipReason | null;
  mediaState: 'loading' | 'ready' | 'failed';
  downloadProgress: number | null;
}

/** Quiet idle warm-up delay in the Study Room (App.tsx). Hover/focus/touch intent starts it immediately. */
export const IDLE_WARMUP_MS = 6000;
const DEFAULT_STALL_MS = 15000;      // no new bytes for this long -> give up quietly
const DEFAULT_RETRY_AFTER_MS = 20000; // hover/idle will not retry a failed download sooner than this
const PROGRESS_EVERY_MS = 100;

export function entranceVideoUrl(variant: VideoVariant): string {
  return `/assets/entrance/room-${variant}.mp4`;
}

/** Same breakpoint RoomEntrance uses to pick its video. */
export function entranceVariant(): VideoVariant {
  return typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop';
}

export function readNavigatorConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  return nav.connection;
}

export function shouldSkipVideoPrefetch({
  reducedMotion,
  connection,
}: {
  reducedMotion: boolean;
  connection?: NetworkInformationLike;
}): { skip: boolean; reason: SkipReason | null } {
  if (reducedMotion) return { skip: true, reason: 'reduced-motion' };
  if (connection?.saveData) return { skip: true, reason: 'data-saver' };
  const effectiveType = connection?.effectiveType?.toLowerCase();
  if (effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g') {
    return { skip: true, reason: 'constrained-network' };
  }
  if (typeof connection?.downlink === 'number' && connection.downlink > 0 && connection.downlink < 1.5) {
    return { skip: true, reason: 'constrained-network' };
  }
  return { skip: false, reason: null };
}

export function computeByteProgress(loadedBytes: number, totalBytes: number | null): number | null {
  if (totalBytes === null || !Number.isFinite(totalBytes) || totalBytes <= 0) return null;
  return Math.max(0, Math.min(1, loadedBytes / totalBytes));
}

export function resolveEntranceStatusLine({
  posterFailed,
  posterReady,
  reduced,
  skipReason,
  mediaState,
  downloadProgress,
}: StatusLineInput): string {
  if (posterFailed) return 'Still room artwork unavailable · Practice is ready below';
  if (!posterReady) return 'Preparing Astra’s room…';
  if (reduced) return 'Still room · reduced motion';
  if (mediaState === 'ready') return 'Room motion is ready';
  if (mediaState === 'failed') return 'Room motion unavailable · the still room is ready';
  if (skipReason === 'data-saver' || skipReason === 'constrained-network') {
    return 'Still room active · saving data';
  }
  if (downloadProgress !== null) {
    const pct = Math.round(downloadProgress * 100);
    if (pct > 0 && pct < 100) {
      return `Room motion is loading (${pct}%) · the still room is ready`;
    }
  }
  return 'Room motion is loading · the still room is ready';
}

export interface VideoPrefetchDeps {
  fetchFn?: typeof fetch;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
  probeDecodable?: (blobUrl: string, signal?: AbortSignal) => Promise<boolean>;
  now?: () => number;
  /** Reads the learner's current motion / network situation. */
  getEnvironment?: () => { reducedMotion: boolean; connection?: NetworkInformationLike; online?: boolean };
  stallMs?: number;
  retryAfterMs?: number;
}

function defaultEnvironment() {
  return {
    reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    connection: readNavigatorConnection(),
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  };
}

function defaultProbeDecodable(blobUrl: string, signal?: AbortSignal): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(true);
  return new Promise((resolve) => {
    const probe = document.createElement('video');
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = 'metadata';

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      probe.removeEventListener('loadedmetadata', onLoaded);
      probe.removeEventListener('error', onError);
      probe.removeAttribute('src');
      probe.load();
      resolve(ok);
    };

    const onLoaded = () => {
      finish(Number.isFinite(probe.duration) && probe.duration > 0 && probe.videoWidth > 0);
    };
    const onError = () => finish(false);
    const onAbort = () => finish(false);
    const timer = window.setTimeout(() => finish(false), 8000);

    signal?.addEventListener('abort', onAbort, { once: true });
    probe.addEventListener('loadedmetadata', onLoaded);
    probe.addEventListener('error', onError);
    probe.src = blobUrl;
    probe.load();
  });
}

interface VariantRecord {
  snapshot: VideoReadinessSnapshot;
  promise: Promise<VideoReadinessSnapshot> | null;
  controller: AbortController | null;
  /** How many mounted RoomEntrance instances are using this variant's Blob URL right now. */
  refs: number;
  failedAt: number;
}

function makeInitialSnapshot(variant: VideoVariant): VideoReadinessSnapshot {
  return {
    variant,
    url: entranceVideoUrl(variant),
    status: 'idle',
    progress: null,
    loadedBytes: 0,
    totalBytes: null,
    blobUrl: null,
    skipReason: null,
  };
}

export function createVideoPrefetchStore(deps: VideoPrefetchDeps = {}) {
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));
  const probeDecodable = deps.probeDecodable ?? defaultProbeDecodable;
  const now = deps.now ?? (() => Date.now());
  const getEnvironment = deps.getEnvironment ?? defaultEnvironment;
  const stallMs = deps.stallMs ?? DEFAULT_STALL_MS;
  const retryAfterMs = deps.retryAfterMs ?? DEFAULT_RETRY_AFTER_MS;

  const records: Record<VideoVariant, VariantRecord> = {
    desktop: { snapshot: makeInitialSnapshot('desktop'), promise: null, controller: null, refs: 0, failedAt: 0 },
    mobile: { snapshot: makeInitialSnapshot('mobile'), promise: null, controller: null, refs: 0, failedAt: 0 },
  };
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of listeners) listener();
  };

  /** Drop the other variant's download/Blob, but only when nothing is using it. */
  const releaseUnusedOther = (keep: VideoVariant) => {
    const other: VideoVariant = keep === 'desktop' ? 'mobile' : 'desktop';
    const rec = records[other];
    if (rec.refs > 0) return;
    if (rec.controller) {
      rec.controller.abort();
      rec.controller = null;
      rec.promise = null;
    }
    if (rec.snapshot.blobUrl) revokeObjectURL(rec.snapshot.blobUrl);
    if (rec.snapshot.status !== 'idle') {
      rec.snapshot = makeInitialSnapshot(other);
      emit();
    }
  };

  const getSnapshot = (variant: VideoVariant): VideoReadinessSnapshot => records[variant].snapshot;

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  const markSkipped = (variant: VideoVariant, reason: SkipReason) => {
    const rec = records[variant];
    if (rec.snapshot.status === 'ready' || rec.snapshot.status === 'loading') return;
    if (rec.snapshot.status === 'skipped' && rec.snapshot.skipReason === reason) return;
    rec.snapshot = { ...makeInitialSnapshot(variant), status: 'skipped', skipReason: reason };
    emit();
  };

  /** The learner-facing fallback state, e.g. after the video element could not decode the Blob. */
  const markFailed = (variant: VideoVariant) => {
    const rec = records[variant];
    if (rec.controller) {
      rec.controller.abort();
      rec.controller = null;
    }
    rec.promise = null;
    if (rec.snapshot.blobUrl) revokeObjectURL(rec.snapshot.blobUrl);
    rec.failedAt = now();
    rec.snapshot = { ...makeInitialSnapshot(variant), status: 'failed' };
    emit();
  };

  /** RoomEntrance calls this while it is mounted with this variant; the Blob URL is then protected. */
  const acquire = (variant: VideoVariant) => {
    records[variant].refs += 1;
  };
  /** Releasing never revokes: the ready cache is kept for the next Practice visit. */
  const release = (variant: VideoVariant) => {
    records[variant].refs = Math.max(0, records[variant].refs - 1);
  };

  const start = (variant: VideoVariant): Promise<VideoReadinessSnapshot> => {
    releaseUnusedOther(variant);
    const rec = records[variant];
    if (rec.snapshot.status === 'ready' && rec.snapshot.blobUrl) return Promise.resolve(rec.snapshot);
    if (rec.promise) return rec.promise;

    const controller = new AbortController();
    rec.controller = controller;
    const url = entranceVideoUrl(variant);
    rec.snapshot = { ...makeInitialSnapshot(variant), status: 'loading' };
    emit();

    const run = async (): Promise<VideoReadinessSnapshot> => {
      let createdBlobUrl: string | null = null;
      let stalled = false;
      let stallTimer: ReturnType<typeof setTimeout> | undefined;
      const armStall = () => {
        if (stallTimer !== undefined) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => { stalled = true; controller.abort(); }, stallMs);
      };
      const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      });
      aborted.catch(() => {}); // avoid an unhandled rejection when nothing is racing it

      try {
        armStall();
        const response = await Promise.race([fetchFn(url, { signal: controller.signal }), aborted]);
        armStall();
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const contentType = response.headers?.get?.('content-type') || '';
        if (contentType.toLowerCase().includes('text/html')) {
          throw new Error('Unexpected HTML response for video asset');
        }
        const headerLength = response.headers?.get?.('content-length');
        const parsedLength = headerLength ? Number(headerLength) : NaN;
        const totalBytes = Number.isFinite(parsedLength) && parsedLength > 0 ? parsedLength : null;

        let blob: Blob;
        if (response.body && typeof response.body.getReader === 'function') {
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let loadedBytes = 0;
          let lastNotify = now() - PROGRESS_EVERY_MS;

          for (;;) {
            const { done, value } = await Promise.race([reader.read(), aborted]);
            if (done) break;
            if (value && value.byteLength > 0) {
              armStall();
              chunks.push(value);
              loadedBytes += value.byteLength;
              const current = now();
              if (current - lastNotify >= PROGRESS_EVERY_MS) {
                lastNotify = current;
                rec.snapshot = { ...rec.snapshot, loadedBytes, totalBytes, progress: computeByteProgress(loadedBytes, totalBytes) };
                emit();
              }
            }
          }

          if (loadedBytes <= 0 || (totalBytes !== null && loadedBytes < totalBytes)) {
            throw new Error('Incomplete video stream');
          }
          rec.snapshot = { ...rec.snapshot, loadedBytes, totalBytes, progress: computeByteProgress(loadedBytes, totalBytes) };
          emit();
          blob = new Blob(chunks as BlobPart[], { type: contentType || 'video/mp4' });
        } else {
          blob = await Promise.race([response.blob(), aborted]);
          if (blob.size <= 0 || (totalBytes !== null && blob.size < totalBytes)) {
            throw new Error('Incomplete video blob');
          }
          rec.snapshot = { ...rec.snapshot, loadedBytes: blob.size, totalBytes, progress: computeByteProgress(blob.size, totalBytes) };
          emit();
        }

        if (stallTimer !== undefined) clearTimeout(stallTimer);
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');

        createdBlobUrl = createObjectURL(blob);
        const decodable = await probeDecodable(createdBlobUrl, controller.signal);
        if (!decodable || controller.signal.aborted) throw new Error('Video could not be decoded for scrubbing');

        rec.snapshot = {
          variant,
          url,
          status: 'ready',
          progress: 1,
          loadedBytes: blob.size,
          totalBytes: totalBytes ?? blob.size,
          blobUrl: createdBlobUrl,
          skipReason: null,
        };
        rec.controller = null;
        rec.promise = null;
        emit();
        return rec.snapshot;
      } catch (err) {
        if (createdBlobUrl) revokeObjectURL(createdBlobUrl);
        rec.controller = null;
        rec.promise = null;
        // Released on purpose (other variant took over, or page leaving) => back to idle, not a failure.
        const releasedOnPurpose = !stalled && (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError'));
        if (releasedOnPurpose) {
          rec.snapshot = makeInitialSnapshot(variant);
        } else {
          rec.failedAt = now();
          rec.snapshot = { ...makeInitialSnapshot(variant), status: 'failed' };
        }
        emit();
        return rec.snapshot;
      } finally {
        if (stallTimer !== undefined) clearTimeout(stallTimer);
      }
    };

    rec.promise = run();
    return rec.promise;
  };

  /**
   * Ask for the video, applying the learner-friendly policy. Safe to call as often as you like.
   * - Skips (and records why) on reduced motion, Data Saver or a constrained connection.
   * - After a failure, hover/idle callers wait `retryAfterMs`; `force` (Practice really opening) retries now.
   */
  const request = (variant: VideoVariant, options: { force?: boolean } = {}): Promise<VideoReadinessSnapshot> => {
    const rec = records[variant];
    if (rec.snapshot.status === 'ready' || rec.snapshot.status === 'loading') return start(variant);
    const environment = getEnvironment();
    const decision = shouldSkipVideoPrefetch(environment);
    if (decision.skip && decision.reason) {
      markSkipped(variant, decision.reason);
      return Promise.resolve(rec.snapshot);
    }
    if (rec.snapshot.status === 'failed' && !options.force && now() - rec.failedAt < retryAfterMs) {
      return Promise.resolve(rec.snapshot);
    }
    if (environment.online === false) return Promise.resolve(rec.snapshot);
    return start(variant);
  };

  const revokeAndReset = (variant: VideoVariant) => {
    const rec = records[variant];
    if (rec.controller) {
      rec.controller.abort();
      rec.controller = null;
    }
    rec.promise = null;
    if (rec.snapshot.blobUrl) revokeObjectURL(rec.snapshot.blobUrl);
    rec.snapshot = makeInitialSnapshot(variant);
  };

  /** Revoke everything now, even URLs still held. Only for the page really leaving (and tests). */
  const disposeAll = () => {
    for (const variant of ['desktop', 'mobile'] as const) {
      records[variant].refs = 0;
      revokeAndReset(variant);
    }
    emit();
  };

  /**
   * `pagehide` also fires when the browser freezes the page into the back/forward cache; the page may come
   * back with its video element intact, so only dispose when the page is not persisted.
   */
  const handlePageHide = (persisted: boolean) => {
    if (!persisted) disposeAll();
  };

  return { getSnapshot, subscribe, request, start, markSkipped, markFailed, acquire, release, disposeAll, handlePageHide };
}

export const entranceVideoStore = createVideoPrefetchStore();

/** Intent hook for UI: "the learner is probably about to open Practice". Never throws, never required. */
export function warmPracticeRoom(): void {
  void entranceVideoStore.request(entranceVariant());
}

/**
 * Quiet idle warm-up is only worth it where bandwidth is plentiful: a 4g-class connection, or a
 * desktop-width browser that does not report connection info (Firefox, Safari).
 */
export function idleWarmupAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  const connection = readNavigatorConnection();
  const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (shouldSkipVideoPrefetch({ reducedMotion, connection }).skip) return false;
  if (connection?.effectiveType) return connection.effectiveType.toLowerCase() === '4g';
  return entranceVariant() === 'desktop';
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', (event) => {
    entranceVideoStore.handlePageHide(event.persisted);
  });
}
