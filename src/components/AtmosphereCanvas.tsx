import React, { useEffect, useRef } from "react";
import {
  computeDepthScale,
  edgeFadeAlpha,
  getThemeParticlePalette,
  normalizeDeltaFrames,
  resolveEffectiveParticles,
  type ParticleEffectType,
} from "../atmosphereThemes";

interface AtmosphereCanvasProps {
  animationType: ParticleEffectType;
  intensity: "low" | "medium" | "high";
  theme: string;
  activeBgScene: number;
  pausedRef?: React.RefObject<boolean>;
}

interface RainParticle {
  x: number;
  y: number;
  length: number;
  speed: number;
  opacity: number;
  depth: number;
  accent: boolean;
}

interface LetterParticle {
  x: number;
  y: number;
  char: string;
  size: number;
  speed: number;
  opacity: number;
  angle: number;
  swaySpeed: number;
  swayAmount: number;
  colorIdx: number;
  depth: number;
}

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  opacity: number;
  angle: number;
  swaySpeed: number;
  swayAmount: number;
  depth: number;
  colorIdx: number;
}

interface PetalParticle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
  angle: number;
  spinSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmount: number;
  depth: number;
  colorIdx: number;
  isMapleLeaf: boolean;
}

interface SparkleParticle {
  x: number;
  y: number;
  size: number;
  targetSize: number;
  opacity: number;
  speedY: number;
  speedX: number;
  angle: number;
  angleSpeed: number;
  twinklePhase: number;
  twinkleSpeed: number;
  depth: number;
  colorIdx: number;
}

const JAPANESE_MAGIC_RUNES = [
  "あ", "い", "う", "え", "お",
  "か", "き", "く", "け", "こ",
  "さ", "し", "す", "せ", "そ",
  "夢", "星", "空", "月", "風",
  "花", "葉", "光", "術", "美",
];

function drawSakuraPetal(ctx: CanvasRenderingContext2D, size: number) {
  // Notched cherry-blossom petal silhouette with subtle inner crease
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(size * 0.72, size * 0.45, size * 0.76, -size * 0.45, size * 0.24, -size * 0.85);
  ctx.lineTo(0, -size * 0.56);
  ctx.lineTo(-size * 0.24, -size * 0.85);
  ctx.bezierCurveTo(-size * 0.76, -size * 0.45, -size * 0.72, size * 0.45, 0, size * 0.85);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, size * 0.62);
  ctx.lineTo(0, -size * 0.38);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 0.75;
  ctx.stroke();
}

function drawMapleLeaf(ctx: CanvasRenderingContext2D, size: number) {
  // Stylized 5-lobed Japanese momiji leaf with slender stem
  const s = size * 0.95;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.9);
  ctx.lineTo(0, s * 0.45);
  // Lower right lobe
  ctx.lineTo(s * 0.58, s * 0.48);
  ctx.lineTo(s * 0.34, s * 0.16);
  // Mid right lobe
  ctx.lineTo(s * 0.92, -s * 0.08);
  ctx.lineTo(s * 0.42, -s * 0.28);
  // Center crown lobe
  ctx.lineTo(s * 0.24, -s * 0.82);
  ctx.lineTo(0, -s * 0.98);
  ctx.lineTo(-s * 0.24, -s * 0.82);
  // Mid left lobe
  ctx.lineTo(-s * 0.42, -s * 0.28);
  ctx.lineTo(-s * 0.92, -s * 0.08);
  // Lower left lobe
  ctx.lineTo(-s * 0.34, s * 0.16);
  ctx.lineTo(-s * 0.58, s * 0.48);
  ctx.lineTo(0, s * 0.45);
  ctx.closePath();
  ctx.fill();
}

