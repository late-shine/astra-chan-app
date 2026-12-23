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
 * Calm, non-blocking feature announcement postcard (desktop bottom-left, mobile bottom sheet).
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
      <div className={`rn-card${visible ? " is-visible" : ""}`}>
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
      </div>
    </aside>
  );
}
