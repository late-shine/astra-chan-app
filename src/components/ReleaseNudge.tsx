import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRight, Headphones, X } from "lucide-react";
import type { ReleaseNudgeConfig } from "./announcements/releaseNudge";
import "./release-nudge.css";

type FxIntensity = "low" | "medium" | "high";
type PanelGlassMode = "clear" | "frosted";

const PANEL_GLASS_KEY = "astra_profile_panel_glass";
const ENTER_DELAY_MS = 550;
const EXIT_DURATION_MS = 380;
/** Must match the phone media query in release-nudge.css. */
const PHONE_QUERY = "(max-width: 640px), (pointer: coarse) and (max-height: 520px)";
/** How far up a phone notification must be flicked to count as "later". */
const SWIPE_DISMISS_PX = 36;

const readPanelGlass = (): PanelGlassMode => {
  try {
    const saved = localStorage.getItem(PANEL_GLASS_KEY);
    if (saved === "clear" || saved === "frosted") return saved;
  } catch {
    /* localStorage can be unavailable in restricted contexts */
  }
  return "clear";
};

export interface ReleaseNudgeProps {
  config: ReleaseNudgeConfig;
  enabled: boolean;
  bgIntensity?: FxIntensity;
  onPrimary: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

/**
 * Calm, non-blocking feature announcement (desktop bottom-left postcard, phone top notification
 * that can be swiped up to be reminded later).
 * Presentational only: App.tsx owns gating and localStorage writes.
 */
export default function ReleaseNudge({
  config,
  enabled,
  bgIntensity = "medium",
  onPrimary,
  onSnooze,
  onDismiss,
}: ReleaseNudgeProps) {
  const reduceMotion = useReducedMotion();
  const effectiveFx: FxIntensity = reduceMotion ? "low" : bgIntensity;

  const [mounted, setMounted] = useState(false);
  const mountedRef = useRef(false);
  mountedRef.current = mounted;
  const [visible, setVisible] = useState(false);
  const [panelGlass, setPanelGlass] = useState<PanelGlassMode>(() => readPanelGlass());

  // Keep glass mode synced whenever the nudge prepares to show or another tab updates it.
  useEffect(() => {
    if (enabled) setPanelGlass(readPanelGlass());
  }, [enabled]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PANEL_GLASS_KEY) setPanelGlass(readPanelGlass());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Gentle settle delay before entering so first paint and Study Room arrival never flash.
  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      if (!mountedRef.current) return;
      const exitTimer = window.setTimeout(
        () => setMounted(false),
        reduceMotion ? 190 : EXIT_DURATION_MS
      );
      return () => window.clearTimeout(exitTimer);
    }

    let raf1 = 0;
    let raf2 = 0;
    const enterTimer = window.setTimeout(() => {
      setPanelGlass(readPanelGlass());
      setMounted(true);
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setVisible(true));
      });
    }, ENTER_DELAY_MS);

    return () => {
      window.clearTimeout(enterTimer);
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [enabled, reduceMotion]);

  // Phone only: the notification follows the finger upward, then either leaves or springs back.
  // Styles are written straight to the node, so dragging causes no React re-renders.
  const swipe = useRef<{ id: number; startY: number; dy: number } | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (!window.matchMedia(PHONE_QUERY).matches) return;
    swipe.current = { id: event.pointerId, startY: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.classList.add("is-dragging");
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipe.current;
    if (!drag || drag.id !== event.pointerId) return;
    drag.dy = Math.min(0, event.clientY - drag.startY);
    event.currentTarget.style.transform = `translate3d(0, ${drag.dy}px, 0)`;
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipe.current;
    if (!drag || drag.id !== event.pointerId) return;
    swipe.current = null;
    const card = event.currentTarget;
    card.classList.remove("is-dragging");
    if (event.type === "pointerup" && drag.dy <= -SWIPE_DISMISS_PX) {
      card.style.transform = "translate3d(0, calc(-100% - 24px), 0)";
      card.style.opacity = "0";
      onSnooze();
    } else {
      card.style.transform = "";
    }
  };

  if (!mounted) return null;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onDismiss();
    }
  };

  return (
    <aside
      className="rn-root"
      data-fx={effectiveFx}
      data-glass={panelGlass}
      role="region"
      aria-label={`New feature: ${config.title}`}
      aria-hidden={!visible ? true : undefined}
      onKeyDown={handleKeyDown}
    >
      <div
        className={`rn-card${visible ? " is-visible" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <span className="rn-card-glow" aria-hidden="true" />

        <button
          type="button"
          className="rn-close"
          onClick={onDismiss}
          aria-label="Dismiss announcement"
        >
          <X size={14} strokeWidth={2.2} aria-hidden="true" />
        </button>

        {config.imageSrc && (
          <div className="rn-media">
            <img
              src={config.imageSrc}
              alt={config.imageAlt ?? ""}
              decoding="async"
              loading="lazy"
            />
            <div className="rn-media-fade" aria-hidden="true" />
            {config.badgeLabel && (
              <span className="rn-media-chip" aria-hidden="true">
                <span className="rn-media-dot" />
                {config.badgeLabel}
              </span>
            )}
          </div>
        )}

        {config.avatarSrc && (
          <span className="rn-avatar" aria-hidden="true">
            <img src={config.avatarSrc} alt="" decoding="async" loading="lazy" draggable={false} />
          </span>
        )}

        <div className={`rn-body${config.imageSrc ? "" : " rn-body--no-media"}`}>
          <span className="rn-eyebrow">
            <Headphones size={11} strokeWidth={2.2} aria-hidden="true" />
            {config.eyebrow}
          </span>
          <h3 className="rn-title">{config.title}</h3>
          <p className="rn-desc">{config.body}</p>

          <div className="rn-actions">
            <button type="button" className="rn-btn-primary" onClick={onPrimary}>
              <span>{config.primaryLabel}</span>
              <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button type="button" className="rn-btn-snooze" onClick={onSnooze}>
              {config.snoozeLabel}
            </button>
          </div>
        </div>

        <span className="rn-grip" aria-hidden="true" />
      </div>
    </aside>
  );
}