export default function AtmosphereCanvas({
  animationType,
  intensity,
  theme,
  activeBgScene,
  pausedRef,
}: AtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const animationTypeRef = useRef(animationType);
  const activeBgSceneRef = useRef(activeBgScene);
  const themeRef = useRef(theme);

  useEffect(() => {
    animationTypeRef.current = animationType;
    if (canvasRef.current) {
      const { primaryEffect } = resolveEffectiveParticles(animationType, activeBgScene);
      canvasRef.current.dataset.effect = primaryEffect;
    }
  }, [animationType, activeBgScene]);

  useEffect(() => {
    activeBgSceneRef.current = activeBgScene;
  }, [activeBgScene]);

  useEffect(() => {
    themeRef.current = theme;
    if (canvasRef.current) {
      canvasRef.current.dataset.theme = theme;
    }
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery?.matches ?? false;
    const handleMotionChange = () => {
      reducedMotion = motionQuery?.matches ?? false;
    };
    motionQuery?.addEventListener?.("change", handleMotionChange);

    let animationId = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const sizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    sizeCanvas();

    window.addEventListener("resize", sizeCanvas);

    const counts = {
      low: { rain: 28, letters: 8, snow: 24, sakura: 14, sparkles: 14 },
      medium: { rain: 68, letters: 20, snow: 54, sakura: 32, sparkles: 32 },
      high: { rain: 130, letters: 38, snow: 100, sakura: 60, sparkles: 60 },
    }[intensity];

    // 1. Rain Pool (two depth planes + breeze slant)
    const rainPool: RainParticle[] = [];
    for (let i = 0; i < counts.rain; i++) {
      const depth = 0.35 + Math.random() * 0.65;
      rainPool.push({
        x: Math.random() * (width + 120),
        y: Math.random() * height - height,
        length: (12 + Math.random() * 18) * computeDepthScale(depth),
        speed: (4.2 + Math.random() * 4.2) * (0.65 + depth * 0.55),
        opacity: (0.14 + Math.random() * 0.34) * (0.55 + depth * 0.45),
        depth,
        accent: Math.random() < 0.14,
      });
    }

    // 2. Runes / Letters Pool
    const letterPool: LetterParticle[] = [];
    for (let i = 0; i < counts.letters; i++) {
      const depth = 0.4 + Math.random() * 0.6;
      letterPool.push({
        x: Math.random() * width,
        y: Math.random() * height,
        char: JAPANESE_MAGIC_RUNES[Math.floor(Math.random() * JAPANESE_MAGIC_RUNES.length)],
        size: (12 + Math.random() * 11) * computeDepthScale(depth),
        speed: (0.22 + Math.random() * 0.36) * (0.6 + depth * 0.4),
        opacity: (0.16 + Math.random() * 0.42) * (0.65 + depth * 0.35),
        angle: Math.random() * Math.PI * 2,
        swaySpeed: 0.006 + Math.random() * 0.015,
        swayAmount: 6 + Math.random() * 14,
        colorIdx: i,
        depth,
      });
    }

    // 3. Snow / Dust Motes Pool
    const snowPool: SnowParticle[] = [];
    for (let i = 0; i < counts.snow; i++) {
      const depth = 0.35 + Math.random() * 0.65;
      snowPool.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: (1.3 + Math.random() * 2.8) * computeDepthScale(depth),
        speedY: (0.35 + Math.random() * 0.65) * (0.55 + depth * 0.55),
        speedX: (Math.random() - 0.5) * 0.28,
        opacity: (0.22 + Math.random() * 0.58) * (0.55 + depth * 0.45),
        angle: Math.random() * Math.PI * 2,
        swaySpeed: 0.004 + Math.random() * 0.011,
        swayAmount: 5 + Math.random() * 11,
        depth,
        colorIdx: i,
      });
    }

    // 4. Sakura / Maple Petals Pool
    const sakuraPool: PetalParticle[] = [];
    for (let i = 0; i < counts.sakura; i++) {
      const depth = 0.38 + Math.random() * 0.62;
      sakuraPool.push({
        x: Math.random() * width,
        y: Math.random() * height - 40,
        size: (5.5 + Math.random() * 6.5) * computeDepthScale(depth),
        speedY: (0.5 + Math.random() * 0.72) * (0.65 + depth * 0.45),
        speedX: (0.22 + Math.random() * 0.38) * (0.6 + depth * 0.45),
        opacity: (0.28 + Math.random() * 0.56) * (0.6 + depth * 0.4),
        angle: Math.random() * Math.PI * 2,
        spinSpeed: (Math.random() - 0.5) * 0.022,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.018 + Math.random() * 0.024,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.014,
        swayAmount: 8 + Math.random() * 16,
        depth,
        colorIdx: i,
        isMapleLeaf: i % 3 !== 0,
      });
    }

    // 5. Sparkles Pool
    const sparklePool: SparkleParticle[] = [];
    for (let i = 0; i < counts.sparkles; i++) {
      const depth = 0.35 + Math.random() * 0.65;
      const baseSize = (1.5 + Math.random() * 2.2) * computeDepthScale(depth);
      sparklePool.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: baseSize,
        targetSize: baseSize + (2.4 + Math.random() * 4.2) * depth,
        opacity: (0.25 + Math.random() * 0.62) * (0.6 + depth * 0.4),
        speedY: -(0.12 + Math.random() * 0.28) * (0.6 + depth * 0.5),
        speedX: (Math.random() - 0.5) * 0.14,
        angle: Math.random() * Math.PI * 2,
        angleSpeed: (Math.random() - 0.5) * 0.012,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.018 + Math.random() * 0.032,
        depth,
        colorIdx: i,
      });
    }

    const initial = resolveEffectiveParticles(animationTypeRef.current, activeBgSceneRef.current);
    let multLetters = initial.runLetters ? 1 : 0;
    let multRain = initial.runRain ? 1 : 0;
    let multSnow = initial.runSnow ? 1 : 0;
    let multSakura = initial.runSakura ? 1 : 0;
    let multSparkles = initial.runSparkles ? 1 : 0;

    let lastTimestamp = performance.now();

    const draw = (now: number) => {
      if (pausedRef?.current) {
        animationId = 0;
        return;
      }

      const dt = normalizeDeltaFrames(now - lastTimestamp, reducedMotion);
      lastTimestamp = now;

      ctx.clearRect(0, 0, width, height);

      const palette = getThemeParticlePalette(themeRef.current);
      const targets = resolveEffectiveParticles(animationTypeRef.current, activeBgSceneRef.current);

      if (canvas.dataset.effect !== targets.primaryEffect) {
        canvas.dataset.effect = targets.primaryEffect;
      }

      const targetLetters = targets.runLetters ? 1 : 0;
      const targetRain = targets.runRain ? 1 : 0;
      const targetSnow = targets.runSnow ? 1 : 0;
      const targetSakura = targets.runSakura ? 1 : 0;
      const targetSparkles = targets.runSparkles ? 1 : 0;

      const lerpAlpha = 1 - Math.pow(1 - 0.025, dt);
      multLetters += (targetLetters - multLetters) * lerpAlpha;
      multRain += (targetRain - multRain) * lerpAlpha;
      multSnow += (targetSnow - multSnow) * lerpAlpha;
      multSakura += (targetSakura - multSakura) * lerpAlpha;
      multSparkles += (targetSparkles - multSparkles) * lerpAlpha;

      // --- 1. SNOW (soft radial bokeh on foreground flakes + subtle theme tint) ---
      if (multSnow > 0.002) {
        for (let i = 0; i < snowPool.length; i++) {
          const s = snowPool[i];
          const currentX = s.x + Math.sin(s.angle) * s.swayAmount;
          const fade = edgeFadeAlpha(s.y, height, 48);
          const alpha = s.opacity * multSnow * fade;

          if (alpha > 0.004) {
            const color = palette.snow[s.colorIdx % palette.snow.length];
            ctx.globalAlpha = alpha;
            if (s.depth >= 0.65 && s.radius >= 2.2) {
              const glowRadius = s.radius * 2.2;
              const grad = ctx.createRadialGradient(currentX, s.y, 0, currentX, s.y, glowRadius);
              grad.addColorStop(0, color);
              grad.addColorStop(0.45, palette.snowGlow);
              grad.addColorStop(1, "rgba(255,255,255,0)");
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(currentX, s.y, glowRadius, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(currentX, s.y, s.radius, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          s.y += s.speedY * dt;
          s.x += s.speedX * dt;
          s.angle += s.swaySpeed * dt;

          if (s.y > height + 12) {
            s.y = -12;
            s.x = Math.random() * width;
          } else if (s.x < -20) {
            s.x = width + 20;
          } else if (s.x > width + 20) {
            s.x = -20;
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // --- 2. SAKURA / AUTUMN MAPLE PETALS (3D flutter + notched silhouettes) ---
      if (multSakura > 0.002) {
        const useMaple = palette.petalStyle === "maple";
        for (let i = 0; i < sakuraPool.length; i++) {
          const p = sakuraPool[i];
          const currentX = p.x + Math.sin(p.swayPhase) * p.swayAmount;
          const fade = edgeFadeAlpha(p.y, height, 52);
          const alpha = p.opacity * multSakura * fade;

          if (alpha > 0.004) {
            ctx.save();
            ctx.translate(currentX, p.y);
            ctx.rotate(p.angle);
            // 3D-like breeze tumble without flattening completely
            const tilt = 0.42 + 0.58 * Math.cos(p.flipPhase);
            ctx.scale(1, tilt);
            ctx.fillStyle = palette.petals[p.colorIdx % palette.petals.length];
            ctx.globalAlpha = alpha;

            if (useMaple && p.isMapleLeaf) {
              drawMapleLeaf(ctx, p.size * 1.15);
            } else {
              drawSakuraPetal(ctx, p.size);
            }
            ctx.restore();
          }

          p.y += p.speedY * dt;
          p.x += p.speedX * dt;
          p.angle += p.spinSpeed * dt;
          p.flipPhase += p.flipSpeed * dt;
          p.swayPhase += p.swaySpeed * dt;

          if (p.y > height + 24 || p.x > width + 36) {
            p.y = -24;
            p.x = Math.random() * (width + 80) - 80;
            p.angle = Math.random() * Math.PI * 2;
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // --- 3. SPARKLES (theme-matched aura + twinkling 4-point star flare + crisp core) ---
      if (multSparkles > 0.002) {
        for (let i = 0; i < sparklePool.length; i++) {
          const s = sparklePool[i];
          const twinkle = 0.5 + 0.5 * Math.sin(s.twinklePhase);
          const fade = edgeFadeAlpha(s.y, height, 56);
          const alpha = Math.min(1, (s.opacity * 1.15) * (0.55 + 0.45 * twinkle) * multSparkles * fade);

          if (alpha > 0.004) {
            const color = palette.sparkles[s.colorIdx % palette.sparkles.length];
            const currentSize = s.size + twinkle * (s.targetSize - s.size) * 0.78;

            ctx.save();
            ctx.translate(s.x, s.y);

            // Soft radial halo (faster and smoother than shadowBlur)
            const haloRadius = currentSize * 2.6;
            const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloRadius);
            halo.addColorStop(0, color);
            halo.addColorStop(0.35, color);
            halo.addColorStop(1, "rgba(255,255,255,0)");
            ctx.globalAlpha = alpha * 0.48;
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
            ctx.fill();

            // Crisp 4-point star flare
            ctx.rotate(s.angle);
            ctx.fillStyle = color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.moveTo(0, -currentSize);
            ctx.quadraticCurveTo(0, 0, currentSize, 0);
            ctx.quadraticCurveTo(0, 0, 0, currentSize);
            ctx.quadraticCurveTo(0, 0, -currentSize, 0);
            ctx.quadraticCurveTo(0, 0, 0, -currentSize);
            ctx.closePath();
            ctx.fill();

            // Bright star core for crisp readability at medium & low intensities
            ctx.fillStyle = "#FFFFFF";
            ctx.globalAlpha = alpha * 0.85;
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(0.8, currentSize * 0.18), 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
          }

          s.y += s.speedY * dt;
          s.x += s.speedX * dt;
          s.angle += s.angleSpeed * dt;
          s.twinklePhase += s.twinkleSpeed * dt;

          if (s.y < -24) {
            s.y = height + 24;
            s.x = Math.random() * width;
          } else if (s.x < -20) {
            s.x = width + 20;
          } else if (s.x > width + 20) {
            s.x = -20;
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // --- 4. RAIN (slanted wind streaks + depth layers + theme highlights) ---
      if (multRain > 0.002) {
        const slantRatio = -0.14;

        // Pass A: distant soft mist drops
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = palette.rainSecondary;
        ctx.globalAlpha = multRain;
        ctx.beginPath();
        for (let i = 0; i < rainPool.length; i++) {
          const r = rainPool[i];
          if (r.depth >= 0.65 || r.accent) continue;
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + r.length * slantRatio, r.y + r.length);
        }
        ctx.stroke();

        // Pass B: closer crisp rain streaks
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = palette.rainPrimary;
        ctx.beginPath();
        for (let i = 0; i < rainPool.length; i++) {
          const r = rainPool[i];
          if (r.depth < 0.65 || r.accent) continue;
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + r.length * slantRatio, r.y + r.length);
        }
        ctx.stroke();

        // Pass C: subtle theme accent streaks (e.g. rose/cyan glint in Cyber Tokyo / Cosmic)
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = palette.rainHighlight;
        ctx.beginPath();
        for (let i = 0; i < rainPool.length; i++) {
          const r = rainPool[i];
          if (!r.accent) continue;
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + r.length * slantRatio, r.y + r.length);
        }
        ctx.stroke();

        // Advance rain pool
        for (let i = 0; i < rainPool.length; i++) {
          const r = rainPool[i];
          r.y += r.speed * dt;
          r.x += r.speed * slantRatio * dt;
          if (r.y > height + 10 || r.x < -40) {
            r.y = -r.length - Math.random() * 40;
            r.x = Math.random() * (width + 120);
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // --- 5. MAGIC RUNES (edge-faded rising Japanese glyphs in theme colors) ---
      if (multLetters > 0.002) {
        for (let i = 0; i < letterPool.length; i++) {
          const l = letterPool[i];
          const currentX = l.x + Math.sin(l.angle) * l.swayAmount;
          const fade = edgeFadeAlpha(l.y, height, 85);
          const alpha = l.opacity * multLetters * fade;

          if (alpha > 0.004) {
            const color = palette.runes[l.colorIdx % palette.runes.length];
            ctx.save();
            ctx.translate(currentX, l.y);
            ctx.rotate(Math.sin(l.angle * 0.6) * 0.14);
            ctx.font = `600 ${l.size.toFixed(1)}px "Noto Serif JP", serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.shadowColor = color;
            ctx.shadowBlur = 7;
            ctx.fillStyle = color;
            ctx.globalAlpha = alpha;
            ctx.fillText(l.char, 0, 0);
            ctx.restore();
          }

          l.y -= l.speed * dt;
          l.angle += l.swaySpeed * dt;

          if (l.y < -30) {
            l.y = height + 30;
            l.x = Math.random() * width;
            l.char = JAPANESE_MAGIC_RUNES[Math.floor(Math.random() * JAPANESE_MAGIC_RUNES.length)];
          }
        }
        ctx.globalAlpha = 1.0;
      }

      animationId = pausedRef?.current ? 0 : requestAnimationFrame(draw);
    };

    const syncVisibility = () => {
      if (pausedRef?.current) {
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = 0;
        }
      } else if (!animationId) {
        lastTimestamp = performance.now();
        animationId = requestAnimationFrame(draw);
      }
    };

    window.addEventListener("astra:atmosphere-visibility", syncVisibility);
    if (!pausedRef?.current) {
      animationId = requestAnimationFrame(draw);
    }

    return () => {
      motionQuery?.removeEventListener?.("change", handleMotionChange);
      window.removeEventListener("astra:atmosphere-visibility", syncVisibility);
      window.removeEventListener("resize", sizeCanvas);
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [intensity, pausedRef]);

  const { primaryEffect } = resolveEffectiveParticles(animationType, activeBgScene);

  return (
    <canvas
      ref={canvasRef}
      data-testid="atmosphere-canvas"
      data-theme={theme}
      data-effect={primaryEffect}
      className="fixed inset-0 pointer-events-none z-0 select-none"
      style={{
        // "screen" blend brightens particles against the dark backdrop every theme uses now.
        mixBlendMode: "screen",
        width: "100vw",
        height: "100vh",
      }}
    />
  );
}
