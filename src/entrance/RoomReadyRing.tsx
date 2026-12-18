import type { ReactNode } from 'react';
import { entranceVariant } from './videoPrefetch';
import { useVideoReadiness } from './useVideoReadiness';
import './readiness.css';

/**
 * The Writing Desk's icon box, with a quiet readiness ring around it:
 * - loading: the ring fills with the real download progress (a slow breathing outline when the server sent
 *   no Content-Length, because a percentage would be invented);
 * - ready: the ring is complete and the box gets a soft glow;
 * - idle / skipped (data saver, reduced motion) / failed: nothing extra.
 * Colour follows the card's accent (currentColor), so it fits every theme. Decorative; the entrance's own
 * status line is the accessible signal.
 */
export function RoomReadyRing({ children }: { children: ReactNode }) {
  const snap = useVideoReadiness(entranceVariant());
  const showRing = snap.status === 'loading' || snap.status === 'ready';
  const progress = snap.status === 'ready' ? 1 : snap.progress;
  const title =
    snap.status === 'ready'
      ? 'Room motion is ready'
      : snap.status === 'loading'
        ? progress !== null
          ? `Preparing room motion (${Math.round(progress * 100)}%)`
          : 'Preparing room motion'
        : undefined;
  return (
    <span
      className="astra-desk-icon relative rounded-xl border border-natural-border/70 bg-natural-bg/70 p-2 text-current backdrop-blur-sm"
      data-readiness={snap.status}
      title={title}
    >
      {showRing && (
        <svg className="astra-desk-ring" viewBox="0 0 36 36" aria-hidden="true">
          <rect className="astra-desk-ring__track" x="1.5" y="1.5" width="33" height="33" rx="10" />
          {progress !== null ? (
            <rect
              className="astra-desk-ring__fill"
              x="1.5"
              y="1.5"
              width="33"
              height="33"
              rx="10"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={Math.max(0, 100 - progress * 100)}
            />
          ) : (
            <rect className="astra-desk-ring__fill astra-desk-ring__fill--indeterminate" x="1.5" y="1.5" width="33" height="33" rx="10" />
          )}
        </svg>
      )}
      <span className="relative z-10 inline-flex">{children}</span>
    </span>
  );
}
